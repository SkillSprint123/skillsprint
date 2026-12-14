import { getConfigValue, getFeatures, getNavigationValue } from '@brojs/cli'

import pkg from '../../../package.json'
import { sections } from '../routing/sections'
import { readRegisteredApps } from './brojs-apps'
import { appConfigSchema, moduleBaseUrlSchema } from './schemas'

const apiBaseUrl = getConfigValue(`${pkg.name}.api`) || undefined
const features = getFeatures(pkg.name)
const moduleBaseUrl = moduleBaseUrlSchema.safeParse(getConfigValue('baseUrl'))
const registeredApps = readRegisteredApps()

function readOptionalConfig(key: string) {
  const value = getConfigValue(`${pkg.name}.${key}`)
  return value === '' ? undefined : value
}

function readModuleEntry(nanoId: string) {
  const value = readOptionalConfig(`module.${nanoId}`)
  if (typeof value !== 'string') return ''

  const entry = value.trim()
  if (/^(?:https?:\/\/|\.{0,2}\/)|\.m?js(?:[?#]|$)/i.test(entry)) return entry

  const app = registeredApps.find(({ name }) => name === entry)
  if (!app || !moduleBaseUrl.success) return ''

  return `${moduleBaseUrl.data}/${app.name}/${encodeURIComponent(app.version)}/index.js`
}

function readFeature(key: string) {
  const override = readOptionalConfig(key)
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
  serverAuth: readOptionalConfig('server-auth') ?? apiBaseUrl === '/api/go',
  modules: Object.fromEntries(
    sections.flatMap(({ nanoId }) =>
      nanoId ? [[nanoId, readModuleEntry(nanoId)]] : [],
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
