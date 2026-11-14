/** @jest-environment jsdom */
import { beforeEach, expect, jest, test } from '@jest/globals'
import {
  loadRegistry,
  loadStyle,
} from '../../../packages/nano-runtime/src/resources'

const fetchMock = jest.fn<typeof fetch>()
beforeEach(() => {
  globalThis.fetch = fetchMock
  fetchMock.mockReset()
  document.body.replaceChildren()
})

test('registry fetch forwards cancellation and respects the final redirected URL', async () => {
  const registry = { schemaVersion: 1, nanos: {} }
  const signal = new AbortController().signal
  fetchMock.mockResolvedValue({
    ok: true,
    url: 'https://cdn.test/nanos.json',
    json: async () => registry,
  } as Response)
  expect(await loadRegistry('https://host.test/nanos.json', signal)).toEqual({
    registry,
    url: 'https://cdn.test/nanos.json',
  })
  expect(fetchMock).toHaveBeenCalledWith('https://host.test/nanos.json', {
    signal,
    cache: 'no-cache',
  })
  fetchMock.mockResolvedValue({
    ok: true,
    url: '',
    json: async () => registry,
  } as Response)
  expect((await loadRegistry('https://host.test/nanos.json', signal)).url).toBe(
    'https://host.test/nanos.json',
  )
})

test('registry rejects HTTP failures and incompatible JSON', async () => {
  const signal = new AbortController().signal
  fetchMock.mockResolvedValue({ ok: false, status: 503 } as Response)
  await expect(
    loadRegistry('https://host.test/nanos.json', signal),
  ).rejects.toThrow('503')
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ schemaVersion: 2, nanos: {} }),
  } as Response)
  await expect(
    loadRegistry('https://host.test/nanos.json', signal),
  ).rejects.toThrow()
})

test.each(['load', 'error', 'abort'] as const)(
  'stylesheet %s releases listeners and keeps resources inside the module container',
  async (outcome) => {
    const container = document.createElement('div')
    document.body.append(container)
    const controller = new AbortController()
    const remove = jest.spyOn(controller.signal, 'removeEventListener')
    const pending = loadStyle(
      'https://host.test/style.css',
      container,
      controller.signal,
    )
    const link = container.querySelector('link')!
    expect(link.href).toBe('https://host.test/style.css')
    expect(document.head.querySelector('link')).toBeNull()
    if (outcome === 'abort') controller.abort()
    else link.dispatchEvent(new Event(outcome))
    if (outcome === 'load') {
      await pending
      expect(link.isConnected).toBe(true)
    } else {
      await expect(pending).rejects.toThrow()
      expect(link.isConnected).toBe(false)
    }
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function))
    expect(link.onload).toBeNull()
    expect(link.onerror).toBeNull()
  },
)

test('an already cancelled stylesheet request adds no DOM resource', async () => {
  const container = document.createElement('div')
  const controller = new AbortController()
  controller.abort()
  await expect(
    loadStyle('https://host.test/style.css', container, controller.signal),
  ).rejects.toThrow('cancelled')
  expect(container.childElementCount).toBe(0)
})
