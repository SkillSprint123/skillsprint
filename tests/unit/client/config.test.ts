import { expect, jest, test } from '@jest/globals'

import {
  appConfigSchema,
  basePathSchema,
  featureFlagSchema,
} from '../../../src/shared/config/schemas'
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
  const config = appConfigSchema.parse({ version: '0.1.0', features: {} })
  expect(config.features).toEqual({
    'learning-plan': false,
    trainer: false,
    interview: false,
    progress: false,
  })
  expect(config.serverAuth).toBe(false)
  expect(config.apiBaseUrl).toBe('/api')
  expect(config.basePath).toBe('/skillsprint')
  expect(() => appConfigSchema.parse({ version: 1, features: {} })).toThrow()
  expect(() =>
    appConfigSchema.parse({ version: '0.1.0', apiBaseUrl: 123, features: {} }),
  ).toThrow()
})

test.each([
  {
    api: '/api/go',
    serverAuth: undefined,
    interview: '',
    expectedServerAuth: true,
    expectedInterview: true,
  },
  {
    api: '/api/go',
    serverAuth: false,
    interview: false,
    expectedServerAuth: false,
    expectedInterview: false,
  },
  {
    api: 'https://api.example.test/api/browser',
    serverAuth: 'true',
    interview: 'false',
    expectedServerAuth: true,
    expectedInterview: false,
  },
])(
  'uses BroJS config for $api with interview override $interview',
  (settings) => {
    const entry = 'https://modules.example.test/interview/index.js'
    const values: Record<string, unknown> = {
      'skillsprint.api': settings.api,
      'skillsprint.server-auth': settings.serverAuth,
      'skillsprint.ai-interview': settings.interview,
      'skillsprint.module.interview': entry,
    }
    jest.isolateModules(() => {
      jest.doMock('@brojs/cli', () => ({
        getConfigValue: (key: string) => values[key],
        getFeatures: () => ({ 'ai-interview': { value: true } }),
        getNavigationValue: () => '/skillsprint',
      }))
      const { appConfig } = jest.requireActual<
        typeof import('../../../src/shared/config/config')
      >('../../../src/shared/config/config')
      expect(appConfig).toMatchObject({
        apiBaseUrl: settings.api,
        serverAuth: settings.expectedServerAuth,
        modules: { interview: entry },
        features: { interview: settings.expectedInterview },
      })
    })
  },
)

