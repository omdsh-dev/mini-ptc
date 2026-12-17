/* oxlint-disable eslint/curly, eslint/max-params, eslint/new-cap, eslint/no-empty-function, eslint/no-magic-numbers, eslint/no-ternary, eslint/prefer-destructuring, eslint/prefer-template, eslint/require-await, eslint/sort-imports, import/exports-last, import/group-exports, import/max-dependencies, typescript/explicit-function-return-type, typescript/no-unnecessary-type-assertion, typescript/no-unsafe-type-assertion, typescript/promise-function-async, typescript/require-await -- Test fixtures intentionally use literal data, strict assertions, reflective doubles, and string-generated source. */

/** Shared real-Cordis harness for Mini PTC tests. */

import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { ToolCallId } from '@deepseek-ai/dsh-llm'
import type { PtcProgramFormat } from '@deepseek-ai/dsh-ptc-runtime'
import { createScope } from '@deepseek-ai/dsh-scope'
import { PersistedSessionDataService } from '@deepseek-ai/dsh-session-data-persisted'
import { SessionProjectionRegistry } from '@deepseek-ai/dsh-session-projection'
import { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'
import type { PromptAssembly } from '@deepseek-ai/dsh-system-prompt'
import {
  apply as applyNativeRegistry,
  inject as injectNativeRegistry,
} from '@deepseek-ai/dsh-tool-registry-native'
import { defineTool, ToolRuntime } from '@deepseek-ai/dsh-tools'
import type {
  ToolDefinition,
  ToolExecutionResult,
  ToolStep,
} from '@deepseek-ai/dsh-tools'

import { Config, apply, inject, name } from '#src/index'
import type { PluginConfig } from '#src/index'

import { FakePtcRuntime } from './fake-runtime.ts'
import { registerFixtures } from './fixtures.ts'

const plugin = { Config, apply, inject, name }

/** Runtime shape options used to exercise activation failures. */
export interface RuntimeFixtureOptions {
  readonly format?: PtcProgramFormat
  readonly language?: string
}

/** Options for the host plane alone. */
export interface HostOptions extends RuntimeFixtureOptions {
  readonly mountRuntime?: boolean
}

/** Options for the observable production composition. */
export interface HarnessOptions extends RuntimeFixtureOptions {
  readonly config?: PluginConfig
  readonly primeHelp?: boolean
  readonly preexistingHelp?: boolean
}

export interface AgentHarness {
  readonly agent: Agent
  readonly assemble: () => Promise<PromptAssembly>
  readonly captureStep: () => ToolStep
  readonly run: (
    code: string,
    description?: string,
    toolStep?: ToolStep,
  ) => Promise<ToolExecutionResult>
  readonly call: (
    toolName: string,
    args?: unknown,
    toolStep?: ToolStep,
  ) => Promise<ToolExecutionResult>
  dispose: () => Promise<void>
}

export interface PluginHarness {
  readonly ctx: Context
  readonly presetContext: Context
  readonly agent: Agent
  readonly calls: string[]
  readonly assemble: () => Promise<PromptAssembly>
  readonly assembleOutside: () => Promise<PromptAssembly>
  readonly captureStep: () => ToolStep
  readonly run: (
    code: string,
    description?: string,
    toolStep?: ToolStep,
  ) => Promise<ToolExecutionResult>
  readonly call: (
    toolName: string,
    args?: unknown,
    toolStep?: ToolStep,
  ) => Promise<ToolExecutionResult>
  readonly callOutside: (
    toolName: string,
    args?: unknown,
  ) => Promise<ToolExecutionResult>
  readonly createAgent: (id: string) => AgentHarness
  readonly disposePlugin: () => Promise<void>
  readonly dispose: () => Promise<void>
}

function sessionStub(id: string): {
  id: string
  append: (type: string, data: unknown) => void
} {
  return { id, append: () => {} }
}

/**
 * Rc.1 publishes ToolStep only as a type. This records the exact public step
 * surface the official services read: captured declarations and `declares`.
 */
function captureToolStep(tools: Context['tools'], agent: Agent): ToolStep {
  const declarations = tools.getAll(agent)
  return {
    agent,
    declarations,
    declares: (definition: ToolDefinition): boolean =>
      declarations.some(
        (candidate) =>
          candidate.name === definition.name && candidate === definition,
      ),
  } as unknown as ToolStep
}

async function mountHost(
  ctx: Context,
  options: HostOptions = {},
): Promise<{ calls: string[] }> {
  await ctx.plugin(PersistedSessionDataService)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt, {})
  await ctx.plugin(ToolRuntime)
  await ctx.plugin({ inject: injectNativeRegistry, apply: applyNativeRegistry })
  ctx.provide('workingDirectory', {
    ensure: async (): Promise<string> => process.cwd(),
  })
  const calls: string[] = []
  registerFixtures(ctx, calls)
  ctx.systemPrompt.section({
    name: 'tool:fixture-guidance',
    order: 1000,
    text: 'Fixture guidance must be hidden for Mini PTC.',
  })
  ctx.systemPrompt.section({
    name: 'mcp:alpha:tools',
    order: 3100,
    text: 'MCP guidance must be hidden for Mini PTC.',
  })
  ctx.systemPrompt.section({
    name: 'context:file-reference',
    order: 7000,
    text: 'Use the read tool to inspect referenced files before answering.',
  })
  ctx.systemPrompt.section({
    name: 'ui:deliverable-file-references',
    order: 9000,
    text: 'Do not call present just to list edited source files.',
  })
  ctx.systemPrompt.section({
    name: 'app:web-surface',
    order: 9100,
    text: 'The apps/web shell is another surface with additional host integration guidance.',
  })
  if (options.mountRuntime !== false) {
    await ctx.plugin(FakePtcRuntime, {
      format: options.format ?? 'function-body',
      language: options.language ?? 'typescript',
    })
  }
  return { calls }
}

