/**
 * Program-source helpers for Mini PTC's read-only discovery layer.
 *
 * @module @oh-my-dsh/mini-ptc/prelude
 */

import type { PtcProgramFormat } from '@deepseek-ai/dsh-ptc-runtime'

import type { SupportedFormat } from './prompt.ts'

const FUNCTION_BODY_HELP = /^\s*(?:return\s+)?await\s+help\s*\(\s*\)\s*;?\s*$/u
const SCOPED_REPL_HELP = /^\s*await\s+help\s*\(\s*\)\s*;?\s*$/u

/** Whether a format is accepted by this plugin. */
function isSupportedFormat(
  format: PtcProgramFormat,
): format is SupportedFormat {
  return format === 'function-body' || format === 'scoped-repl'
}

/**
 * Whether the source is exactly one awaited call of the no-argument help API. A
 * return form is accepted only when the runtime supports top-level return.
 */
function isInitialHelpProgram(
  source: string,
  format: SupportedFormat,
): boolean {
  if (format === 'function-body') {
    return FUNCTION_BODY_HELP.test(source)
  }
  return SCOPED_REPL_HELP.test(source)
}

/**
 * Install the top-level `help` wrapper in one program's global scope. The
 * wrapper calls the single registered program binding and only formats its
 * value; it performs no dispatch, caching, or permission changes.
 */
function renderHelpPrelude(bindingName: string): string {
  const access = `tools[${JSON.stringify(bindingName)}]`
  return [
    'globalThis.help = async (args) => {',
    `  const reply = await ${access}(args === undefined ? {} : args)`,
    '  console.log(reply.text)',
    '  return reply.text',
    '}',
    '',
  ].join('\n')
}

/** Prefix one model program with the ephemeral top-level help adapter. */
function withHelpPrelude(source: string, bindingName: string): string {
  return `${renderHelpPrelude(bindingName)}${source}`
}

export {
  isInitialHelpProgram,
  isSupportedFormat,
  renderHelpPrelude,
  withHelpPrelude,
}
