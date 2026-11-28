/** @jest-environment jsdom */
import React from 'react'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import App from '../../../src/app/App'

jest.mock('../../../src/shared/config/config', () => ({
  appConfig: {
    basePath: '/skillsprint',
    apiBaseUrl: '/api/go',
    modules: { interview: '/modules/interview/index.js' },
    version: 'test',
    features: { aiInterview: true },
  },
}))

const user = {
  id: 17,
  name: 'Анна Орлова',
  email: 'anna@example.com',
  timezone: 'Europe/Moscow',
  headline: 'Инженер',
}
const overview = {
  user: { id: user.id },
  plan: { goal: null, today: [], completed_tasks: 0, total_tasks: 0 },
  progress: {
    summary: { streak_days: 0, total_attempts: 0, accuracy_percent: 0 },
  },
}
const goal = {
  role: 'backend',
  current_level: 'junior',
  target_level: 'middle',
  interview_date: '2026-12-31',
  daily_minutes: 45,
}
const originalFetch = globalThis.fetch
const response = (status: number, body?: unknown) =>
  ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  }) as Response

beforeEach(() => {
  window.history.replaceState({}, '', '/skillsprint/account')
  window.matchMedia = jest.fn(() => ({
    matches: true,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia
  window.scrollTo = jest.fn()
})

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
})

function openAccount(goalResponse: Response) {
  const fetchApi = jest.fn<typeof fetch>(async (url, options) => {
    switch (url) {
      case '/api/go/me':
        return response(200, user)
      case '/api/go/overview':
        return response(200, overview)
      case '/api/go/goal':
        return goalResponse
      case '/api/go/auth/session':
        if (options?.method === 'DELETE') return response(204)
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  globalThis.fetch = fetchApi
  render(<App />)
  return fetchApi
}

test('the Go account shows the profile, career goal and tariff catalog and can sign out', async () => {
  const fetchApi = openAccount(response(200, goal))
  const profile = await screen.findByRole('region', { name: 'Личные данные' })
  expect(within(profile).getByText(user.name)).not.toBeNull()
  expect(within(profile).getByText(user.email)).not.toBeNull()
  expect(within(profile).getByText(user.timezone)).not.toBeNull()

  const career = screen.getByRole('region', { name: 'Твой карьерный маршрут' })
  expect(await within(career).findByText('Backend')).not.toBeNull()
  expect(within(career).getByText('Junior → Middle')).not.toBeNull()
  expect(within(career).getByText('31.12.2026').getAttribute('datetime')).toBe(
    goal.interview_date,
  )
  expect(
    within(career)
      .getByRole('link', { name: 'Перейти к AI-интервью' })
      .getAttribute('href'),
  ).toBe('/skillsprint/interview')
  expect(
    screen
      .getByRole('link', { name: 'Посмотреть тарифы' })
      .getAttribute('href'),
  ).toBe('/skillsprint/pro')
  expect(screen.getByText(user.headline)).not.toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Выйти из аккаунта' }))
  await screen.findByRole('heading', { name: 'С возвращением' })
  expect(fetchApi).toHaveBeenCalledWith(
    '/api/go/auth/session',
    expect.objectContaining({ method: 'DELETE' }),
  )
})

test.each([
  [404, 'Цель подготовки пока не задана.'],
  [503, 'Не удалось загрузить цель подготовки.'],
])(
  'the Go account keeps the profile and career section visible when the goal returns %s',
  async (status, message) => {
    openAccount(response(status))
    const career = await screen.findByRole('region', {
      name: 'Твой карьерный маршрут',
    })
    expect(await within(career).findByText(message)).not.toBeNull()
    expect(screen.getByText(user.email)).not.toBeNull()
    expect(
      screen.getByRole('link', { name: 'Посмотреть тарифы' }),
    ).not.toBeNull()
  },
)
