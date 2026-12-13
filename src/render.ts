/* oxlint-disable eslint/prefer-template -- Generated strings are assembled from fragments for readability. */

/**
 * Model-facing rendering of one settled PTC run: captured output text, the
 * completion value, the sandbox fact, and truncation.
 *
 * @module mini-ptc/render
 */

import type { PtcJsonValue, PtcRunResult } from '@deepseek-ai/dsh-ptc-runtime'

const JSON_INDENT = 2
const EMPTY_OUTPUT = '(run completed with no output)'
const NONE = 0

/** One program-output text fragment. */
function renderOutputText(result: PtcRunResult): string {
  return result.output
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')
}

/** Count non-text output entries so the model knows what it cannot see. */
function countImages(result: PtcRunResult): number {
  return result.output.filter((block) => block.type === 'image').length
}

/** A truncated-output notice, or an empty string. */
function renderTruncated(result: PtcRunResult): string {
  if (result.outputTruncated === true) {
    return '\nOutput was truncated.'
  }
  return ''
}

function renderValue(value: PtcJsonValue): string {
  return JSON.stringify(value, undefined, JSON_INDENT) ?? '(unrenderable value)'
}

function renderSandbox(sandbox: PtcRunResult['sandbox']): string | undefined {
  if (sandbox === undefined) {
    return undefined
  }
  let enforcement = ''
  if (sandbox.enforcement !== undefined) {
    enforcement = '; enforcement: ' + sandbox.enforcement
  }
  let denied = ''
  if (sandbox.denied) {
    denied = '; operation denied'
  }
  return 'File sandbox: ' + sandbox.mode + enforcement + denied + '.'
}

function describeFailure(result: PtcRunResult): string {
  const text = renderOutputText(result)
  let logs = ''
  if (text.length > NONE) {
    logs = '\nCaptured output:\n' + text
  }
  const images = countImages(result)
  let imagesNote = ''
  if (images > NONE) {
    imagesNote =
      '\n('
      + String(images)
      + ' image output entries are not shown in this transport.)'
  }
  const sandbox = renderSandbox(result.sandbox)
  let sandboxSuffix = ''
  if (sandbox !== undefined) {
    sandboxSuffix = '\n' + sandbox
  }
  if (result.error === undefined) {
    return 'run failed: ' + logs + imagesNote + sandboxSuffix
  }
  return (
    'run failed ('
    + result.error.kind
    + '): '
    + result.error.message
    + logs
    + imagesNote
    + renderTruncated(result)
    + sandboxSuffix
  )
}

function describeSuccess(result: PtcRunResult): string {
  const parts: string[] = []
  const text = renderOutputText(result)
  if (text.length > NONE) {
    parts.push(text)
  }
  if (result.value !== undefined) {
    parts.push(renderValue(result.value))
  }
  const images = countImages(result)
  if (images > NONE) {
    parts.push(
      '('
        + String(images)
        + ' image output entries are not shown in this transport.)',
    )
  }
  if (result.outputTruncated === true) {
    parts.push('Output was truncated; earlier captured output may be missing.')
  }
  const sandbox = renderSandbox(result.sandbox)
  if (sandbox !== undefined) {
    parts.push(sandbox)
  }
  if (parts.length === NONE) {
    return EMPTY_OUTPUT
  }
  return parts.join('\n\n')
}

export { describeFailure, describeSuccess }
