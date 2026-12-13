/**
 * Runtime boundary and Cordis activation for the mini PTC preset.
 *
 * @module mini-ptc/runtime
 */

import type { Context } from '@deepseek-ai/cordis'
/* oxlint-disable import/no-empty-named-blocks, unicorn/require-module-specifiers -- Type-only import activates the compaction session-event declarations. */
import type {} from '@deepseek-ai/dsh-compaction'
/* oxlint-enable import/no-empty-named-blocks, unicorn/require-module-specifiers */
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'
import { ToolExecutionPipeline } from '@deepseek-ai/dsh-tools/pipeline'

import type { PluginConfig } from './config.ts'
import { resolveConfig } from './config.ts'
import { PromptStateStore, sessionIdOfScope } from './prompt-state.ts'
import { renderPrompt } from './prompt.ts'
import { MiniPtcRegistry } from './registry.ts'
import { createRunTool } from './transport.ts'

/** Whether one runtime program format is supported by this transport. */
function isSupportedFormat(format: string): boolean {
  return format === 'function-body' || format === 'scoped-repl'
}

/** Whether one session event completed a compaction without an error. */
function isSuccessfulCompactionEnd(event: SessionEvent): boolean {
  if (event.type !== 'compaction/end') {
    return false
  }
  return event.data.error === undefined
}

/**
 * Apply the plugin to its Cordis context.
 *
 * @param ctx - Agent-scoped context owned by the preset mount.
 * @param config - Configuration resolved by Cordis from the exported schema.
 */
function apply(ctx: Context, config: PluginConfig): void {
  const resolved = resolveConfig(config)
  const runtime = ctx.ptcRuntime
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

  /* The root offers only the transport to the model. Every other
   * registration the scope sees stays reachable inside programs. Nested
   * lookups read the registry, so each call resolves the definition its
   * model step declared. */
  const registry = new MiniPtcRegistry(resolved.toolName)
  const pipeline = new ToolExecutionPipeline(ctx, {
    get: (name, scope, toolStep): ToolDefinition | undefined =>
      registry.binding(name, scope, toolStep),
  })

  /* Present only the transport in this preset's scope. This selection cannot
   * inherit a deployment-wide root registry. */
  ctx.tools.setRoot(registry)

  const promptState = new PromptStateStore()
  ctx.on('session/event', (session, event) => {
    if (isSuccessfulCompactionEnd(event)) {
      promptState.compact(session.id)
    }
  })
  ctx.on('session/disposed', (session) => {
    promptState.delete(session.id)
  })
  ctx.effect((): (() => void) => (): void => {
    promptState.clear()
  })

  ctx.systemPrompt.section({
    name: 'mini-ptc:help',
    order: ctx.systemPrompt.getSectionOrder('TOOLS_SDK'),
    interpolate: false,
    text: (context) => {
      const sessionId = sessionIdOfScope(context.scope)
      if (sessionId === undefined) {
        return renderPrompt(resolved.toolName, format, [])
      }
      return renderPrompt(
        resolved.toolName,
        format,
        promptState.docsFor(sessionId),
      )
    },
  })

  // oxlint-disable-next-line typescript/promise-function-async -- Cordis waterfall listeners return the downstream promise directly.
  ctx.on('system-prompt/assemble', (assembly, _context, next) => {
    assembly.sections = assembly.sections.filter(
      (section) =>
        // Drop generated SDK and tool-guidance sections; help() replaces them.
        !section.name.startsWith('tools:')
        && !section.name.startsWith('tool:')
        && !section.name.startsWith('mcp:'),
    )
    return next()
  })

  ctx.tools.register(
    createRunTool({
      ctx,
      config: resolved,
      runtime,
      promptState,
      pipeline,
      registry,
    }),
  )
}

export { apply }
