/**
 * Standalone function plugin for the Mini PTC agent preset.
 *
 * @module @oh-my-dsh/mini-ptc
 */

/** Cordis plugin name; stable across the published package. */
const name = 'mini-ptc'

/** Host services required before the Mini PTC root can activate. */
const inject = ['tools', 'systemPrompt', 'ptcRuntime']

export { Config } from './config.ts'
export type { PluginConfig } from './config.ts'
export { apply } from './runtime.ts'
export { inject, name }
