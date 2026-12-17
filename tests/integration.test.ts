/* oxlint-disable eslint/curly, eslint/id-length, eslint/init-declarations, eslint/max-lines, eslint/max-lines-per-function, eslint/no-magic-numbers, eslint/no-ternary, eslint/no-useless-escape, eslint/require-await, eslint/sort-imports, import/consistent-type-specifier-style, typescript/no-unsafe-type-assertion, typescript/require-await, unicorn/no-await-expression-member, unicorn/prefer-string-raw, unicorn/prefer-string-replace-all, vitest/max-expects, vitest/no-conditional-in-test, vitest/prefer-expect-assertions, vitest/prefer-lowercase-title, vitest/prefer-to-be-falsy, vitest/prefer-to-be-truthy -- Test fixtures intentionally use literal data, strict assertions, reflective doubles, and string-generated source. */

import { renderPrompt } from '@deepseek-ai/dsh-system-prompt'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { describe, expect, it } from 'vitest'

import type { FakePtcRuntime } from './fake-runtime.ts'
import { createFixtures } from './fixtures.ts'
import {
  createPluginHarness,
  resultContent,
  type PluginHarness,
} from './harness.ts'

const fixtureNames = createFixtures().map((tool) => tool.name)

function mentions(text: string, name: string): boolean {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
  return new RegExp(
    `(?<![A-Za-z0-9_$-])${escaped}(?![A-Za-z0-9_$-])`,
    'u',
  ).test(text)
}

async function withHarness<T>(
  options: Parameters<typeof createPluginHarness>[0],
  use: (harness: PluginHarness) => Promise<T>,
): Promise<T> {
  const harness = await createPluginHarness(options)
  try {
    return await use(harness)
  } finally {
    await harness.dispose()
  }
}

describe('Mini PTC model-facing surface', () => {
  it('exposes only run_code directly and hides host names, group names, guidance and the full SDK', async () => {
    await withHarness({ primeHelp: false }, async (harness) => {
      const assembly = await harness.assemble()
      expect(assembly.tools.map((tool) => tool.name)).toStrictEqual([
        'run_code',
      ])
      const prompt = renderPrompt(assembly)
      expect(prompt).toContain('interface ToolsSdk {}')
      expect(prompt).toContain(
        'function help(args?: { group?: string }): Promise<string>;',
      )
      expect(prompt).toContain('Only `run_code` can be called directly.')
      expect(prompt).not.toContain('ToolArgsMap')
      expect(prompt).not.toContain('ToolOutputMap')
      expect(prompt).not.toContain('Program-only SDK bindings')
      expect(prompt).not.toContain(
        'Fixture guidance must be hidden for Mini PTC.',
      )
      expect(prompt).not.toContain('MCP guidance must be hidden for Mini PTC.')
      expect(prompt).not.toContain(
        'Use the read tool to inspect referenced files before answering.',
      )
      expect(prompt).not.toContain(
        'Do not call present just to list edited source files.',
      )
      expect(prompt).not.toContain('mcp:alpha')
      expect(prompt).not.toContain('web-access')
      for (const name of fixtureNames)
        expect(mentions(prompt, name)).toBe(false)
      const schemaText = JSON.stringify(assembly.tools)
      for (const name of fixtureNames)
        expect(schemaText).not.toContain(`\"${name}\"`)

      const outside = await harness.assembleOutside()
      const outsidePrompt = renderPrompt(outside)
      expect(outside.tools.map((tool) => tool.name)).toContain('read')
      expect(outsidePrompt).toContain(
        'Fixture guidance must be hidden for Mini PTC.',
      )
      expect(outsidePrompt).toContain(
        'MCP guidance must be hidden for Mini PTC.',
      )
      expect(outsidePrompt).toContain(
        'Use the read tool to inspect referenced files before answering.',
      )
      expect(outsidePrompt).toContain(
        'Do not call present just to list edited source files.',
      )
      expect(outsidePrompt).not.toContain('## Discovering tools with help')
    })
  })

  it('keeps the stable SDK skeleton independent of the current bindings', async () => {
    await withHarness({ primeHelp: false }, async (harness) => {
      const before = (await harness.assemble()).sections.find(
        (section) => section.name === 'mini-ptc:prompt',
      )?.text
      expect(before).toContain('interface ToolsSdk {}')
      const reject = harness.ctx.tools.register(
        defineTool({
          name: 'late_tool',
          description: 'A late fixture tool.',
          parameters: { value: { type: 'string', required: true } },
          output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
          },
          async execute(args) {
            return args.value
          },
        }),
      )
      try {
        const after = (await harness.assemble()).sections.find(
          (section) => section.name === 'mini-ptc:prompt',
        )?.text
        expect(after).toBe(before)
        expect(after).not.toContain('late_tool')
      } finally {
        reject()
      }
    })
  })
})

