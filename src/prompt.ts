/**
 * Stable model-facing instructions for Mini PTC.
 *
 * The text below never names a host capability or a tool group. It only
 * describes `run_code`, the discovery protocol, and the empty TypeScript SDK.
 *
 * @module @oh-my-dsh/mini-ptc/prompt
 */

/** The only execution formats accepted by the Mini PTC root. */
type SupportedFormat = 'function-body' | 'scoped-repl'

const SDK_SKELETON = [
  'declare global {',
  '  type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };',
  '  class Image {',
  '    private constructor();',
  '    readonly attachmentId: string;',
  '    readonly path: string;',
  '    readonly width: number;',
  '    readonly height: number;',
  '  }',
  '  function inspect(...values: unknown[]): void;',
  '  class ToolCallError extends Error {',
  '    readonly name: "ToolCallError";',
  '    readonly toolName: string;',
  '  }',
  '  interface ToolsSdk {}',
  '  const tools: ToolsSdk;',
  '  function help(args?: { group?: string }): Promise<string>;',
  '}',
].join('\n')

/** Return the discovery instructions appropriate for one program format. */
function firstProgramInstruction(format: SupportedFormat): string {
  if (format === 'function-body') {
    return 'In the first program of this session, use exactly `await help()` or `return await help()`. Any different program is rejected until that discovery succeeds.'
  }
  return 'In the first program of this session, use exactly `await help()`. Top-level return is unavailable in this format, and any different program is rejected until that discovery succeeds.'
}

/** Render the compact PTC prompt section for the current execution format. */
export function renderPrompt(format: SupportedFormat): string {
  const first = firstProgramInstruction(format)
  return [
    '## Discovering tools with help',
    '',
    'Only `run_code` can be called directly. Its programs call host tools through `tools`; `help` is the runtime API guide.',
    '',
    first,
    '',
    '- `await help()` prints and returns the available tool groups and a short usage guide for each group. No host tool names or signatures are shown yet.',
    '- `await help({ group: "<group>" })` prints and returns that group\'s usage, each member\'s description, and TypeScript declarations that extend `ToolsSdk`.',
    '- Call a discovered member as `await tools.name(args)`, or `await tools["member name"](args)` when its property name is quoted. The resolved value may be an `Image`.',
    '- A failed call rejects with `ToolCallError`; its `toolName` names the failing member. `inspect(...values)` displays selected values in program output.',
    '- Type annotations are advisory and are stripped before execution. The host validates actual arguments and permissions; `help` does not change either.',
    '',
    'The initial SDK contains no tools. Each group aid extends the same interface:',
    '',
    '```ts',
    SDK_SKELETON,
    '```',
  ].join('\n')
}

export type { SupportedFormat }
