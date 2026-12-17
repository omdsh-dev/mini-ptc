/* oxlint-disable eslint/curly, eslint/no-magic-numbers, eslint/sort-imports, typescript/explicit-function-return-type, typescript/no-non-null-assertion, unicorn/numeric-separators-style, vitest/max-expects, vitest/no-conditional-in-test, vitest/prefer-expect-assertions, vitest/prefer-lowercase-title, vitest/prefer-to-be-falsy -- Test fixtures intentionally use literal data, strict assertions, reflective doubles, and string-generated source. */

import { describe, expect, it } from 'vitest'

import {
  CATALOG_MAX_CHARS,
  classifyTool,
  DETAIL_MAX_CHARS,
  groupTools,
  renderGroupDetails,
  renderHelpResponse,
  renderMethodDeclaration,
} from '#src/help'

import { createFixtures } from './fixtures.ts'

const definitions = createFixtures()
const groups = groupTools(definitions)
const groupOf = (key: string) => {
  const found = groups.find((group) => group.key === key)
  if (found === undefined) throw new TypeError(`missing group ${key}`)
  return found
}

describe('Mini PTC help groups', () => {
  it('classifies shipped-style names and per-server MCP tools', () => {
    expect(classifyTool('read')).toBe('fs')
    expect(classifyTool('write')).toBe('fs')
    expect(classifyTool('read_image')).toBe('fs')
    expect(classifyTool('bash')).toBe('shell')
    expect(classifyTool('web_search')).toBe('web-access')
    expect(classifyTool('ask_user_question')).toBe('ask')
    expect(classifyTool('todo_write')).toBe('plan')
    expect(classifyTool('subagent')).toBe('swarm')
    expect(classifyTool('skill')).toBe('skill')
    expect(classifyTool('document_render')).toBe('document')
    expect(classifyTool('present')).toBe('delivery')
    expect(classifyTool('mcp__alpha__search-web')).toBe('mcp:alpha')
    expect(classifyTool('unexpected_capability')).toBe('other')
  })

  it('builds nonempty groups from exactly the supplied definitions', () => {
    expect(groups.map((group) => group.key)).toStrictEqual([
      'fs',
      'web-access',
      'document',
      'delivery',
      'mcp:alpha',
      'other',
    ])
    expect(groupOf('fs').tools.map((tool) => tool.name)).toStrictEqual([
      'read',
      'read_image',
      'write',
    ])
    expect(groupOf('mcp:alpha').title).toBe('MCP · alpha')
    expect(
      groupTools(definitions.filter((tool) => tool.name !== 'write'))
        .flatMap((group) => group.tools)
        .some((tool) => tool.name === 'write'),
    ).toBe(false)
  })

  it('lists each nonempty group with its title and usage guideline only', () => {
    const directory = renderHelpResponse(definitions, {})
    expect(directory).toContain('fs — Files and search：')
    expect(directory).toContain('web-access — Web search and fetch：')
    expect(directory).toContain('mcp:alpha — MCP · alpha：')
    for (const definition of definitions)
      expect(directory).not.toContain(definition.name)
    expect(directory).not.toContain('interface ToolsSdk')
    expect(directory).not.toContain('parameter')
  })

  it('returns usage, every member description, and one merged-interface declaration block', () => {
    const details = renderGroupDetails(groupOf('fs'))
    expect(details).toContain('## fs — Files and search')
    expect(details).toContain(groupOf('fs').usage)
    expect(details).toContain('- "read": Read a text resource at a path.')
    expect(details).toContain(
      '- "write": Write text to a path and report completion.',
    )
    expect(details).toContain('/** Resource path to inspect. */')
    expect(details).toContain('path: string;')
    expect(details).toContain('limit?: number;')
    expect(details).toContain('Promise<Image>')
    expect(details.match(/```ts/gu)).toHaveLength(1)
    expect(details).toContain('interface ToolsSdk {')
    expect(details).not.toContain('const tools:')
    expect(details).not.toContain('function help(')
  })

  it('uses quoted member names and gives bracket access instructions', () => {
    const details = renderGroupDetails(groupOf('mcp:alpha'))
    expect(details).toContain('"mcp__alpha__search-web"(args: {')
    expect(details).toContain('await tools["member name"](args)')
    expect(details).toContain('Promise<{')
    expect(details).toContain('hits: string[];')
  })

  it('maps adapted program output types to the actual runtime bindings', () => {
    expect(
      renderMethodDeclaration(
        definitions.find((tool) => tool.name === 'read_image')!,
      ),
    ).toContain('Promise<Image>')
    expect(
      renderMethodDeclaration(definitions.find((tool) => tool.name === 'cua')!),
    ).toMatch(/Promise<Image \| \{/u)
    expect(
      renderMethodDeclaration(
        definitions.find((tool) => tool.name === 'read')!,
      ),
    ).toContain('Promise<{')
  })

  it('returns the directory for an unknown group without leaking other members', () => {
    const response = renderHelpResponse(definitions, { group: 'missing' })
    expect(response).toContain('Unknown group "missing".')
    expect(response).toContain('fs — Files and search：')
    for (const definition of definitions)
      expect(response).not.toContain(definition.name)
  })

  it('keeps help responses inside their budgets with explicit full-member truncation', () => {
    const details = renderGroupDetails(groupOf('fs'), 900)
    expect(details.length).toBeLessThanOrEqual(1_100)
    expect(details).toMatch(
      /Help truncated: .*method declarations omitted|Tool descriptions omitted/u,
    )
    expect(details.match(/```/gu)?.length ?? 0).toBeLessThanOrEqual(2)
    const fences = (details.match(/```/gu)?.length ?? 0) / 2
    expect(details.match(/```ts/gu)?.length ?? 0).toBe(fences)
    const catalog = renderHelpResponse(definitions, {}, { catalog: 350 })
    expect(catalog.length).toBeLessThanOrEqual(350)
    expect(catalog).toContain('Help truncated:')
    expect(DETAIL_MAX_CHARS).toBeGreaterThan(CATALOG_MAX_CHARS)
  })
})
