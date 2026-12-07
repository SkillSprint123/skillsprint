/** @jest-environment jsdom */
import { afterEach, expect, jest, test } from '@jest/globals'

import { trackStudy } from '../../../src/features/study/trackStudy'
import { requestApi } from '../../../src/shared/api/client'

jest.mock('../../../src/shared/config/config', () => ({
  appConfig: { apiBaseUrl: '/api/go' },
}))
jest.mock('../../../src/shared/api/client', () => ({
  ...jest.requireActual<typeof import('../../../src/shared/api/client')>(
    '../../../src/shared/api/client',
  ),
  requestApi: jest.fn(),
}))

const request = jest.mocked(requestApi)

afterEach(() => {
  request.mockReset()
  jest.restoreAllMocks()
  jest.useRealTimers()
})

test('reports only time in the foreground and completes on navigation', async () => {
  jest.useFakeTimers()
  jest.spyOn(document, 'hasFocus').mockReturnValue(true)
  const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  request
    .mockResolvedValueOnce({ id: 7, last_sequence: 0 })
    .mockResolvedValueOnce({ id: 7, last_sequence: 1 })
    .mockResolvedValueOnce({ id: 7, last_sequence: 2 })
  const stop = trackStudy('practice')
  try {
    await jest.advanceTimersByTimeAsync(10_000)
    hidden.mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    await jest.advanceTimersByTimeAsync(20_000)
    expect(request).toHaveBeenNthCalledWith(
      1,
      '/study-sessions',
      expect.anything(),
      expect.objectContaining({ method: 'POST', data: { kind: 'practice' } }),
    )
    expect(request).toHaveBeenNthCalledWith(
      2,
      '/study-sessions/7',
      expect.anything(),
      expect.objectContaining({
        method: 'PATCH',
        data: { sequence: 1, active_seconds: 10, completed: false },
      }),
    )
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    await jest.advanceTimersByTimeAsync(4_000)
    window.dispatchEvent(new Event('blur'))
    await jest.advanceTimersByTimeAsync(1_000)
  } finally {
    stop()
  }
  await jest.advanceTimersByTimeAsync(30_000)
  expect(request).toHaveBeenLastCalledWith(
    '/study-sessions/7',
    expect.anything(),
    expect.objectContaining({
      fetchOptions: { keepalive: true },
      data: { sequence: 2, active_seconds: 4, completed: true },
    }),
  )
  expect(request).toHaveBeenCalledTimes(3)
})

test('retries an unconfirmed report with the same sequence before completing', async () => {
  jest.useFakeTimers()
  jest.spyOn(document, 'hasFocus').mockReturnValue(true)
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  request
    .mockResolvedValueOnce({ id: 8, last_sequence: 0 })
    .mockRejectedValueOnce(new Error('Connection interrupted'))
    .mockResolvedValueOnce({ id: 8, last_sequence: 1 })
    .mockResolvedValueOnce({ id: 8, last_sequence: 2 })
  const stop = trackStudy('interview')
  try {
    await jest.advanceTimersByTimeAsync(30_000)
  } finally {
    stop()
  }
  await jest.advanceTimersByTimeAsync(0)
  expect(request).toHaveBeenCalledTimes(4)
  expect(request.mock.calls[2]).toEqual(request.mock.calls[1])
  expect(request.mock.calls[3]?.[2]?.data).toEqual({
    sequence: 2,
    active_seconds: 0,
    completed: true,
  })
})
