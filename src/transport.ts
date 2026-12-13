/* oxlint-disable eslint/prefer-template -- Generated strings are assembled from fragments for readability. */

/**
 * The single model-facing transport tool. It executes a TypeScript program in
 * the host PTC runtime and formats the result for the model.
 *
 * @module mini-ptc/transport
 */

import type { Context } from '@deepseek-ai/cordis'
import type { PtcRunSpec, PtcRuntime } from '@deepseek-ai/dsh-ptc-runtime'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { ToolDefinition, ToolRunContext } from '@deepseek-ai/dsh-tools'

import type { ToolExecutionPipeline } from './bindings.ts'
import {
  FIRST_PROGRAM_ONLY_HELP,
  createToolBindings,
  describeFailure,
  describeSuccess,
  renderPrelude,
} from './bindings.ts'
import type { ResolvedConfig } from './config.ts'
import { isOnlyHelpProgram } from './help.ts'
import type { PromptStateStore } from './prompt-state.ts'
import { programSyntax } from './prompt.ts'
import type { MiniPtcRegistry } from './registry.ts'
import { buildRequest, resolveExecutionContext } from './request.ts'

const NONE = 0

/** Host services shared by the transport definition and each program. */
interface TransportServices {
  ctx: Context
  config: ResolvedConfig
  runtime: PtcRuntime
  promptState: PromptStateStore
  pipeline: ToolExecutionPipeline
  registry: MiniPtcRegistry
}

/** Options for one program execution. */
interface ExecuteOptions extends TransportServices {
  args: { code: string; timeoutMs?: number }
  exec: ToolRunContext
}

async function executeProgram(options: ExecuteOptions): Promise<string> {
  const { ctx, config, runtime, args, exec, promptState, pipeline, registry } =
    options
  const sessionId = exec.agent?.session.id
  const firstProgram =
    sessionId !== undefined && !promptState.hasCalledHelp(sessionId)
  if (firstProgram && !isOnlyHelpProgram(args.code)) {
    throw new Error(
      'the first program in this session must be exactly "return await help()" or "await help()"; the program was not executed',
    )
  }
  const controller = new AbortController()
  const onAbort = (): void => {
    controller.abort(exec.signal.reason)
  }
  if (exec.signal.aborted) {
    controller.abort(exec.signal.reason)
  } else {
    exec.signal.addEventListener('abort', onAbort, { once: true })
  }

  const { cwd, sandboxPolicy } = await resolveExecutionContext(ctx, exec)
  const bindings = createToolBindings({
    config,
    exec,
    controller,
    promptState,
    pipeline,
    definitions: registry.bindings(exec.agent, exec.toolStep),
    firstProgram,
  })
  const { functions, pending, helpBindingName } = bindings
  try {
    const program = renderPrelude(helpBindingName) + args.code
    const request = buildRequest({
      runtime,
      config,
      program,
      timeoutMs: args.timeoutMs,
      cwd,
      sandboxPolicy,
      functions,
      signal: controller.signal,
    })
    const spec: PtcRunSpec = runtime.resolve(request)
    const result = await runtime.run(spec)
    if (result.error !== undefined) {
      throw new Error(describeFailure(result))
    }
    if (firstProgram && sessionId !== undefined) {
      if (bindings.firstProgramViolated()) {
        throw new Error(FIRST_PROGRAM_ONLY_HELP)
      }
      if (!bindings.helpCalled()) {
        throw new Error(
          'the first program in this session must be exactly one help() call; discovery was not recorded',
        )
      }
      promptState.markHelpCalled(sessionId)
      for (const doc of bindings.pendingExact()) {
        promptState.pin(sessionId, doc)
      }
    }
    return describeSuccess(result)
  } finally {
    exec.signal.removeEventListener('abort', onAbort)
    controller.abort('program settled')
    await Promise.allSettled(pending)
  }
}

/**
 * Build the transport tool definition.
 *
 * @param options - Scoped context, config, runtime, prompt state, pipeline, and
 *   registry.
 * @returns A registry-ready tool definition.
 */
function createRunTool(options: TransportServices): ToolDefinition {
  const { ctx, config, runtime, promptState, pipeline, registry } = options
  const instructions = runtime.executionInstructions
  const description = [
    'Execute a TypeScript program against the available tools. Call await help() inside the program to list tools and await help("name") for one tool\'s full schema. The first run in each session must be exactly "return await help()" or "await help()" (an optional string name is allowed); any other source is rejected before execution, and discovery is recorded only after the run succeeds.',
    programSyntax(runtime.programFormat),
    instructions,
  ]
    .filter((part) => part.length > NONE)
    .join(' ')

  return defineTool({
    name: config.toolName,
    description,
    parameters: {
      code: {
        type: 'string',
        required: true,
        description: 'The program: the body of an async TypeScript function.',
      },
      description: {
        type: 'string',
        required: true,
        description:
          'Clear, concise description of what this program does, in the language of the request.',
      },
      timeoutMs: {
        type: 'number',
        description:
          'Optional positive elapsed-time budget in milliseconds. Defaults to '
          + String(config.timeoutMs)
          + '; capped by the runtime.',
      },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    presentCall: (args) => ({
      card: 'generic',
      title: args.description,
      kind: 'execute',
      rawInput: args.code,
    }),
    async execute(args, exec) {
      const output = await executeProgram({
        ctx,
        config,
        runtime,
        args,
        exec,
        promptState,
        pipeline,
        registry,
      })
      return output
    },
  })
}

export { createRunTool }
