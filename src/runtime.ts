/**
 * Runtime boundary and Cordis activation for Mini PTC.
 *
 * The official PtcToolRegistry owns nested dispatch, concurrency, approvals,
 * runtime state, and cleanup. This module only supplies the model-facing
 * discovery layer and a first-program guard around that official entry.
 *
 * @module @oh-my-dsh/mini-ptc/runtime
 */

/* oxlint-disable eslint/capitalized-comments, eslint/curly, eslint/max-params, eslint/no-magic-numbers, eslint/no-ternary, eslint/sort-imports, import/exports-last, import/group-exports, import/consistent-type-specifier-style -- Runtime wiring follows service names and compact option handling. */

import type { Context } from '@deepseek-ai/cordis'
import { PtcToolRegistry } from '@deepseek-ai/dsh-tool-registry-ptc'
import {
  defineTool,
  RUN_CODE_NAME,
  ToolRegistryUnavailableError,
} from '@deepseek-ai/dsh-tools'
import type { ToolDefinition, ToolRunContext } from '@deepseek-ai/dsh-tools'

import type { PluginConfig } from './config.ts'
import { renderHelpResponse } from './help.ts'
import {
  isInitialHelpProgram,
  isSupportedFormat,
  withHelpPrelude,
} from './prelude.ts'
import { renderPrompt, type SupportedFormat } from './prompt.ts'

const HELP_NAME = 'help'
const HELP_ALIAS = '__mini_ptc_help'
const PROMPT_SECTION = 'mini-ptc:prompt'
const HIDDEN_PROMPT_SECTIONS = new Set([
  'tools:sdk',
  'tools:ptc-only',
  'context:file-reference',
  'ui:deliverable-file-references',
  'app:web-surface',
])

/** Current tool names available in the mounting scope, when a root exists. */
function occupiedNames(ctx: Context): ReadonlySet<string> {
  try {
    return new Set(ctx.tools.getAll().map((tool) => tool.name))
  } catch (error: unknown) {
    if (error instanceof ToolRegistryUnavailableError) return new Set()
    throw error
  }
}

/** Pick a program-only helper name that cannot collide with a visible tool. */
export function chooseHelpBindingName(occupied: ReadonlySet<string>): string {
  if (!occupied.has(HELP_NAME)) return HELP_NAME
  for (let suffix = 0; ; suffix += 1) {
    const candidate = suffix === 0 ? HELP_ALIAS : `${HELP_ALIAS}${suffix}`
    if (!occupied.has(candidate)) return candidate
  }
}

function createHelpDefinition(
  registry: PtcToolRegistry,
  helperName: string,
): ToolDefinition {
  return defineTool({
    name: helperName,
    description:
      'Read-only tool discovery. Call with no argument for the group directory, or with a group name for its usage, member descriptions, and TypeScript declarations.',
    parameters: {
      group: {
        type: 'string',
        description:
          'Exact group name returned by help(). Omit to list groups.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: { text: { type: 'string', required: true } },
      },
      render: (_args, value) => [{ type: 'text', text: value.text }],
    },
    // oxlint-disable-next-line typescript/promise-function-async -- Returning the already-created promise avoids a needless async frame.
    execute(args, exec): Promise<{ text: string }> {
      const bindings = registry
        .bindings(exec.agent, exec.toolStep)
        .filter(
          (definition) =>
            definition.name !== RUN_CODE_NAME && definition.name !== helperName,
        )
      const text = renderHelpResponse(
        bindings,
        args.group === undefined ? {} : { group: args.group },
      )
      return Promise.resolve({ text })
    },
  })
}

function isStringCode(
  value: unknown,
): value is { code: string } & Record<string, unknown> {
  return (
    typeof value === 'object'
    && value !== null
    && typeof (value as { code?: unknown }).code === 'string'
  )
}

/**
 * Wrap the official entry only to install the bare-help adapter and enforce
 * first-program discovery. The original entry still validates arguments, calls
 * the runtime, dispatches nested tools, and produces every result.
 */
