import { getConfigValue, getFeatures, getNavigationValue } from '@brojs/cli'

import pkg from '../../../package.json'
import { sections } from '../routing/sections'
import { appConfigSchema } from './schemas'

const apiBaseUrl = getConfigValue(`${pkg.name}.api`) || undefined
const features = getFeatures(pkg.name)

function getFlagOverride(key: string) {
  const value = getConfigValue(`${pkg.name}.${key}`)
  return value === '' ? undefined : value
}

function readFeature(key: string) {
  const override = getFlagOverride(key)
  const feature = features?.[key]
  if (feature && typeof feature === 'object') {
    const enabled = !('on' in feature && feature.on === false)
    return override ?? (enabled ? feature.value : false)
  }
  return override ?? feature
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
    'learning-plan': readFeature('learning-plan'),
    trainer: readFeature('trainer'),
    interview: readFeature('ai-interview'),
    progress: readFeature('progress'),
  },
})
