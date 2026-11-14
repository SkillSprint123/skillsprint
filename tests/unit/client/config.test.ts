import { expect, test } from '@jest/globals'

import {
  basePathSchema,
  featureFlagSchema,
} from '../../../src/shared/config/schemas'
import { parseAppConfig } from '../../../src/shared/config/parse'
import { joinRoute } from '../../../src/shared/routing/paths'
import { appSectionsSchema } from '../../../src/shared/routing/schemas'

test('AI is disabled for false, missing, or invalid feature flags', () => {
  for (const value of ['false', false, undefined, null, '', 'yes', 1]) {
    expect(featureFlagSchema.parse(value)).toBe(false)
  }
  expect(featureFlagSchema.parse('true')).toBe(true)
  expect(featureFlagSchema.parse(true)).toBe(true)
})

test('routes support different deployment prefixes and the root path', () => {
  expect(basePathSchema.parse(undefined)).toBe('/skillsprint')
  expect(joinRoute(basePathSchema.parse('/stand/skillsprint/'), 'plan')).toBe(
    '/stand/skillsprint/plan',
  )
  expect(joinRoute(basePathSchema.parse('/'), 'trainer')).toBe('/trainer')
})

test('Zod validates configuration and applies safe defaults', () => {
  const config = parseAppConfig({ version: '0.1.0', features: {} })
  expect(config.features.aiInterview).toBe(false)
  expect(config.apiBaseUrl).toBe('/api')
  expect(config.basePath).toBe('/skillsprint')
  expect(() => parseAppConfig({ version: 1, features: {} })).toThrow()
  expect(() =>
    parseAppConfig({ version: '0.1.0', apiBaseUrl: 123, features: {} }),
  ).toThrow()
})

test('the section schema rejects unknown and duplicate routes', () => {
  const section = { path: 'plan', title: 'Plan', description: 'Daily tasks' }
  expect(appSectionsSchema.safeParse([section]).success).toBe(true)
  expect(appSectionsSchema.safeParse([section, section]).success).toBe(false)
  expect(
    appSectionsSchema.safeParse([{ ...section, path: 'unknown' }]).success,
  ).toBe(false)
})
