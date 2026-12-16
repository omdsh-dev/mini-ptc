/** Standalone function plugin selecting the Mini PTC root. */

/** Stable Cordis and preset plugin identifier. */
const name = 'mini-ptc'

/** Host services required by the official registry and scoped prompt. */
const inject: string[] = ['tools', 'systemPrompt', 'ptcRuntime']

export { Config } from './config.ts'
export type { PluginConfig } from './config.ts'
export { apply } from './runtime.ts'
export { inject, name }