describe('Mini PTC discovery and execution', () => {
  it('reveals groups first, then returns member descriptions and declarations without executing host tools', async () => {
    await withHarness({ primeHelp: false }, async (harness) => {
      const discovered = await harness.run('await help()')
      expect(discovered.isError).toBe(false)
      const catalog = resultContent(discovered)
      expect(catalog).toContain('fs — Files and search：')
      expect(catalog).toContain('web-access — Web search and fetch：')
      expect(catalog).toContain('mcp:alpha — MCP · alpha：')
      for (const name of fixtureNames) expect(catalog).not.toContain(name)
      expect(catalog).not.toContain('interface ToolsSdk {')
      expect(harness.calls).toStrictEqual([])

      const details = await harness.run('await help({ group: "fs" })')
      expect(details.isError).toBe(false)
      const fsText = resultContent(details)
      expect(fsText).toContain('## fs — Files and search')
      expect(fsText).toContain('- "read": Read a text resource at a path.')
      expect(fsText).toContain('Promise<Image>')
      expect(fsText).toContain('/** Resource path to inspect. */')
      expect(fsText).toContain('limit?: number;')
      expect(fsText).toContain('declare global {')
      expect(harness.calls).toStrictEqual([])

      const unknown = await harness.run(
        'await help({ group: "no-such-group" })',
      )
      expect(unknown.isError).toBe(false)
      const unknownText = resultContent(unknown)
      expect(unknownText).toContain('Unknown group "no-such-group".')
      expect(unknownText).toContain('fs — Files and search：')
      for (const name of fixtureNames) expect(unknownText).not.toContain(name)
      expect(harness.calls).toStrictEqual([])

      const canonical = await harness.run(
        [
          'const reply = await tools.help({ group: "mcp:alpha" })',
          'inspect(Object.keys(reply))',
          'inspect(typeof reply.text)',
          'inspect(reply.text.includes("interface ToolsSdk"))',
        ].join('\n'),
      )
      expect(canonical.isError).toBe(false)
      expect(resultContent(canonical)).toContain('["text"]')
      expect(resultContent(canonical)).toContain('string')
      expect(resultContent(canonical)).toContain('true')
      expect(harness.calls).toStrictEqual([])
    })
  })

  it('requires one successful no-argument discovery program before normal work', async () => {
    await withHarness({ primeHelp: false }, async (harness) => {
      const denied = await harness.run(
        'inspect(await tools.read({ path: "too-early" }))',
      )
      expect(denied.isError).toBe(true)
      expect(denied.isError ? denied.error.message : '').toMatch(
        /first program.*await help/u,
      )
      expect(harness.calls).toStrictEqual([])

      const compound = await harness.run('await help(); inspect(1)')
      expect(compound.isError).toBe(true)
      expect(harness.calls).toStrictEqual([])

      const missingArg = await harness.run('await help({})')
      expect(missingArg.isError).toBe(true)
      expect(harness.calls).toStrictEqual([])

      const successful = await harness.run('await help()')
      expect(successful.isError).toBe(false)
      expect(resultContent(successful)).toContain('fs — Files and search：')
      const allowed = await harness.run(
        'inspect(await tools.read({ path: "after" }))',
      )
      expect(allowed.isError).toBe(false)
      expect(harness.calls).toStrictEqual(['read:after'])
    })
  })

  it('does not record discovery when the runtime rejects the first help program', async () => {
    await withHarness({ primeHelp: false }, async (harness) => {
      const runtime = harness.ctx.get('ptcRuntime') as unknown as FakePtcRuntime
      runtime.failNextRun = true
      const failed = await harness.run('await help()')
      expect(failed.isError).toBe(true)
      expect(resultContent(failed)).toContain('planned runtime failure')
      const stillDenied = await harness.run('inspect(1)')
      expect(stillDenied.isError).toBe(true)
      expect(stillDenied.isError ? stillDenied.error.message : '').toMatch(
        /first program/u,
      )
      expect((await harness.run('await help()')).isError).toBe(false)
      expect((await harness.run('inspect(1 + 1)')).isError).toBe(false)
    })
  })

  it('tracks discovery per Session and accepts a returned help call in function-body format', async () => {
    await withHarness({ primeHelp: false }, async (harness) => {
      const first = harness.createAgent('first')
      const second = harness.createAgent('second')
      try {
        expect(
          (
            await first.run(
              'return await help()',
              undefined,
              first.captureStep(),
            )
          ).isError,
        ).toBe(false)
        const denied = await second.run(
          'inspect(1)',
          undefined,
          second.captureStep(),
        )
        expect(denied.isError).toBe(true)
        expect(denied.isError ? denied.error.message : '').toMatch(
          /first program/u,
        )
        expect(
          (await second.run('await help()', undefined, second.captureStep()))
            .isError,
        ).toBe(false)
      } finally {
        await first.dispose()
        await second.dispose()
      }
    })
  })

  it('pins each step to its first binding query and refreshes only on a new step', async () => {
    await withHarness({ primeHelp: false }, async (harness) => {
      const step1 = harness.captureStep()
      expect(
        (await harness.run('await help()', undefined, step1)).isError,
      ).toBe(false)
      const rejectLate = harness.ctx.tools.register(
        defineTool({
          name: 'late_tool',
          description: 'A tool added after the first step queried bindings.',
          parameters: { value: { type: 'string', required: true } },
          output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
          },
          async execute(args) {
            return args.value
          },
        }),
      )
      try {
        const pinned = await harness.run(
          'inspect("late_tool" in tools); await help({ group: "other" })',
          undefined,
          step1,
        )
        expect(resultContent(pinned)).not.toContain('late_tool')
        const unknown = await harness.run(
          'await help({ group: "absent" })',
          undefined,
          step1,
        )
        expect(resultContent(unknown)).toContain('Unknown group "absent".')
        expect(resultContent(unknown)).not.toContain('late_tool')

        const step2 = harness.captureStep()
        const fresh = await harness.run(
          'inspect("late_tool" in tools); await help({ group: "other" })',
          undefined,
          step2,
        )
        expect(resultContent(fresh)).toContain('late_tool')
        const invoked = await harness.run(
          'inspect(await tools.late_tool({ value: "ok" }))',
          undefined,
          step2,
        )
        expect(invoked.isError).toBe(false)
        expect(resultContent(invoked)).toContain('ok')
      } finally {
        rejectLate()
      }
    })
  })

  it('rejects a model-direct host tool call and keeps native scope unfiltered', async () => {
    await withHarness({ primeHelp: false }, async (harness) => {
      const direct = await harness.call('read', { path: 'x' })
      expect(direct.isError).toBe(true)
      expect(direct.isError ? direct.error.message : '').toMatch(
        /unknown tool "read"/u,
      )
      expect(direct.isError ? direct.error.message : '').toContain('run_code')
      const outside = await harness.callOutside('read', { path: 'outside' })
      expect(outside.isError).toBe(false)
      expect(resultContent(outside)).toContain('outside')
      expect(harness.calls).toStrictEqual(['read:outside'])
    })
  })

  it('uses the scoped-repl prompt and accepts only awaited no-argument help as its first program', async () => {
    await withHarness(
      { primeHelp: false, format: 'scoped-repl' },
      async (harness) => {
        const prompt = renderPrompt(await harness.assemble())
        expect(prompt).toContain(
          'Top-level return is unavailable in this format',
        )
        expect(prompt).not.toContain('return await help()')
        const returned = await harness.run('return await help()')
        expect(returned.isError).toBe(true)
        expect(harness.calls).toStrictEqual([])
        expect((await harness.run('await help()')).isError).toBe(false)
      },
    )
  })

  it('removes Mini registrations and prompt filtering while preserving the outside root', async () => {
    const harness = await createPluginHarness({ primeHelp: false })
    try {
      await harness.disposePlugin()
      let failure: unknown
      try {
        await harness.assemble()
      } catch (error: unknown) {
        failure = error
      }
      expect(failure).toBeInstanceOf(Error)
      expect(String(failure)).toMatch(
        /unavailable|no available root|tool registry/iu,
      )
      const outside = await harness.assembleOutside()
      const outsidePrompt = renderPrompt(outside)
      expect(outsidePrompt).toContain(
        'Fixture guidance must be hidden for Mini PTC.',
      )
      expect(outsidePrompt).toContain(
        'MCP guidance must be hidden for Mini PTC.',
      )
      expect(outsidePrompt).not.toContain('## Discovering tools with help')
    } finally {
      await harness.dispose()
    }
  })
})
