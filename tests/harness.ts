/** Real Cordis/Loader fixture for the Mini PTC plugin. */

import { Context } from '@deepseek-ai/cordis'
import type {
  PtcRunRequest,
  PtcRunResult,
  PtcRunSpec,
} from '@deepseek-ai/dsh-ptc-runtime'
import { PtcRuntime } from '@deepseek-ai/dsh-ptc-runtime'
import { SessionProjectionRegistry } from '@deepseek-ai/dsh-session-projection'
import { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'
import { ToolsService as DshTools } from '@deepseek-ai/dsh-tools'

import { Config, apply, inject, name } from '#src/index'

import { TestSessionData } from './session-data.fixture.ts'

const TEST_GUIDANCE = 'TEST_EXTERNAL_TOOL_GUIDANCE_SENTINEL'
const pluginExports = { Config, apply, inject, name }

class TestPtcRuntime extends PtcRuntime {
  public readonly language = 'typescript'
  public readonly isolation = 'test'
  private readonly executionForbidden = new Error(
    'The test runtime must not execute a program.',
  )

  public override resolve(_request: PtcRunRequest): PtcRunSpec {
    throw this.executionForbidden
  }

  public override async run(_spec: PtcRunSpec): Promise<PtcRunResult> {
    await Promise.resolve()
    throw this.executionForbidden
  }
}

interface PluginHarness {
  ctx: Context
  guidanceCtx: Context
  fiber: Awaited<ReturnType<Context['plugin']>> | undefined
  disposeMini: () => Promise<void>
  dispose: () => Promise<void>
}

async function disposeFibers(
  fibers: readonly Awaited<ReturnType<Context['plugin']>>[],
): Promise<void> {
  const [fiber, ...rest] = fibers
  if (fiber === undefined) {
    return
  }
  await fiber.dispose()
  await disposeFibers(rest)
}

/** Mount real Host services, optional Mini PTC, and deterministic fixtures. */
async function createPluginHarness(
  includeMiniPtc = true,
): Promise<PluginHarness> {
  const ctx = new Context()
  const externalGuidanceFixture = {
    name: 'test-external-tool-guidance',
    inject: ['systemPrompt'],
    apply(context: Context): void {
      context.systemPrompt.section({
        name: 'tool:external-fixture',
        order: 100,
        interpolate: false,
        text: TEST_GUIDANCE,
      })
    },
  }
  const fibers = new Set<Awaited<ReturnType<Context['plugin']>>>()
  const sessionDataFiber = await ctx.plugin(TestSessionData)
  fibers.add(sessionDataFiber)
  const projectionFiber = await ctx.plugin(SessionProjectionRegistry)
  fibers.add(projectionFiber)
  const promptFiber = await ctx.plugin(SystemPrompt)
  fibers.add(promptFiber)
  const guidanceFiber = await ctx.plugin(externalGuidanceFixture)
  fibers.add(guidanceFiber)
  let miniFiber: Awaited<ReturnType<Context['plugin']>> | undefined = undefined
  if (includeMiniPtc) {
    const toolsFiber = await ctx.plugin(DshTools)
    fibers.add(toolsFiber)
    const runtimeFiber = await ctx.plugin(TestPtcRuntime)
    fibers.add(runtimeFiber)
    miniFiber = await ctx.plugin(pluginExports)
    fibers.add(miniFiber)
  }
  const disposeMini = async (): Promise<void> => {
    const fiber = miniFiber
    if (fiber === undefined) {
      return
    }
    miniFiber = undefined
    fibers.delete(fiber)
    await fiber.dispose()
  }
  return {
    ctx,
    guidanceCtx: guidanceFiber.ctx,
    fiber: miniFiber,
    disposeMini,
    async dispose(): Promise<void> {
      const disposeInReverse = [...fibers].toReversed()
      fibers.clear()
      await disposeFibers(disposeInReverse)
    },
  }
}

export { createPluginHarness, TEST_GUIDANCE }