/** Mount a fresh host plane without loading the Mini PTC plugin. */
export async function createHost(
  options: HostOptions = {},
): Promise<{ ctx: Context; calls: string[] }> {
  const ctx = new Context()
  const { calls } = await mountHost(ctx, options)
  return { ctx, calls }
}

/** Mount real rc.1 host services, the production plugin and fresh Agent scopes. */
export async function createPluginHarness(
  options: HarnessOptions = {},
): Promise<PluginHarness> {
  const ctx = new Context()
  const { calls } = await mountHost(ctx, options)
  const presetKey = {}
  const preset = createScope(ctx, presetKey)
  if (options.preexistingHelp === true) {
    ctx.tools.register(
      defineTool({
        name: 'help',
        description: 'Host fixture occupying the conventional help name.',
        parameters: { value: { type: 'string', required: true } },
        output: {
          schema: { type: 'string' },
          render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
          return `host-tool:${args.value}`
        },
      }),
    )
  }
  const fiber = await preset.ctx.plugin(plugin, options.config ?? {})
  const outsideKey = {}
  const outside = createScope(ctx, outsideKey)
  let callCounter = 0

  const callWith = async (
    key: object,
    toolName: string,
    args: unknown,
    toolStep?: ToolStep,
  ): Promise<ToolExecutionResult> => {
    callCounter += 1
    const batch = await ctx.tools.execute({
      calls: [
        {
          type: 'tool-call',
          id: ToolCallId('harness:' + String(callCounter)),
          name: toolName,
          arguments: JSON.stringify(args ?? {}),
        },
      ],
      agent: key as unknown as Agent,
      ...(toolStep === undefined ? {} : { toolStep }),
      signal: new AbortController().signal,
    })
    const settled = batch.results[0]
    if (settled === undefined)
      throw new TypeError('tool batch settled no result')
    return settled.result
  }

  const createAgent = (id: string): AgentHarness => {
    const session = sessionStub(id)
    const agentKey: { session: typeof session; ctx?: Context } = { session }
    const agentScope = createScope(ctx, agentKey, { parent: presetKey })
    agentKey.ctx = agentScope.ctx
    const agent = agentKey as unknown as Agent
    const captureStep = (): ToolStep => captureToolStep(ctx.tools, agent)
    const run = (
      code: string,
      description = 'Harness program',
      toolStep?: ToolStep,
    ) => callWith(agent, 'run_code', { code, description }, toolStep)
    const call = (toolName: string, args: unknown = {}, toolStep?: ToolStep) =>
      callWith(agent, toolName, args, toolStep)
    return {
      agent,
      assemble: () =>
        ctx.systemPrompt.assemble({ scope: agent, toolStep: captureStep() }),
      captureStep,
      run,
      call,
      async dispose() {
        await agentScope.dispose()
      },
    }
  }

  const primary = createAgent('harness-agent')
  if (options.primeHelp ?? true) {
    const primed = await primary.run(
      'await help()',
      'Discover tool groups',
      primary.captureStep(),
    )
    if (primed.isError)
      throw new Error(`primeHelp failed: ${primed.error.message}`)
  }

  return {
    ctx,
    presetContext: preset.ctx,
    agent: primary.agent,
    calls,
    assemble: primary.assemble,
    assembleOutside: () =>
      ctx.systemPrompt.assemble({ scope: outsideKey as never }),
    captureStep: primary.captureStep,
    run: primary.run,
    call: primary.call,
    callOutside: (toolName, args = {}) => callWith(outsideKey, toolName, args),
    createAgent,
    async disposePlugin() {
      await fiber.dispose()
    },
    async dispose() {
      await fiber.dispose()
      await primary.dispose()
      await outside.dispose()
      await preset.dispose()
    },
  }
}

export function resultContent(result: ToolExecutionResult): string {
  return result.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
}
