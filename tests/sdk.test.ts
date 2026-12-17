/* oxlint-disable eslint/no-magic-numbers, eslint/no-ternary, eslint/no-useless-escape, eslint/prefer-named-capture-group, typescript/no-unsafe-type-assertion, typescript/non-nullable-type-assertion-style, unicorn/import-style, vitest/prefer-expect-assertions, vitest/prefer-expect-resolves, vitest/prefer-lowercase-title -- Test fixtures intentionally use literal data, strict assertions, reflective doubles, and string-generated source. */

import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { groupTools, renderHelpResponse } from '#src/help'
import { renderPrompt } from '#src/prompt'

import { createFixtures } from './fixtures.ts'

async function diagnosticsFor(source: string): Promise<string[]> {
  const directory = await mkdtemp(join(tmpdir(), 'mini-ptc-sdk-'))
  const file = join(directory, 'fixture.ts')
  try {
    await writeFile(file, source, 'utf8')
    const options: ts.CompilerOptions = {
      strict: true,
      noEmit: true,
      target: ts.ScriptTarget.ES2024,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      lib: ['lib.es2024.d.ts'],
      skipLibCheck: true,
      types: [],
    }
    const program = ts.createProgram([file], options)
    return ts.getPreEmitDiagnostics(program).map((diagnostic) => {
      const where =
        diagnostic.file === undefined
          ? ''
          : `${diagnostic.file.fileName}:${diagnostic.start ?? 0}`
      return `${where} TS${diagnostic.code}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')}`
    })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

function codeBlocks(text: string): string[] {
  return [...text.matchAll(/```ts\n([\s\S]*?)\n```/gu)].map(
    (match) => match[1] as string,
  )
}

describe('Mini PTC SDK declarations compile', () => {
  it('validates the stable initial skeleton as a strict TypeScript module', async () => {
    const skeleton = codeBlocks(renderPrompt('function-body'))
    expect(skeleton).toHaveLength(1)
    expect(
      await diagnosticsFor(`export {}\n${skeleton[0] as string}\n`),
    ).toStrictEqual([])
  })

  it('merges actual help declarations and accepts valid calls with accurate result types', async () => {
    const definitions = createFixtures()
    const blocks = groupTools(definitions).flatMap((group) =>
      codeBlocks(renderHelpResponse(definitions, { group: group.key })),
    )
    const skeleton = codeBlocks(renderPrompt('function-body'))[0] as string
    const source = [
      'export {}',
      skeleton,
      ...blocks,
      'async function positive() {',
      "  const readResult = await tools.read({ path: 'file.txt' })",
      '  const content: string = readResult.content',
      '  const optionalLines: number | undefined = readResult.lines',
      "  await tools.read({ path: 'file.txt', limit: 2 })",
      "  const search = await tools['mcp__alpha__search-web']({ query: 'q', limit: 1 })",
      '  const hit: string | undefined = search.hits[0]',
      "  const image: Image = await tools.read_image({ file_path: 'image.png' })",
      "  const cuaResult: Image | { status: string } = await tools.cua({ action: 'wait' })",
      '  const directory: string = await help()',
      "  const details: string = await help({ group: 'fs' })",
      '  const contentOrImage: Promise<string | Image> = Promise.resolve(content as string | Image)',
      '  void [optionalLines, hit, image, cuaResult, directory, details, contentOrImage]',
      '}',
      'void positive',
      '',
      '/* @ts-expect-error a required argument is missing */',
      'void tools.read({})',
      '/* @ts-expect-error the path must be a string */',
      'void tools.read({ path: 7 })',
      '/* @ts-expect-error the result type is not a number */',
      'void Promise.resolve(tools.read({ path: \"x\" }).then(result => { const wrong: number = result.content; return wrong }))',
      '/* @ts-expect-error there is no such member */',
      'void tools.unknown_tool({})',
      '/* @ts-expect-error group must be a string */',
      'void help({ group: 42 })',
      '',
    ].join('\n')
    expect(await diagnosticsFor(source)).toStrictEqual([])
  })
})
