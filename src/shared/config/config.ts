import { getConfigValue, getFeatures, getNavigationValue } from '@brojs/cli'

import pkg from '../../../package.json'
import { sections } from '../routing/sections'
import { appConfigSchema } from './schemas'

export const appConfig = appConfigSchema.parse({
  basePath: getNavigationValue(`${pkg.name}.main`),
  apiBaseUrl: getConfigValue(`${pkg.name}.api`) || undefined,
  modules: Object.fromEntries(
    sections.flatMap(({ nanoId }) =>
      nanoId
        ? [[nanoId, getConfigValue(`${pkg.name}.module.${nanoId}`) || '']]
        : [],
    ),
  ),
  version: pkg.version,
  features: {
    aiInterview:
      getConfigValue(`${pkg.name}.ai-interview`) ||
      getFeatures(pkg.name)?.['ai-interview']?.value,
  },
})
