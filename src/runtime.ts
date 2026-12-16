/** Cordis activation for the Mini PTC function plugin. */

import type { Context } from '@deepseek-ai/cordis'
import type { PtcProgramFormat } from '@deepseek-ai/dsh-ptc-runtime'
import type { Session, SessionEvent } from '@deepseek-ai/dsh-session'
import { PtcToolRegistry } from '@deepseek-ai/dsh-tool-registry-ptc'
import type { PreToolDecision } from '@deepseek-ai/dsh-tools'
import { RUN_CODE_NAME } from '@deepseek-ai/dsh-tools'

import type { PluginConfig } from './config.ts'
import {
  HELP_TOOL_NAME,
  createHelpDefinition,
  isOnlyInitialHelpProgram,
} from './help.ts'

/** PTC formats supported by this Mini prompt contract. */
type SupportedProgramFormat = Extract<
  PtcProgramFormat,
  'function-body' | 'scoped-repl'
>

function isSupportedProgramFormat(
  format: PtcProgramFormat,
): format is SupportedProgramFormat {
  return format === 'function-body' || format === 'scoped-repl'
}

/** Generic guidance replacing the generated full host-tool SDK. */
function miniPtcGuidance(): string {
  return [
    'Only call `run_code` directly. It executes a TypeScript program using declarations returned by the program-only help binding.',
    'The first program in each session must be exactly `inspect(await tools.help({}))`; it displays capability groups without executing a host capability. PTC program completion values are discarded, so inspect the result to see it.',
    'After discovery, call `inspect(await tools.help({ group }))` with a group returned by the directory to read its usage and current TypeScript signatures.',
    'Program calls use only the declared `tools.<name>(arguments)` bindings. A failed call may throw; handle errors deliberately, stop on cancellation, and follow host policy, approval, guard, and sandbox outcomes.',
  ].join('\n\n')
}

/** Prompt replacement for the official registry's PTC-only section. */
const PTC_ONLY_GUIDANCE =
  '`run_code` is the only tool available for direct calls. Use program-only help to discover current capabilities inside a program.'

type DiscoveryReader = Pick<Session, 'isOwnSeq' | 'readEvents'>

interface GuardExecution {
  readonly name: string
  readonly arguments: unknown
  readonly agent?: { readonly session: DiscoveryReader } | undefined
}

function isSuccessfulOwnHelpEvent(
  event: SessionEvent,
  isOwnSeq: Session['isOwnSeq'],
): boolean {
  return (
    event.type === 'tool/ptc-dispatch'
    && isOwnSeq(event.seq)
    && event.data.name === HELP_TOOL_NAME
    && !event.data.isError
  )
}

async function evaluateFirstProgram(
  exec: GuardExecution,
  next: () => Promise<PreToolDecision>,
): Promise<PreToolDecision> {
  if (exec.name !== RUN_CODE_NAME) {
    return next()
  }
  const { agent } = exec
  if (agent === undefined) {
    return {
      kind: 'deny',
      reason:
        'The first program must request the help directory before any other program can run.',
    }
  }
  const events = await agent.session.readEvents()
  if (
    events.some((event) =>
      isSuccessfulOwnHelpEvent(event, (seq) => agent.session.isOwnSeq(seq)),
    )
  ) {
    return next()
  }
  if (isOnlyInitialHelpProgram(exec.arguments)) {
    return next()
  }
  return {
    kind: 'deny',
    reason:
      'The first program must request the help directory; this program was not executed.',
  }
}

/** Apply the plugin to its scoped Cordis context. */
function apply(ctx: Context, _config: PluginConfig): void {
  const runtime = ctx.ptcRuntime
  if (runtime.language !== 'typescript') {
    throw new Error(
      `mini-ptc requires the TypeScript PTC runtime, received ${JSON.stringify(runtime.language)}`,
    )
  }
  if (!isSupportedProgramFormat(runtime.programFormat)) {
    throw new Error(
      `mini-ptc does not support the PTC program format ${JSON.stringify(runtime.programFormat)}`,
    )
  }

  const registry = new PtcToolRegistry(ctx, {
    name: RUN_CODE_NAME,
    host: 'bound',
  })
  ctx.tools.register(createHelpDefinition(registry, runtime.programFormat))
  registry.mountRoot()

  ctx.systemPrompt.section({
    name: 'tools:ptc-only',
    order: ctx.systemPrompt.getSectionOrder('PTC_ONLY'),
    interpolate: false,
    text: PTC_ONLY_GUIDANCE,
  })
  ctx.systemPrompt.section({
    name: 'tools:sdk',
    order: ctx.systemPrompt.getSectionOrder('TOOLS_SDK'),
    interpolate: false,
    text: miniPtcGuidance(),
  })

  // Hide tool-specific guidance only in this scoped Agent's prompt.
  // oxlint-disable-next-line typescript/promise-function-async -- Cordis waterfall handlers forward the downstream promise directly.
  ctx.on('system-prompt/assemble', (assembly, _context, next) => {
    assembly.sections = assembly.sections.filter(
      (section) =>
        !section.name.startsWith('tool:') && !section.name.startsWith('mcp:'),
    )
    return next()
  })

  // Durable successful dispatches replace a process-local discovery cache.
  ctx.on('tools/pre-execute', async (exec, next) => {
    const decision = await evaluateFirstProgram(exec, next)
    return decision
  })
}

export { apply, evaluateFirstProgram, miniPtcGuidance }
