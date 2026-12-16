/** Mini PTC has no user configuration; runtime policy stays Host-owned. */

import schema from '@deepseek-ai/schemastery'

/** Empty config contract accepted by the Cordis Loader. */
type PluginConfig = Record<never, never>

/** Loader-visible empty schema. */
const Config: schema<PluginConfig> = schema.object({})

export { Config, type PluginConfig }