test.each([
  {
    title: 'builds CDN URLs from the versions selected in BroJS',
    values: {
      baseUrl: 'https://static.brojs.ru/',
      'skillsprint.module.learning-plan': 'skillsprint-learning-plan',
      'skillsprint.module.trainer': 'skillsprint-trainer',
      'skillsprint.module.interview': 'skillsprint-Interview',
      'skillsprint.module.progress': 'skillsprint-progress',
    },
    apps: {
      '/skillsprint': { name: 'skillsprint', version: 'main' },
      '/learning-plan': { name: 'skillsprint-learning-plan', version: 'main' },
      '/trainer': { name: 'skillsprint-trainer', version: '0.1.1' },
      '/interview': { name: 'skillsprint-Interview', version: '0.2.0-rc.1' },
      '/progress': { name: 'skillsprint-progress', version: 'master' },
    },
    expected: {
      'learning-plan':
        'https://static.brojs.ru/skillsprint-learning-plan/main/index.js',
      trainer: 'https://static.brojs.ru/skillsprint-trainer/0.1.1/index.js',
      interview:
        'https://static.brojs.ru/skillsprint-Interview/0.2.0-rc.1/index.js',
      progress: 'https://static.brojs.ru/skillsprint-progress/master/index.js',
    },
  },
  {
    title: 'reads versions from the inline fireapp bootstrap',
    values: {
      baseUrl: '/static/',
      'skillsprint.module.trainer': 'skillsprint-trainer',
      'skillsprint.module.interview': 'skillsprint-interview-vue',
      'skillsprint.module.progress': 'http://localhost:5175/index.js',
    },
    inline: true,
    apps: {
      '/skillsprint': { name: 'skillsprint', version: '1.0.0' },
      '/stand/trainer': { name: 'skillsprint-trainer', version: '0.1.3' },
      '/stand/interview': {
        name: 'skillsprint-interview-vue',
        version: 'master',
      },
      '/stand/plan': { name: 'skillsprint-learning-plan', version: '0.1.0' },
      '/stand/progress': { name: 'skillsprint-progress', version: 'main' },
    },
    expected: {
      'learning-plan': '',
      trainer: '/static/skillsprint-trainer/0.1.3/index.js',
      interview: '/static/skillsprint-interview-vue/master/index.js',
      progress: 'http://localhost:5175/index.js',
    },
  },
  {
    title: 'leaves references unresolved when BroJS sends only the shell',
    values: {
      baseUrl: 'https://static.brojs.ru',
      'skillsprint.module.trainer': 'skillsprint-trainer',
      'skillsprint.module.interview': '0.1.0',
      'skillsprint.module.progress': 'http://localhost:5175/index.js',
    },
    apps: { '/skillsprint': { name: 'skillsprint', version: 'master' } },
    expected: {
      'learning-plan': '',
      trainer: '',
      interview: '',
      progress: 'http://localhost:5175/index.js',
    },
  },
  {
    title: 'rejects invalid base URLs without interrupting legacy loads',
    values: {
      baseUrl: 'https://',
      'skillsprint.module.trainer': 'skillsprint-trainer',
      'skillsprint.module.progress': 'http://localhost:5175/index.js',
    },
    apps: { '/trainer': { name: 'skillsprint-trainer', version: '0.1.1' } },
    expected: {
      'learning-plan': '',
      trainer: '',
      interview: '',
      progress: 'http://localhost:5175/index.js',
    },
  },
])('$title', ({ values, apps, inline, expected }) => {
  const configValues: Record<string, unknown> = values
  if (inline) {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {
        scripts: [
          {
            textContent: `fireapp({ apps: ${JSON.stringify(apps)},
          navigations: {}, config: ${JSON.stringify(values)}, features: {} })`,
          },
        ],
      },
    })
  } else {
    Object.defineProperty(globalThis, '__BROJS_CONFIG__', {
      configurable: true,
      value: { apps },
    })
  }
  try {
    jest.isolateModules(() => {
      jest.doMock('@brojs/cli', () => ({
        getConfigValue: (key: string) => configValues[key],
        getFeatures: () => ({}),
        getNavigationValue: () => '/skillsprint',
      }))
      const { appConfig } = jest.requireActual<
        typeof import('../../../src/shared/config/config')
      >('../../../src/shared/config/config')
      expect(appConfig.modules).toEqual(expected)
    })
  } finally {
    Reflect.deleteProperty(globalThis, 'document')
    Reflect.deleteProperty(globalThis, '__BROJS_CONFIG__')
  }
})

test.each([
  { on: true, value: 'true', expected: true },
  { on: true, value: 'false', expected: false },
  { on: false, value: 'true', expected: false },
])(
  'reads BroJS features with on=$on and value=$value',
  ({ on, value, expected }) => {
    jest.isolateModules(() => {
      jest.doMock('@brojs/cli', () => ({
        getConfigValue: () => undefined,
        getFeatures: (name: string) =>
          name === 'skillsprint'
            ? {
                'learning-plan': { on, value, key: 'learning-plan' },
                trainer: { on, value, key: 'trainer' },
                'ai-interview': { on, value, key: 'ai-interview' },
                progress: { on, value, key: 'progress' },
              }
            : undefined,
        getNavigationValue: () => '/skillsprint',
      }))
      const { appConfig } = jest.requireActual<
        typeof import('../../../src/shared/config/config')
      >('../../../src/shared/config/config')
      expect(appConfig.features).toEqual({
        'learning-plan': expected,
        trainer: expected,
        interview: expected,
        progress: expected,
      })
    })
  },
)

test('BroJS can omit disabled features and publish enabled values directly', () => {
  jest.isolateModules(() => {
    jest.doMock('@brojs/cli', () => ({
      getConfigValue: () => undefined,
      getFeatures: () => ({ 'learning-plan': 'true', progress: true }),
      getNavigationValue: () => '/skillsprint',
    }))
    const { appConfig } = jest.requireActual<
      typeof import('../../../src/shared/config/config')
    >('../../../src/shared/config/config')
    expect(appConfig.features).toEqual({
      'learning-plan': true,
      trainer: false,
      interview: false,
      progress: true,
    })
  })
})

test('the section schema rejects unknown and duplicate routes', () => {
  const section = { path: 'plan', title: 'Plan', description: 'Daily tasks' }
  expect(appSectionsSchema.safeParse([section]).success).toBe(true)
  expect(appSectionsSchema.safeParse([section, section]).success).toBe(false)
  expect(
    appSectionsSchema.safeParse([{ ...section, path: 'unknown' }]).success,
  ).toBe(false)
})
