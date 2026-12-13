/**
 * Model-facing prompt fragment for the mini PTC transport. The generated SDK is
 * replaced by this short introduction; tool details are fetched at run time
 * through help().
 *
 * @module mini-ptc/prompt
 */

import type { PtcProgramFormat } from '@deepseek-ai/dsh-ptc-runtime'

import { formatDetails } from './help.ts'
import type { ToolDoc } from './help.ts'

/** One backtick, written without a template literal so this file stays plain. */
const TICK = '\u0060'
const NO_TOOLS = 0

/**
 * Model-facing program-syntax description for one runtime format. The mount
 * check accepts only function-body and scoped-repl runtimes; other formats get
 * the function-body wording and never reach a session.
 *
 * @param format - The runtime's program format.
 * @returns Description text.
 */
function programSyntax(format: PtcProgramFormat): string {
  if (format === 'scoped-repl') {
    return (
      'The program is strict-mode TypeScript evaluated as scoped REPL statements'
      + ' in a fresh scope per call: top-level declarations and await are'
      + ' available, top-level return is rejected, and the last expression'
      + ' statement is the result. Emit output with'
      + ` ${TICK}console.log(...)${TICK} or a final expression.`
    )
  }
  return (
    'The program is the body of an async TypeScript function: erasable syntax'
    + ` only, with top-level ${TICK}await${TICK} and ${TICK}return${TICK}.`
  )
}

/** The program-syntax bullet for one runtime format. */
function programBullet(format: PtcProgramFormat): string {
  if (format === 'scoped-repl') {
    return (
      `- The program is strict-mode TypeScript evaluated as scoped REPL statements`
      + ` in a fresh scope per call: top-level ${TICK}await${TICK} and declarations`
      + ` are available, top-level ${TICK}return${TICK} is rejected, and the last`
      + ` expression statement is the result. Emit output with`
      + ` ${TICK}console.log(...)${TICK} or a final expression.`
    )
  }
  return (
    `- The program is the body of an async TypeScript function: erasable syntax`
    + ` only, with top-level ${TICK}await${TICK} and ${TICK}return${TICK}. Emit output`
    + ` with ${TICK}console.log(...)${TICK} or ${TICK}return${TICK}.`
  )
}

/**
 * Render the compact help introduction shown in place of the generated SDK.
 *
 * @param toolName - The single directly callable transport tool.
 * @param format - The runtime's program format.
 * @returns Prompt text.
 */
function renderHelpPrompt(toolName: string, format: PtcProgramFormat): string {
  const toolsAccess = `${TICK}await tools.<name>(args)${TICK}`
  return [
    '## Tool access with help()',
    '',
    `Only ${TICK}${toolName}${TICK} can be called directly. Inside its program:`,
    '',
    `- ${TICK}await help()${TICK} lists every available tool name.`,
    `- The first program in each session must be exactly ${TICK}return await help()${TICK} or ${TICK}await help()${TICK} (an optional string name is allowed). Any other source is rejected before execution, and discovery is recorded only if that program succeeds. Later programs may omit it.`,
    `- ${TICK}await help("name")${TICK} returns that tool's full description, parameters, and output. A fuzzy match returns the name and full description; when nothing matches, the name list is returned instead.`,
    `- Call a tool after ${TICK}help()${TICK} gives you its exact name and arguments: ${toolsAccess}.`,
    `- Tool failures reject with ${TICK}ToolCallError${TICK}; its ${TICK}toolName${TICK} identifies the failing tool.`,
    '',
    programBullet(format),
  ].join('\n')
}

/**
 * Render the help introduction plus any pinned or compaction-featured tools.
 *
 * @param toolName - The single directly callable transport tool.
 * @param format - The runtime's program format.
 * @param tools - Full tool definitions to include after the introduction.
 * @returns Prompt text.
 */
function renderPrompt(
  toolName: string,
  format: PtcProgramFormat,
  tools: readonly ToolDoc[],
): string {
  const intro = renderHelpPrompt(toolName, format)
  if (tools.length === NO_TOOLS) {
    return intro
  }
  return [
    intro,
    '',
    '## Included tool reference',
    '',
    tools.map((tool) => formatDetails(tool)).join('\n\n'),
  ].join('\n')
}

export { programSyntax, renderHelpPrompt, renderPrompt }