function installProgramAdapter(
  entry: ToolDefinition,
  helperName: string,
  format: SupportedFormat,
  discovered: WeakSet<object>,
): void {
  // oxlint-disable-next-line typescript/unbound-method -- The definition captures its closure and does not depend on this.
  const originalExecute = entry.execute
  // oxlint-disable-next-line typescript/promise-function-async -- The wrapper preserves the original promise and rejects guard violations through Promise.reject.
  entry.execute = (args: unknown, exec: ToolRunContext): Promise<unknown> => {
    if (!isStringCode(args)) return originalExecute(args, exec)
    const session = exec.agent?.session
    if (
      session !== undefined
      && !discovered.has(session)
      && !isInitialHelpProgram(args.code, format)
    ) {
      const allowed =
        format === 'function-body'
          ? '"await help()" or "return await help()"'
          : '"await help()"'
      return Promise.reject(
        new Error(
          `mini-ptc: the first program in this session must be exactly ${allowed}; other programs are rejected until it succeeds`,
        ),
      )
    }
    return originalExecute(
      { ...args, code: withHelpPrelude(args.code, helperName) },
      exec,
    )
  }
}

/**
 * Apply the Mini PTC experience to its preset-scoped Cordis context.
 *
 * @param ctx - Agent-preset-scoped context and owner of all plugin effects.
 * @param config - Official PTC call limits, defaulted by the host schema.
 */
function apply(ctx: Context, config: PluginConfig = {}): void {
  const runtime = ctx.get('ptcRuntime')
  if (runtime === undefined)
    throw new Error('mini-ptc: requires the ptcRuntime service')
  if (runtime.language !== 'typescript') {
    throw new Error(
      `mini-ptc: requires a TypeScript PTC runtime, got ${JSON.stringify(runtime.language)}`,
    )
  }
  const format = runtime.programFormat
  if (!isSupportedFormat(format)) {
    throw new Error(
      `mini-ptc: requires a function-body or scoped-repl PTC runtime, got ${JSON.stringify(format)}`,
    )
  }

  const helperName = chooseHelpBindingName(occupiedNames(ctx))
  const discovered = new WeakSet<object>()
  const registry = new PtcToolRegistry(ctx, {
    name: RUN_CODE_NAME,
    host: 'bound',
    config,
  })
  const help = createHelpDefinition(registry, helperName)

  ctx.effect(() => registry.register(help), 'mini-ptc.help')
  const entry = registry.get(RUN_CODE_NAME)
  if (entry === undefined)
    throw new Error('mini-ptc: official PTC root did not provide run_code')
  installProgramAdapter(entry, helperName, format, discovered)

  // Mark discovery only after the outer run_code result succeeds. A guard
  // rejection, runtime failure, cancellation, or later policy failure keeps
  // the first-program requirement in place.
  ctx.on('tools/result', (execution, result) => {
    if (execution.name !== RUN_CODE_NAME || result.isError) return
    const session = execution.agent?.session
    if (session !== undefined) discovered.add(session)
  })

  registry.mountRoot()

  ctx.systemPrompt.section({
    name: PROMPT_SECTION,
    order: ctx.systemPrompt.getSectionOrder('TOOLS_SDK'),
    interpolate: false,
    text: () => renderPrompt(format),
  })

  // The official root keeps owning its generic execution constraints. This
  // scoped presentation filter only hides generated signatures/guidance and
  // replaces them with the stable discovery prompt registered above.
  // oxlint-disable-next-line typescript/promise-function-async -- A waterfall listener returns the downstream promise directly.
  ctx.on('system-prompt/assemble', (assembly, _context, next) => {
    assembly.sections = assembly.sections.filter(
      (section) =>
        !HIDDEN_PROMPT_SECTIONS.has(section.name)
        && !section.name.startsWith('tool:')
        && !section.name.startsWith('mcp:'),
    )
    return next()
  })
}

export { apply }
