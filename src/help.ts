import type { PtcProgramFormat } from '@deepseek-ai/dsh-ptc-runtime'
import { renderToolsSdk } from '@deepseek-ai/dsh-tool-registry-ptc'
import type {
  PtcToolRegistry,
  ToolSdkSchema,
} from '@deepseek-ai/dsh-tool-registry-ptc'
import { defineTool, projectToolSchema } from '@deepseek-ai/dsh-tools'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'

import { descriptorForGroup, groupIdForTool } from './groups.ts'

const HELP_TOOL_NAME = 'help'
const MAX_DIRECTORY_CHARS = 6000
const MAX_GROUP_DETAILS_CHARS = 32_000
const UNKNOWN_GROUP_MAX_CHARS = 120
const TEXT_START_INDEX = 0
const EMPTY_LENGTH = 0

function capText(text: string, limit: number): string {
  if (text.length <= limit) {
    return text
  }
  const marker =
    '\n\n[Help output truncated; request a narrower group or inspect the returned declarations in smaller parts.]'
  return `${text.slice(TEXT_START_INDEX, limit - marker.length)}${marker}`
}

/** Render group names and use criteria without exposing member names or schemas. */
function renderDirectory(definitions: readonly ToolDefinition[]): string {
  const ids = [
    ...new Set(
      definitions.map((definition) => groupIdForTool(definition.name)),
    ),
  ].toSorted()
  if (ids.length === EMPTY_LENGTH) {
    return 'No program capabilities are available in this tool step.'
  }
  const lines = [
    'Available capability groups (this list contains no member names):',
    ...ids.map((id) => {
      const descriptor = descriptorForGroup(id)
      return `${id} — ${descriptor.title}: ${descriptor.guideline}`
    }),
    '',
    'Request a group with tools.help({ group: "GROUP_ID" }) using an exact id from this list.',
  ]
  return capText(lines.join('\n'), MAX_DIRECTORY_CHARS)
}

/**
 * Project canonical definitions into the exact schema expected by the official
 * renderer.
 */
function sdkSchemaFor(definition: ToolDefinition): ToolSdkSchema {
  return {
    ...projectToolSchema(definition, false),
    output: definition.output.schema,
  }
}

/**
 * Render one group's descriptions and current TypeScript input/output
 * declarations.
 */
function renderGroupDetails(
  id: string,
  definitions: readonly ToolDefinition[],
  format: PtcProgramFormat,
): string {
  const descriptor = descriptorForGroup(id)
  const sections = definitions.map((definition) => {
    const description =
      definition.description.trim() || '(No description declared.)'
    return `### ${definition.name}\n\n${description}`
  })
  const sdk = renderToolsSdk(
    definitions.map((definition) => sdkSchemaFor(definition)),
    format,
  )
  return capText(
    [
      `# ${descriptor.id} — ${descriptor.title}`,
      '',
      descriptor.guideline,
      '',
      'Use the following definitions as the source of truth for this group in the current tool step.',
      '',
      ...sections,
      '',
      '## TypeScript declarations',
      '',
      sdk,
    ].join('\n'),
    MAX_GROUP_DETAILS_CHARS,
  )
}

/** Render an index, group details, or a safe unknown-group response. */
function renderHelp(
  definitions: readonly ToolDefinition[],
  requestedGroup: string | undefined,
  format: PtcProgramFormat,
): string {
  const visible = definitions.filter(
    (definition) =>
      definition.name !== 'run_code' && definition.name !== HELP_TOOL_NAME,
  )
  const directory = renderDirectory(visible)
  const group = requestedGroup?.trim().toLowerCase()
  if (group === undefined || group.length === EMPTY_LENGTH) {
    return directory
  }
  const members = visible.filter(
    (definition) => groupIdForTool(definition.name) === group,
  )
  if (members.length === EMPTY_LENGTH) {
    const shownGroup = group.slice(TEXT_START_INDEX, UNKNOWN_GROUP_MAX_CHARS)
    return capText(
      `Unknown group ${JSON.stringify(shownGroup)}.\n\n${directory}`,
      MAX_GROUP_DETAILS_CHARS,
    )
  }
  return renderGroupDetails(group, members, format)
}

/**
 * Create the official ToolDefinition registered only in the PTC program
 * namespace.
 */
function createHelpDefinition(
  registry: Pick<PtcToolRegistry, 'bindings'>,
  format: PtcProgramFormat,
): ToolDefinition {
  return defineTool({
    name: HELP_TOOL_NAME,
    description:
      'Inspect current capability groups or read one group’s usage and TypeScript declarations. This binding does not execute a capability.',
    parameters: {
      group: {
        type: 'string',
        description:
          'Optional exact group id returned by the capability directory.',
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: { text: { type: 'string', required: true } },
        additionalProperties: false,
      },
      render: (_args, value) => [{ type: 'text', text: value.text }],
    },
    execute: async (args, exec) => {
      if (exec.agent === undefined || exec.toolStep === undefined) {
        throw new Error(
          'Program help requires the Agent and ToolStep that declared this PTC entry.',
        )
      }
      const definitions = registry.bindings(exec.agent, exec.toolStep)
      await Promise.resolve()
      return { text: renderHelp(definitions, args.group, format) }
    },
  })
}

/** Validate that a first program inspects only the ungrouped discovery request. */
function isOnlyInitialHelpProgram(args: unknown): boolean {
  if (
    args === null
    || typeof args !== 'object'
    || !('code' in args)
    || typeof args.code !== 'string'
  ) {
    return false
  }
  const code = args.code.trim().replace(/;$/u, '').replaceAll(/\s+/gu, ' ')
  return code === 'inspect(await tools.help({}))'
}

export {
  createHelpDefinition,
  HELP_TOOL_NAME,
  isOnlyInitialHelpProgram,
  renderHelp,
}
