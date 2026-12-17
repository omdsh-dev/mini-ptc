/* oxlint-disable eslint/class-methods-use-this, eslint/curly, eslint/max-classes-per-file, eslint/no-empty-function, eslint/no-ternary, eslint/prefer-destructuring, eslint/prefer-template, typescript/explicit-member-accessibility, typescript/no-unnecessary-type-assertion, typescript/no-unsafe-assignment, typescript/no-unsafe-type-assertion, typescript/strict-boolean-expressions, unicorn/custom-error-definition, unicorn/no-array-callback-reference, unicorn/no-null -- Test fixtures intentionally use literal data, strict assertions, reflective doubles, and string-generated source. */

/** In-process runtime test double. It executes the function-body contract only. */

import type { Context } from '@deepseek-ai/cordis'
import { PtcInspectableValue, PtcRuntime } from '@deepseek-ai/dsh-ptc-runtime'
import type {
  PtcJsonValue,
  PtcProgramFormat,
  PtcRunRequest,
  PtcRunResult,
  PtcRunSpec,
} from '@deepseek-ai/dsh-ptc-runtime'

type BindingError = new (memberName: string, message: string) => Error

interface FakeRuntimeConfig {
  readonly format?: PtcProgramFormat
  readonly language?: string
}

function buildErrorClass(
  namespace: PtcRunRequest['bindings'][number],
): BindingError | undefined {
  const descriptor = namespace.errorClass
  if (descriptor === undefined) return undefined
  const errorName = descriptor.name
  const memberNameProperty = descriptor.memberNameProperty
  return class FakeBindingError extends Error {
    constructor(memberName: string, message: string) {
      super(message)
      this.name = errorName
      Object.defineProperty(this, memberNameProperty, {
        value: memberName,
        enumerable: true,
      })
    }
  }
}

function display(value: unknown): string {
  if (typeof value === 'string') return value
  return JSON.stringify(value) ?? ''
}

function makeConsole(logs: string[]): Console {
  const write = (...args: unknown[]): void => {
    logs.push(args.map(display).join(' '))
  }
  return {
    log: write,
    info: write,
    warn: write,
    error: write,
    debug: write,
  } as unknown as Console
}

/**
 * Small in-process provider used only for tests of the public plugin
 * composition.
 */
export class FakePtcRuntime extends PtcRuntime {
  readonly language: string
  readonly isolation = 'process'
  private readonly format: PtcProgramFormat
  /** Test hook: make the next evaluation fail before running program code. */
  failNextRun = false

  constructor(ctx: Context, config: FakeRuntimeConfig = {}) {
    super(ctx)
    this.language = config.language ?? 'typescript'
    this.format = config.format ?? 'function-body'
  }

  override get programFormat(): PtcProgramFormat {
    return this.format
  }

  resolve(request: PtcRunRequest): PtcRunSpec {
    return {
      ...request,
      cwd: request.cwd ?? process.cwd(),
      timeoutMs: request.timeoutMs ?? null,
    }
  }

  async run(spec: PtcRunSpec): Promise<PtcRunResult> {
    if (spec.signal?.aborted)
      return {
        output: [],
        error: { kind: 'abort', message: 'program aborted' },
      }
    if (this.failNextRun) {
      this.failNextRun = false
      return {
        output: [],
        error: { kind: 'exception', message: 'planned runtime failure' },
      }
    }
    const logs: string[] = []
    const classes = spec.bindings.map((namespace) => buildErrorClass(namespace))
    const namespaces = spec.bindings.map((namespace, index) => {
      const ErrorClass = classes[index]
      const members: Record<string, unknown> = Object.create(null)
      for (const [name, fn] of Object.entries(namespace.functions)) {
        members[name] = async (args: unknown): Promise<PtcJsonValue> => {
          try {
            const resolved = await fn(args)
            return resolved instanceof PtcInspectableValue
              ? (resolved.value as PtcJsonValue)
              : resolved
          } catch (error: unknown) {
            if (ErrorClass === undefined) throw error
            const message =
              error instanceof Error ? error.message : String(error)
            throw new ErrorClass(name, message)
          }
        }
      }
      return members
    })
    const parameters = spec.bindings.map((namespace) => namespace.global)
    const values: unknown[] = [...namespaces]
    for (const [index, ErrorClass] of classes.entries()) {
      const descriptor = spec.bindings[index]?.errorClass
      if (ErrorClass !== undefined && descriptor !== undefined) {
        parameters.push(descriptor.name)
        values.push(ErrorClass)
      }
    }
    parameters.push('console', 'inspect')
    values.push(makeConsole(logs), (...args: unknown[]): void => {
      logs.push(args.map(display).join(' '))
    })
    const previousHelp = (globalThis as { help?: unknown }).help
    try {
      const AsyncFunction = (async (): Promise<void> => {}).constructor as new (
        ...args: string[]
      ) => (...values: unknown[]) => Promise<unknown>
      const result = await new AsyncFunction(
        ...parameters,
        "'use strict';\n" + spec.program,
      )(...values)
      return result === undefined
        ? { output: logs.map((text) => ({ type: 'text', text })) }
        : {
            output: logs.map((text) => ({ type: 'text', text })),
            value: structuredClone(result) as PtcJsonValue,
          }
    } catch (error: unknown) {
      return {
        output: logs.map((text) => ({ type: 'text', text })),
        error: {
          kind: 'exception',
          message: error instanceof Error ? error.message : String(error),
        },
      }
    } finally {
      if (previousHelp === undefined)
        delete (globalThis as { help?: unknown }).help
      else (globalThis as { help?: unknown }).help = previousHelp
    }
  }
}
