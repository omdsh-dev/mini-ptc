/* oxlint-disable eslint/curly, eslint/max-lines-per-function, eslint/no-magic-numbers, eslint/require-await, import/exports-last, import/group-exports, typescript/require-await -- Test fixtures intentionally use literal data, strict assertions, reflective doubles, and string-generated source. */

/** Deterministic fixture tools for the real rc.1 registry and pipeline tests. */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'

export interface FixtureRecorder {
  readonly calls: string[]
}

function text(value: string): { type: 'text'; text: string }[] {
  return [{ type: 'text', text: value }]
}

/** Definitions visible to programs in the harness and in pure help tests. */
export function createFixtures(calls: string[] = []): ToolDefinition[] {
  const read = defineTool({
    name: 'read',
    description: 'Read a text resource at a path.',
    parameters: {
      path: {
        type: 'string',
        required: true,
        description: 'Resource path to inspect.',
      },
      limit: { type: 'number', description: 'Maximum number of lines.' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          content: {
            type: 'string',
            required: true,
            description: 'Resource text.',
          },
          lines: { type: 'number', description: 'Number of returned lines.' },
        },
      },
      render: (_args, value) => text(value.content),
    },
    async execute(args) {
      calls.push(`read:${args.path}`)
      return { content: `fixture ${args.path}`, lines: args.limit ?? 1 }
    },
  })
  const write = defineTool({
    name: 'write',
    description: 'Write text to a path and report completion.',
    parameters: {
      path: {
        type: 'string',
        required: true,
        description: 'Destination path.',
      },
      content: {
        type: 'string',
        required: true,
        description: 'Text to store.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: { ok: { type: 'boolean', required: true } },
      },
      render: (_args, value) => text(String(value.ok)),
    },
    async execute(args) {
      calls.push(`write:${args.path}`)
      return { ok: args.content.length > 0 }
    },
  })
  const webSearch = defineTool({
    name: 'web_search',
    description: 'Search the web for current information.',
    parameters: { query: { type: 'string', required: true } },
    output: {
      schema: { type: 'array', items: { type: 'string' } },
      render: (_args, value) => text(value.join('\n')),
    },
    async execute(args) {
      calls.push(`web_search:${args.query}`)
      return [`hit for ${args.query}`]
    },
  })
  const mcp = defineTool({
    name: 'mcp__alpha__search-web',
    description: 'Search from the alpha MCP fixture.',
    parameters: {
      query: { type: 'string', required: true },
      limit: { type: 'number', description: 'Maximum hit count.' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          hits: { type: 'array', required: true, items: { type: 'string' } },
        },
      },
      render: (_args, value) => text(value.hits.join('\n')),
    },
    async execute(args) {
      calls.push(`mcp:${args.query}`)
      return { hits: [`mcp hit ${args.query}`] }
    },
  })
  const readImage = defineTool({
    name: 'read_image',
    description: 'Read an image from a path.',
    parameters: { file_path: { type: 'string', required: true } },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: { note: { type: 'string', required: true } },
      },
      render: (_args, value) => text(value.note),
    },
    async execute() {
      calls.push('read_image')
      return { note: 'fixture image' }
    },
  })
  const cua = defineTool({
    name: 'cua',
    description: 'Act through a computer-use fixture.',
    parameters: { action: { type: 'string', required: true } },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: { status: { type: 'string', required: true } },
      },
      render: (_args, value) => text(value.status),
    },
    async execute() {
      calls.push('cua')
      return { status: 'done' }
    },
  })
  const documentRender = defineTool({
    name: 'document_render',
    description: 'Render a document for review.',
    parameters: { path: { type: 'string', required: true } },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => text(value),
    },
    async execute() {
      calls.push('document_render')
      return 'rendered'
    },
  })
  const present = defineTool({
    name: 'present',
    description: 'Declare existing files as final deliverables.',
    parameters: {
      paths: { type: 'array', required: true, items: { type: 'string' } },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: { delivered: { type: 'boolean', required: true } },
      },
      render: (_args, value) => text(String(value.delivered)),
    },
    async execute() {
      calls.push('present')
      return { delivered: true }
    },
  })
  return [read, write, webSearch, mcp, readImage, cua, documentRender, present]
}

/** Register the fixture definitions through the real ToolsService. */
export function registerFixtures(
  ctx: Context,
  calls: string[] = [],
): readonly ToolDefinition[] {
  const definitions = createFixtures(calls)
  for (const definition of definitions) ctx.tools.register(definition)
  return definitions
}
