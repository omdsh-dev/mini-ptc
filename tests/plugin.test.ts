import { Context } from '@deepseek-ai/cordis'
import { Loader } from '@deepseek-ai/cordis-plugin-loader'
import { SessionId as createSessionId } from '@deepseek-ai/dsh-session'
import { ToolRegistryUnavailableError } from '@deepseek-ai/dsh-tools'
import type { ToolRegistry } from '@deepseek-ai/dsh-tools'
import { ToolStep } from '@deepseek-ai/dsh-tools/pipeline'
import { describe, expect, it } from 'vitest'

import { Config, apply, inject, name } from '#src/index'

import { TEST_GUIDANCE, createPluginHarness } from './harness.ts'

const TEST_TIMEOUT = 5000
const EXPECTED_PROMPT_DISPOSAL_CHANGES = 4
const PROMPT_CHANGE_EVENT_INCREMENT = 1

interface PluginExports {
  readonly name: unknown
  readonly inject: unknown
  readonly Config: unknown
  readonly apply: unknown
}

interface ToolStepProjection {
  readonly name: string
  readonly description: unknown
  readonly parameters: unknown
  readonly output: unknown
  readonly host: unknown
  readonly timeoutMs: unknown
}

function isPluginExports(value: unknown): value is PluginExports {
  return (
    value instanceof Object
    && 'name' in value
    && 'inject' in value
    && 'Config' in value
    && 'apply' in value
  )
}

function requirePluginExports(value: unknown): PluginExports {
  if (!isPluginExports(value)) {
    throw new TypeError('Loader returned invalid exports')
  }
  return value
}

function sectionText(
  assembly: {
    readonly sections: readonly {
      readonly name: string
      readonly text: string
    }[]
  },
  sectionName: string,
): string {
  return (
    assembly.sections.find((section) => section.name === sectionName)?.text
    ?? ''
  )
}

function currentToolNames(ctx: Context): string[] {
  try {
    return ctx.tools.getAll().map((tool) => tool.name)
  } catch (error) {
    if (error instanceof ToolRegistryUnavailableError) {
      return []
    }
    throw error
  }
}

function projectToolStep(toolStep: ToolStep): ToolStepProjection[] {
  return toolStep.declarations.map((definition) => ({
    name: definition.name,
    description: definition.description,
    parameters: definition.parameters,
    output: definition.output.schema,
    host: definition.host,
    timeoutMs: Reflect.get(definition, 'timeoutMs'),
  }))
}

function captureToolStepForScope(
  tools: Pick<ToolRegistry, 'getAll'>,
  scope: object,
): ToolStep {
  const capture = Reflect.get(ToolStep, 'capture')
  if (typeof capture !== 'function') {
    throw new TypeError('ToolStep.capture is unavailable')
  }
  const captured: unknown = Reflect.apply(capture, ToolStep, [tools, scope])
  if (!(captured instanceof ToolStep)) {
    throw new TypeError('ToolStep.capture returned an invalid snapshot')
  }
  return captured
}

function requireMiniContext(
  harness: Awaited<ReturnType<typeof createPluginHarness>>,
): Context {
  const { fiber } = harness
  if (fiber === undefined) {
    throw new TypeError('Mini PTC was not mounted')
  }
  return fiber.ctx
}

describe('plugin loader', () => {
  it('preserves the function-plugin namespace through Loader unwrapping', () => {
    expect.hasAssertions()
    const module = { Config, apply, inject, name }
    const unwrapped = requirePluginExports(
      new Loader(new Context()).unwrapExports(module),
    )
    expect({
      hasNoDefault: !('default' in module),
      preservesIdentity: unwrapped === module,
      name: unwrapped.name,
      inject: unwrapped.inject,
      hasConfig: unwrapped.Config !== undefined,
      applyType: typeof unwrapped.apply,
    }).toStrictEqual({
      hasNoDefault: true,
      preservesIdentity: true,
      name: 'mini-ptc',
      inject: ['tools', 'systemPrompt', 'ptcRuntime'],
      hasConfig: true,
      applyType: 'function',
    })
  })
})

