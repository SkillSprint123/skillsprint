import { getConfigValue, getFeatures, getNavigationValue } from '@brojs/cli'

import pkg from '../../../package.json'
import { sections } from '../routing/sections'
import { appConfigSchema } from './schemas'

const apiBaseUrl = getConfigValue(`${pkg.name}.api`) || undefined

function getFlagOverride(key: string) {
  const value = getConfigValue(`${pkg.name}.${key}`)
  return value === '' ? undefined : value
}

export const appConfig = appConfigSchema.parse({
  basePath: getNavigationValue(`${pkg.name}.main`),
  apiBaseUrl,
  serverAuth: getFlagOverride('server-auth') ?? apiBaseUrl === '/api/go',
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
      getFlagOverride('ai-interview') ??
      getFeatures(pkg.name)?.['ai-interview']?.value,
  },
})
