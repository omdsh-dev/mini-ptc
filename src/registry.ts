/**
 * The root tool registry this preset selects. The model sees only the
 * transport; every other registration becomes a program binding.
 *
 * @module mini-ptc/registry
 */

import type { ScopeKey } from '@deepseek-ai/dsh-scope'
import type {
  ToolDefinition,
  ToolRegistry,
  ToolStep,
} from '@deepseek-ai/dsh-tools'

/** One live registration or inclusion source included into this registry. */
type BindingSource = Pick<ToolRegistry, 'get' | 'getAll'>

/**
 * Root registry exposing one model-callable entry: the transport. Every other
 * registration the scope sees stays available to programs as bindings, pinned
 * to each model step so nested calls match what the step declared.
 */
class MiniPtcRegistry implements ToolRegistry {
  private readonly own = new Map<string, ToolDefinition>()
  private readonly sources = new Set<BindingSource>()
  private readonly stepBindings = new WeakMap<
    ToolStep,
    ReadonlyMap<string, ToolDefinition>
  >()
  private readonly toolName: string

  public constructor(toolName: string) {
    this.toolName = toolName
  }

  /** Register one tool directly; duplicate names in this registry fail. */
  public register(tool: ToolDefinition): () => void {
    this.own.set(tool.name, tool)
    return () => {
      if (this.own.get(tool.name) === tool) {
        this.own.delete(tool.name)
      }
    }
  }

  /** Include another registry's entries as program bindings. */
  public include(registry: BindingSource): () => void {
    this.sources.add(registry)
    return () => {
      this.sources.delete(registry)
    }
  }

  /** Resolve one model entry: only the transport is offered directly. */
  public get(name: string, scope?: ScopeKey): ToolDefinition | undefined {
    if (name !== this.toolName) {
      return undefined
    }
    const direct = this.own.get(name)
    if (direct !== undefined) {
      return direct
    }
    for (const source of [...this.sources].toReversed()) {
      const definition = source.get(name, scope)
      if (definition !== undefined) {
        return definition
      }
    }
    return undefined
  }

  /** List the model entries: only the transport. */
  public getAll(scope?: ScopeKey): readonly ToolDefinition[] {
    const transport = this.get(this.toolName, scope)
    if (transport === undefined) {
      return []
    }
    return [transport]
  }

  /**
   * Resolve one nested program call. Without a model step the current bindings
   * decide; with one, only the pinned declaration for that step.
   *
   * @param name - Binding name as registered.
   * @param scope - The calling agent.
   * @param toolStep - The transport call's model step, when it has one.
   * @returns The binding definition, or undefined when the name is unknown.
   */
  public binding(
    name: string,
    scope: ScopeKey | undefined,
    toolStep: ToolStep | undefined,
  ): ToolDefinition | undefined {
    const current = this.lookup(name, scope)
    if (current === undefined || toolStep === undefined) {
      return current
    }
    const declared = this.declaredBindings(toolStep).get(name)
    if (declared === current) {
      return current
    }
    return undefined
  }

  /**
   * List the program bindings one scope or step receives: every registration
   * except the transport, which is model-callable instead.
   *
   * @param scope - The viewing scope.
   * @param toolStep - The transport call's model step, when it has one.
   * @returns Binding definitions in registration order.
   */
  public bindings(
    scope: ScopeKey | undefined,
    toolStep: ToolStep | undefined,
  ): readonly ToolDefinition[] {
    if (toolStep !== undefined) {
      return [...this.declaredBindings(toolStep).values()]
    }
    return this.resolveAll(scope)
  }

  /** Resolve one binding: direct registrations first, then included sources. */
  private lookup(
    name: string,
    scope: ScopeKey | undefined,
  ): ToolDefinition | undefined {
    const direct = this.own.get(name)
    if (direct !== undefined) {
      return direct
    }
    for (const source of [...this.sources].toReversed()) {
      const definition = source.get(name, scope)
      if (definition !== undefined) {
        return definition
      }
    }
    return undefined
  }

  /** Merge direct registrations and every source; nearer entries win. */
  private resolveAll(scope: ScopeKey | undefined): ToolDefinition[] {
    const byName = new Map<string, ToolDefinition>()
    for (const source of this.sources) {
      for (const definition of source.getAll(scope)) {
        byName.set(definition.name, definition)
      }
    }
    for (const definition of this.own.values()) {
      byName.set(definition.name, definition)
    }
    byName.delete(this.toolName)
    return [...byName.values()]
  }

  /** Pin one model step's bindings on first use so programs match it. */
  private declaredBindings(
    toolStep: ToolStep,
  ): ReadonlyMap<string, ToolDefinition> {
    let declared = this.stepBindings.get(toolStep)
    if (declared === undefined) {
      declared = new Map(
        this.resolveAll(toolStep.agent).map((definition) => [
          definition.name,
          definition,
        ]),
      )
      this.stepBindings.set(toolStep, declared)
    }
    return declared
  }
}

export { MiniPtcRegistry }