describe('tool step parity', () => {
  it(
    'matches the shipped PTC run_code direct ToolStep projection',
    async () => {
      expect.hasAssertions()
      const harness = await createPluginHarness()
      const mountedFibers: Awaited<ReturnType<Context['plugin']>>[] = []
      try {
        await harness.disposeMini()
        const loader = new Loader(harness.ctx)
        const scope = { id: createSessionId('tool-step-scope-only') }
        const shippedPtc = await import('@deepseek-ai/dsh-tool-registry-ptc')
        expect(shippedPtc).not.toHaveProperty('default')
        expect(loader.unwrapExports(shippedPtc)).toBe(shippedPtc)
        const shippedFiber = await harness.ctx.plugin(shippedPtc)
        mountedFibers.push(shippedFiber)
        const shippedStep = captureToolStepForScope(harness.ctx.tools, scope)
        const shippedDefinitions = projectToolStep(shippedStep)
        expect(
          shippedDefinitions.map((definition) => definition.name),
        ).toStrictEqual(['run_code'])
        await shippedFiber.dispose()
        mountedFibers.pop()

        const miniFiber = await harness.ctx.plugin({
          Config,
          apply,
          inject,
          name,
        })
        mountedFibers.push(miniFiber)
        const miniStep = captureToolStepForScope(harness.ctx.tools, scope)
        const miniDefinitions = projectToolStep(miniStep)
        expect(
          miniDefinitions.map((definition) => definition.name),
        ).toStrictEqual(['run_code'])
        expect(miniDefinitions).toStrictEqual(shippedDefinitions)
      } finally {
        await Promise.all(
          mountedFibers.map(async (fiber) => {
            await fiber.dispose()
          }),
        )
        await harness.dispose()
      }
    },
    TEST_TIMEOUT,
  )
})

describe('fiber disposal', () => {
  it(
    'removes its tool root and prompt sections when disposed',
    async () => {
      expect.hasAssertions()
      const harness = await createPluginHarness()
      try {
        const miniContext = requireMiniContext(harness)
        const { systemPrompt } = miniContext
        const before = await systemPrompt.assemble()
        const directNamesBefore = currentToolNames(harness.ctx)
        let promptChanges = 0
        const disposeObserver = harness.ctx.on('system-prompt/change', () => {
          promptChanges += PROMPT_CHANGE_EVENT_INCREMENT
        })
        try {
          await harness.disposeMini()
        } finally {
          disposeObserver()
        }
        const directNamesAfter = currentToolNames(harness.ctx)
        expect({
          directNamesBefore,
          hidesExternalGuidance: !before.sections.some(
            (section) => section.name === 'tool:external-fixture',
          ),
          declaresProgramHelp: sectionText(before, 'tools:sdk').includes(
            'program-only help',
          ),
          directNamesAfter,
          promptChangesOnDisposal: promptChanges,
        }).toStrictEqual({
          directNamesBefore: ['run_code'],
          hidesExternalGuidance: true,
          declaresProgramHelp: true,
          directNamesAfter: [],
          promptChangesOnDisposal: EXPECTED_PROMPT_DISPOSAL_CHANGES,
        })
      } finally {
        await harness.dispose()
      }
    },
    TEST_TIMEOUT,
  )
})

describe('scope isolation', () => {
  it(
    'does not filter Mini PTC guidance in an independent context',
    async () => {
      expect.hasAssertions()
      const sibling = await createPluginHarness(false)
      try {
        const assembly = await sibling.guidanceCtx.systemPrompt.assemble()
        expect({
          containsFixtureSection: assembly.sections.some(
            (section) => section.name === 'tool:external-fixture',
          ),
          preservesFixtureText:
            sectionText(assembly, 'tool:external-fixture') === TEST_GUIDANCE,
        }).toStrictEqual({
          containsFixtureSection: true,
          preservesFixtureText: true,
        })
      } finally {
        await sibling.dispose()
      }
    },
    TEST_TIMEOUT,
  )
})
