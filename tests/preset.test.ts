/* oxlint-disable eslint/curly, vitest/max-expects, vitest/prefer-expect-assertions, vitest/prefer-lowercase-title -- Test fixtures intentionally use literal data, strict assertions, reflective doubles, and string-generated source. */

import { readFile } from 'node:fs/promises'

import { describe, expect, it } from 'vitest'

const ROOT = new URL('../', import.meta.url)
const shippedPath = new URL('tests/fixtures/shipped-ptc-rc1.patch.yml', ROOT)
const actualPath = new URL('cordis.patch.yml', ROOT)

async function patchTexts(): Promise<{ shipped: string; actual: string }> {
  const [shipped, actual] = await Promise.all([
    readFile(shippedPath, 'utf8'),
    readFile(actualPath, 'utf8'),
  ])
  return { shipped, actual }
}

function expectedFromShipped(shipped: string): string {
  const oldComments = [
    '# Agent preset ptc: one `@deepseek-ai/dsh-agent-preset` declaration inserted',
    "# after the web patch. Edits saved from the Web editor override this row's",
    '# `config.plugins` by id from the profile patch.',
    '',
  ].join('\n')
  if (!shipped.startsWith(oldComments))
    throw new Error('the baseline comments changed')
  const body = shipped
    .slice(oldComments.length)
    .replace(
      "    - id: preset-ptc\n      name: '@deepseek-ai/dsh-agent-preset'\n      config:\n        id: ptc\n        order: 3\n",
      [
        '    - id: preset-mini-ptc',
        "      name: '@deepseek-ai/dsh-agent-preset'",
        '      config:',
        '        id: mini-ptc',
        '        name: Mini PTC',
        '        description: Single-entry run_code with grouped runtime help() discovery and typed SDK declarations.',
        '        order: 6',
        '',
      ].join('\n'),
    )
    .replace(
      "          - id: tool-registry-ptc\n            name: '@deepseek-ai/dsh-tool-registry-ptc'\n",
      [
        '          - id: mini-ptc',
        "            name: '@oh-my-dsh/mini-ptc'",
        '',
      ].join('\n'),
    )
  const header = [
    '# Mini PTC agent preset: a complete copy of the shipped rc.1 ptc preset.',
    '# Preserve its host tool rows, provider configs, context rows and platform gates;',
    '# only the preset identity and the PTC root package change here.',
    "# Edits saved from the Web editor override this row's config.plugins by id.",
    '',
  ].join('\n')
  return header + body
}

describe('Mini PTC shipped preset baseline', () => {
  it('copies every shipped rc.1 ptc row/config/gate and changes only identity, display copy, order and root package', async () => {
    const { shipped, actual } = await patchTexts()
    expect(actual).toBe(expectedFromShipped(shipped))
    expect(shipped).toContain(
      "          - id: tool-registry-ptc\n            name: '@deepseek-ai/dsh-tool-registry-ptc'",
    )
    expect(actual).not.toContain('@deepseek-ai/dsh-tool-registry-ptc')
    expect(actual).toContain(
      "          - id: mini-ptc\n            name: '@oh-my-dsh/mini-ptc'",
    )
    expect(actual).not.toContain('default:')
    for (const id of [
      'tool-bash',
      'tool-pwsh',
      'tool-fs',
      'tool-fs-search',
      'tool-jobs',
      'tool-schedule',
      'skill-filesystem',
      'tool-skill',
      'tool-goal',
      'plan-mode',
      'compaction-basic',
      'tool-result-pruner',
      'tool-subagent',
      'tool-subagent-fork',
      'workflow-ptc',
      'tool-workflow',
      'tool-ask-user',
      'tool-todo',
      'tool-web',
      'present',
      'tool-document',
      'tool-plugin-manager',
      'tool-plugin-market',
    ]) {
      expect(actual).toContain(`- id: ${id}`)
    }
    expect(actual).toContain("disabled: !!js process.platform === 'win32'")
    expect(actual).toContain("disabled: !!js process.platform !== 'win32'")
  })
})
