/**
 * Official PTC call limits and schema, re-exported for this plugin.
 *
 * @module @oh-my-dsh/mini-ptc/config
 */

import type { PtcToolRegistryOptions } from '@deepseek-ai/dsh-tool-registry-ptc'

/** Partial call-limit configuration accepted by the official registry. */
export type PluginConfig = NonNullable<PtcToolRegistryOptions['config']>

export { Config } from '@deepseek-ai/dsh-tool-registry-ptc'
