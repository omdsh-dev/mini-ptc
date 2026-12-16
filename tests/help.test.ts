import type { PtcToolRegistry } from '@deepseek-ai/dsh-tool-registry-ptc'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'
import { describe, expect, it, vi } from 'vitest'

import { groupIdForTool } from '#src/groups'
import {
  HELP_TOOL_NAME,
  createHelpDefinition,
  isOnlyInitialHelpProgram,
  renderHelp,
} from '#src/help'

const TEST_TIMEOUT = 5000
const EXPECTED_MAX_HELP_CHARS = 32_000
const LONG_HELP_DESCRIPTION_CHARS = 40_000

interface TextResult {
  readonly text: string
}

function isTextResult(value: unknown): value is TextResult {
  return (
    value instanceof Object && 'text' in value && typeof value.text === 'string'
  )
}

function requireTextResult(value: unknown): TextResult {
  if (!isTextResult(value)) {
    throw new TypeError('Help returned an invalid result')
  }
  return value
}

function includesAll(text: string, fragments: readonly string[]): boolean {
  return fragments.every((fragment) => text.includes(fragment))
}

function includesNone(text: string, fragments: readonly string[]): boolean {
  return fragments.every((fragment) => !text.includes(fragment))
}

function makeTool(toolName: string, description: string): ToolDefinition {
  return defineTool({
    name: toolName,
    description,
    parameters: {
      path: { type: 'string', required: true, description: 'File path.' },
    },
    output: {
      schema: {
        type: 'object',
        properties: { ok: { type: 'boolean', required: true } },
        additionalProperties: false,
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    execute: async () => {
      await Promise.resolve()
      return { ok: true }
    },
  })
}

describe('help directory', () => {
  it('lists dynamic groups without listing their members', () => {
    expect.hasAssertions()
    const definitions = [
      makeTool('tool-fs-read', 'Read one file using its current contents.'),
      makeTool('mcp__manuals__search', 'Search the manuals server.'),
      makeTool(
        'tool-secret-operation',
        'A capability not named in the directory.',
      ),
      makeTool('run_code', 'Program entry.'),
      makeTool(HELP_TOOL_NAME, 'Help binding.'),
    ]
    const directory = renderHelp(definitions, undefined, 'function-body')
    expect([
      includesAll(directory, [
        'fs — File system',
        'mcp:manuals',
        'other — Other capabilities',
        'tools.help',
      ]),
      includesNone(directory, [
        'tool-fs-read',
        'manuals__search',
        'tool-secret-operation',
        'run_code',
      ]),
    ]).toStrictEqual([true, true])
  })

  it('renders current members and schema declarations for a known group', () => {
    expect.hasAssertions()
    const definitions = [
      makeTool('tool-fs-read', 'Read one file using its current contents.'),
      makeTool('tool-secret-operation', 'A capability outside this group.'),
    ]
    const details = renderHelp(definitions, 'fs', 'function-body')
    expect([
      includesAll(details, [
        'tool-fs-read',
        'Read one file using its current contents.',
        'path',
        'TypeScript declarations',
      ]),
      includesNone(details, ['tool-secret-operation']),
    ]).toStrictEqual([true, true])
  })

  it('returns only the current directory for an unknown group', () => {
    expect.hasAssertions()
    const definitions = [
      makeTool(
        'tool-secret-operation',
        'A capability not in the requested group.',
      ),
      makeTool('mcp__manuals__search', 'Search manuals.'),
    ]
    const unknown = renderHelp(
      definitions,
      'not-a-current-group',
      'function-body',
    )
    expect([
      includesAll(unknown, [
        'Unknown group "not-a-current-group".',
        'mcp:manuals',
      ]),
      includesNone(unknown, ['tool-secret-operation', 'mcp__manuals__search']),
    ]).toStrictEqual([true, true])
  })
})

describe('help binding', () => {
  it('pins program help to the definitions returned for its ToolStep', async () => {
    expect.hasAssertions()
    const definitions = [
      makeTool('fs_read', 'Read a file.'),
      makeTool('web_search', 'Search the web.'),
    ]
    const agent = { id: 'agent-fixture' }
    const toolStep = { declarations: [] }
    const bindings = vi.fn<PtcToolRegistry['bindings']>(() => definitions)
    const help = createHelpDefinition({ bindings }, 'function-body')
    // @ts-expect-error -- this fixture supplies the Agent and ToolStep fields read by help.execute only.
    const resultValue: unknown = await help.execute({}, { agent, toolStep })
    const result = requireTextResult(resultValue)
    expect(bindings).toHaveBeenCalledExactlyOnceWith(agent, toolStep)
    expect([
      includesAll(result.text, ['fs — File system', 'web-access — Web access']),
    ]).toStrictEqual([true])
    expect(help.output.render({}, { text: result.text })).toStrictEqual([
      { type: 'text', text: result.text },
    ])
  })

  it('requires Agent and ToolStep context for program help', async () => {
    expect.hasAssertions()
    const help = createHelpDefinition(
      { bindings: vi.fn<PtcToolRegistry['bindings']>(() => []) },
      'function-body',
    )
    // @ts-expect-error -- missing context is the behavior under test.
    await expect(help.execute({}, {})).rejects.toThrow(
      'requires the Agent and ToolStep',
    )
  })
})

describe('help parser', () => {
  it('classifies common Host and namespaced MCP definition names', () => {
    expect.hasAssertions()
    const names = [
      'tool-fs-search',
      'pwsh',
      'search_web',
      'mcp:local.docs:lookup',
      'mcp__tracker__issue_search',
    ]
    expect(names.map((toolName) => groupIdForTool(toolName))).toStrictEqual([
      'fs',
      'shell',
      'web-access',
      'mcp:local.docs',
      'mcp:tracker',
    ])
  })

  it('admits only an ungrouped help directory as the first program', () => {
    expect.hasAssertions()
    const cases: readonly [unknown, boolean][] = [
      [{ code: 'inspect(await tools.help({}))' }, true],
      [{ code: 'inspect(await tools.help({}));' }, true],
      [{ code: 'await tools.help({})' }, false],
      [{ code: 'return await tools.help({})' }, false],
      [{ code: 'return await tools.help({ group: "fs" })' }, false],
      [{ code: 'return await tools.fs_read({ path: "a" })' }, false],
      [{ code: 'return await tools.help({}); return 1' }, false],
      [
        { code: 'inspect(await tools.help({}))', timeoutMs: TEST_TIMEOUT },
        true,
      ],
      [undefined, false],
    ]
    expect(cases.map(([args]) => isOnlyInitialHelpProgram(args))).toStrictEqual(
      cases.map(([, expected]) => expected),
    )
  })

  it('caps group help with an explicit truncation marker', () => {
    expect.hasAssertions()
    const large = makeTool(
      'document_large',
      'x'.repeat(LONG_HELP_DESCRIPTION_CHARS),
    )
    const output = renderHelp([large], 'document', 'function-body')
    expect({
      withinLimit: output.length <= EXPECTED_MAX_HELP_CHARS,
      hasMarker: output.includes('[Help output truncated;'),
    }).toStrictEqual({ withinLimit: true, hasMarker: true })
  })
})
