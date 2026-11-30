/** @jest-environment jsdom */
import React from 'react'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import axios, { type AxiosAdapter } from 'axios'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import App from '../../../src/app/App'
import { appConfig } from '../../../src/shared/config/config'

jest.mock('axios', () => {
  const axiosModule = jest.requireActual<typeof import('axios')>('axios')
  axiosModule.default.defaults.adapter = (config) => mockRequest(config)
  return axiosModule
})

jest.mock('../../../src/shared/config/config', () => ({
  appConfig: {
    basePath: '/skillsprint',
    apiBaseUrl: 'https://api.example.test/api/browser',
    serverAuth: true,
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
const mockRequest = jest.fn<AxiosAdapter>()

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
  mockRequest.mockReset()
})

function openAccount(goalStatus: number, signedIn = true) {
  mockRequest.mockImplementation(async (config) => {
    const url = axios.getUri(config)
    const response = (status: number, body?: unknown) => ({
      status,
      statusText: '',
      data: body === undefined ? '' : JSON.stringify(body),
      headers: {},
      config,
    })
    switch (url) {
      case appConfig.apiBaseUrl + '/me':
        return signedIn ? response(200, user) : response(401)
      case appConfig.apiBaseUrl + '/auth/login':
        if (config.method === 'post') return response(200, user)
        break
      case appConfig.apiBaseUrl + '/overview':
        return response(200, overview)
      case appConfig.apiBaseUrl + '/goal':
        return response(goalStatus, goalStatus === 200 ? goal : undefined)
      case appConfig.apiBaseUrl + '/auth/session':
        if (config.method === 'delete') return response(204)
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  render(<App />)
}

test('the Go account shows the profile, career goal and tariff catalog and can sign out', async () => {
  openAccount(200)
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
  const logout = mockRequest.mock.calls.find(
    ([config]) =>
      axios.getUri(config) === appConfig.apiBaseUrl + '/auth/session',
  )?.[0]
  expect(logout?.method).toBe('delete')
  expect(logout?.headers.get('X-SkillSprint-Request')).toBe('1')
})

test('the Go login uses the configured backend origin and accepts session cookies', async () => {
  openAccount(200, false)
  const password = 'example-password'
  await screen.findByRole('heading', { name: 'С возвращением' })
  fireEvent.change(screen.getByLabelText('Электронная почта'), {
    target: { value: user.email },
  })
  fireEvent.change(screen.getByLabelText('Пароль'), {
    target: { value: password },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }))

  await screen.findByRole('region', { name: 'Личные данные' })
  const login = mockRequest.mock.calls.find(
    ([config]) => axios.getUri(config) === appConfig.apiBaseUrl + '/auth/login',
  )?.[0]
  expect(login?.withCredentials).toBe(true)
  expect(login?.headers.get('Content-Type')).toBe('application/json')
  expect(login?.headers.get('X-SkillSprint-Request')).toBe('1')
  expect(login?.data).toBe(JSON.stringify({ email: user.email, password }))
})

test.each([
  [404, 'Цель подготовки пока не задана.'],
  [503, 'Не удалось загрузить цель подготовки.'],
])(
  'the Go account keeps the profile and career section visible when the goal returns %s',
  async (status, message) => {
    openAccount(status)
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
