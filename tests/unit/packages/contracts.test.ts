import { expect, test } from '@jest/globals'

import {
  assertNanoContext,
  assertNanoInstance,
  assertNanoModule,
  assertNanoRegistry,
  nanoElementSchema,
} from '../../../packages/contracts/src'
import type { NanoModule } from '../../../packages/contracts/src/types'

test('the contract accepts synchronous and asynchronous mounts', async () => {
  let cleanups = 0
  const instance = {
    unmount: () => {
      cleanups += 1
    },
  }
  for (const mount of [() => instance, async () => instance]) {
    const module: NanoModule = { contractVersion: 1, mount }
    assertNanoModule(module)
    const result = await module.mount({} as HTMLElement, {
      basePath: '/skillsprint/trainer',
      apiBaseUrl: '/api',
      user: null,
      navigate: () => {},
    })
    assertNanoInstance(result)
    await result.unmount()
  }
  expect(cleanups).toBe(2)
})

test('incompatible versions are rejected without calling mount', () => {
  let called = false
  expect(() =>
    assertNanoModule({
      contractVersion: 2,
      mount: () => {
        called = true
      },
    }),
  ).toThrow(/Incompatible/)
  expect(called).toBe(false)
})

test('the loader rejects invalid exports and missing cleanup', () => {
  for (const value of [
    null,
    undefined,
    {},
    { contractVersion: 1 },
    { contractVersion: 1, mount: 'mount' },
  ]) {
    expect(() => assertNanoModule(value)).toThrow()
  }
  for (const value of [null, undefined, {}, { unmount: true }]) {
    expect(() => assertNanoInstance(value)).toThrow()
  }
  assertNanoInstance({ unmount: async () => {} })
})

test('assertions preserve functions and their this binding', () => {
  const instance = {
    count: 0,
    unmount() {
      this.count += 1
    },
  }
  const originalUnmount = instance.unmount
  assertNanoInstance(instance)
  expect(instance.unmount).toBe(originalUnmount)
  instance.unmount()
  expect(instance.count).toBe(1)
  const module = { contractVersion: 1, mount: () => instance }
  const originalMount = module.mount
  assertNanoModule(module)
  expect(module.mount).toBe(originalMount)
})

test('context validates users and navigate; the DOM schema works without a browser', () => {
  const context = {
    basePath: '/skillsprint/trainer',
    apiBaseUrl: '/api',
    user: null,
    navigate: () => {},
  }
  assertNanoContext(context)
  assertNanoContext({ ...context, user: { id: '1', displayName: 'Student' } })
  expect(() => assertNanoContext({ ...context, navigate: true })).toThrow()
  expect(() => assertNanoContext({ ...context, user: { id: 1 } })).toThrow()
  expect(nanoElementSchema.safeParse({}).success).toBe(false)
})

test('the registry accepts v1 and rejects incompatible versions and incomplete entries', () => {
  const entry = {
    version: '1.2.0',
    contractVersion: 1,
    entry: './trainer/index.js',
    styles: [],
  }
  assertNanoRegistry({ schemaVersion: 1, nanos: { trainer: entry } })
  for (const value of [
    { schemaVersion: 2, nanos: {} },
    { schemaVersion: 1, nanos: { trainer: { ...entry, contractVersion: 2 } } },
    { schemaVersion: 1, nanos: { trainer: { ...entry, version: 'latest' } } },
    { schemaVersion: 1, nanos: { trainer: { ...entry, entry: '' } } },
    { schemaVersion: 1, nanos: { trainer: { ...entry, styles: [123] } } },
  ])
    expect(() => assertNanoRegistry(value)).toThrow()
})
