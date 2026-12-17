/* oxlint-disable eslint/new-cap, eslint/no-magic-numbers, node/no-top-level-await, typescript/no-confusing-void-expression, vitest/max-expects, vitest/prefer-expect-assertions, vitest/prefer-lowercase-title, vitest/prefer-to-be-falsy -- Test fixtures intentionally use literal data, strict assertions, reflective doubles, and string-generated source. */

import { Context } from '@deepseek-ai/cordis'
import { Loader } from '@deepseek-ai/cordis-plugin-loader'
import { createScope } from '@deepseek-ai/dsh-scope'
import { PtcToolRegistry } from '@deepseek-ai/dsh-tool-registry-ptc'
import { describe, expect, it } from 'vitest'

import { createHost, createPluginHarness, resultContent } from './harness.ts'

const plugin = await import('#src/index')

describe('Mini PTC plugin namespace and configuration', () => {
  it('preserves the function-plugin namespace through Loader unwrapping', () => {
    const loader = new Loader(new Context())
    expect('default' in plugin).toBe(false)
    expect(loader.unwrapExports(plugin)).toBe(plugin)
    expect(plugin.name).toBe('mini-ptc')
    expect(plugin.inject).toStrictEqual(['tools', 'systemPrompt', 'ptcRuntime'])
    expect(plugin.Config).toBe(PtcToolRegistry.Config)
    expect(plugin.apply).toBeTypeOf('function')
  })

  it('uses the official PTC call-limit configuration defaults', () => {
    expect(plugin.Config({})).toStrictEqual({
      maxSubCallsPerMinute: 1024,
      maxParallelSubCalls: 10,
    })
  })
})

describe('Mini PTC activation boundaries', () => {
  it('rejects a non-TypeScript PTC runtime', async () => {
    const { ctx } = await createHost({ language: 'python' })
    const preset = createScope(ctx, {})
    try {
      await expect(preset.ctx.plugin(plugin, {})).rejects.toThrow(
        /requires a TypeScript PTC runtime/u,
      )
    } finally {
      await preset.dispose()
    }
  })

  it('rejects unsupported program formats', async () => {
    const { ctx } = await createHost({ format: 'script' })
    const preset = createScope(ctx, {})
    try {
      await expect(preset.ctx.plugin(plugin, {})).rejects.toThrow(
        /function-body or scoped-repl/u,
      )
    } finally {
      await preset.dispose()
    }
  })

  it('rejects a direct call when ptcRuntime is unavailable', async () => {
    const { ctx } = await createHost({ mountRuntime: false })
    const preset = createScope(ctx, {})
    try {
      expect(() => plugin.apply(preset.ctx, {})).toThrow(
        /requires the ptcRuntime service/u,
      )
    } finally {
      await preset.dispose()
    }
  })

  it('rejects a second root in the same scope without disturbing the first', async () => {
    const harness = await createPluginHarness({ primeHelp: false })
    try {
      await expect(harness.presetContext.plugin(plugin, {})).rejects.toThrow(
        /root/u,
      )
      const discovered = await harness.run('await help()')
      expect(discovered.isError).toBe(false)
      const assembly = await harness.assemble()
      expect(assembly.tools.map((tool) => tool.name)).toStrictEqual([
        'run_code',
      ])
      expect(
        assembly.sections.filter(
          (section) => section.name === 'mini-ptc:prompt',
        ),
      ).toHaveLength(1)
    } finally {
      await harness.dispose()
    }
  })

  it('keeps top-level help available when a host tool already uses that name', async () => {
    const harness = await createPluginHarness({
      primeHelp: false,
      preexistingHelp: true,
    })
    try {
      const discovered = await harness.run('await help()')
      expect(discovered.isError).toBe(false)
      expect(resultContent(discovered)).toContain('fs — Files and search：')
      const details = await harness.run('await help({ group: "other" })')
      const detailText = resultContent(details)
      expect(detailText).toContain(
        '- "help": Host fixture occupying the conventional help name.',
      )
      expect(detailText).not.toContain('__mini_ptc_help')
      const hostTool = await harness.run(
        'inspect(await tools.help({ value: "from-host" }))',
      )
      expect(hostTool.isError).toBe(false)
      expect(resultContent(hostTool)).toContain('host-tool:from-host')
    } finally {
      await harness.dispose()
    }
  })
})
