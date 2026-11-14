/** @jest-environment jsdom */
import React from 'react'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { NanoPage } from '../../../src/pages/nano/NanoPage'
import { StyleScope } from '../../../src/shared/styles/StyleScope'
import { AuthProvider } from '../../../src/features/auth/AuthProvider'
import {
  ACCOUNT_STORAGE_KEY,
  createAccount,
  enterAccount,
} from '../../../src/features/auth/storage'
import { createNanoSession } from '../../../packages/nano-runtime/src'
import type { NanoSessionOptions } from '../../../packages/nano-runtime/src'

jest.mock('../../../src/shared/config/config', () => ({
  appConfig: {
    basePath: '/skillsprint',
    apiBaseUrl: '/api',
    registryUrl: '',
    version: 'test',
    features: { aiInterview: true },
  },
}))
jest.mock('../../../packages/nano-runtime/src', () => ({
  ...jest.requireActual<typeof import('../../../packages/nano-runtime/src')>(
    '../../../packages/nano-runtime/src',
  ),
  createNanoSession: jest.fn(),
}))

const createSession = jest.mocked(createNanoSession)
const dispose = jest.fn(async () => {})
const options: NanoSessionOptions[] = []
const Location = () => (
  <span data-testid="location">{useLocation().pathname}</span>
)
const view = (id = 'interview') =>
  render(
    <StyleScope>
      <AuthProvider>
        <MemoryRouter
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <NanoPage
            nanoId={id}
            basePath={`/skillsprint/${id}`}
            title="AI-интервью"
            description="Описание раздела"
          />
          <Location />
        </MemoryRouter>
      </AuthProvider>
    </StyleScope>,
  )

beforeEach(() => {
  options.length = 0
  dispose.mockClear()
  createSession.mockReset()
  localStorage.setItem(
    ACCOUNT_STORAGE_KEY,
    JSON.stringify(enterAccount(createAccount(), { displayName: 'Анна' })),
  )
  Object.defineProperty(globalThis, '__webpack_public_path__', {
    value: '/static/skillsprint/1/',
    configurable: true,
    writable: true,
  })
  createSession.mockImplementation((input) => {
    options.push(input)
    return { start: jest.fn(async () => {}), dispose }
  })
})
afterEach(cleanup)

test('AI container supplies profile, API and registry URLs and hides duplicate chrome after mount', () => {
  const { unmount } = view()
  expect(screen.getByRole('status').textContent).toBe('Загружаем раздел…')
  const session = options[0]
  expect(session.registryUrl).toBe(
    'http://localhost/static/skillsprint/1/nanos.json',
  )
  expect(session.context).toMatchObject({
    apiBaseUrl: '/api',
    basePath: '/skillsprint/interview',
    user: { displayName: 'Анна' },
  })
  act(() => session.onState({ status: 'mounted' }))
  expect(screen.queryByRole('heading')).toBeNull()
  expect(screen.queryByRole('status')).toBeNull()
  act(() => session.context.navigate('/skillsprint/interview/session'))
  expect(screen.getByTestId('location').textContent).toBe(
    '/skillsprint/interview/session',
  )
  unmount()
  expect(dispose).toHaveBeenCalledTimes(1)
})

test('loading failures show a retry action; retry and profile changes dispose previous instances', () => {
  const { unmount } = view()
  act(() =>
    options[0].onState({ status: 'error', message: 'Загрузка не удалась' }),
  )
  expect(screen.getByRole('alert').textContent).toContain('Загрузка не удалась')
  fireEvent.click(screen.getByRole('button', { name: 'Попробовать ещё раз' }))
  expect(createSession).toHaveBeenCalledTimes(2)
  expect(dispose).toHaveBeenCalledTimes(1)
  const next = enterAccount(createAccount(), { displayName: 'Другое имя' })
  act(() =>
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: ACCOUNT_STORAGE_KEY,
        storageArea: localStorage,
        newValue: JSON.stringify(next),
      }),
    ),
  )
  expect(options.at(-1)?.context.user?.displayName).toBe('Другое имя')
  expect(dispose).toHaveBeenCalledTimes(2)
  unmount()
  expect(dispose).toHaveBeenCalledTimes(3)
})

test('unavailable modules keep their explanation and other nanos retain their heading', () => {
  view('trainer')
  act(() =>
    options[0].onState({
      status: 'unavailable',
      message: 'Модуль ещё не подключён',
    }),
  )
  expect(screen.getByRole('status').textContent).toBe('Модуль ещё не подключён')
  expect(screen.queryByRole('button')).toBeNull()
  act(() => options[0].onState({ status: 'mounted' }))
  expect(screen.getByRole('heading').textContent).toBe('AI-интервью')
})

test('bad registry configuration produces a user message and technical details stay in the console', () => {
  const diagnostic = jest.spyOn(console, 'error').mockImplementation(() => {})
  Object.defineProperty(globalThis, '__webpack_public_path__', {
    value: 'file:///private/',
    configurable: true,
  })
  view()
  expect(screen.getByRole('alert').textContent).toContain(
    'Не удалось открыть раздел.',
  )
  expect(createSession).not.toHaveBeenCalled()
  expect(diagnostic).toHaveBeenCalledWith(
    expect.stringContaining('неверная конфигурация'),
    expect.any(Error),
  )
})

test('load and cleanup diagnostics are available without exposing them as UI text', () => {
  const diagnostic = jest.spyOn(console, 'error').mockImplementation(() => {})
  view()
  const error = new Error('private module URL')
  options[0].onLoadError?.(error)
  options[0].onCleanupError?.(error)
  expect(diagnostic).toHaveBeenCalledTimes(2)
  expect(screen.queryByText('private module URL')).toBeNull()
})
