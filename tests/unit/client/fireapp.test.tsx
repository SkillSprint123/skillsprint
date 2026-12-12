/** @jest-environment jsdom */
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react'

import App, { mount, unmount } from '../../../src'
import {
  ACCOUNT_STORAGE_KEY,
  createAccount,
  enterAccount,
} from '../../../src/features/auth/storage'
import type { NanoContext, NanoInstance } from '../../../packages/contracts/src'
import type { SystemLoader } from '../../../src/fireapp/types'
import { appConfig } from '../../../src/shared/config/config'

const loader = {
  import: jest.fn<SystemLoader['import']>(),
  delete: jest.fn<SystemLoader['delete']>(),
}

jest.mock('../../../src/shared/config/config', () => ({
  appConfig: {
    basePath: '/skillsprint',
    apiBaseUrl: '/api',
    modules: {
      interview: 'https://interview.example.test/v1/index.js',
      trainer: '/assets/trainer/v1/index.js',
    },
    version: 'test',
    features: {
      'learning-plan': true,
      trainer: true,
      interview: true,
      progress: true,
    },
  },
}))

beforeEach(() => {
  Object.defineProperty(globalThis, 'System', {
    configurable: true,
    value: loader,
  })
  loader.import.mockReset()
  loader.delete.mockReset()
  window.matchMedia = jest.fn(() => ({
    matches: true,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia
  window.scrollTo = jest.fn()
  localStorage.setItem(
    ACCOUNT_STORAGE_KEY,
    JSON.stringify(enterAccount(createAccount(), { displayName: 'Мария' })),
  )
})

afterEach(() => {
  act(() => unmount())
  cleanup()
  document.body.replaceChildren()
  Reflect.deleteProperty(globalThis, 'System')
})

const open = (section: string) => {
  window.history.replaceState({}, '', `/skillsprint${section}`)
  const root = document.createElement('div')
  document.body.append(root)
  act(() => mount(App, root))
  return root
}

test.each([
  ['learning-plan', '/plan/today'],
  ['trainer', '/trainer/practice'],
  ['interview', '/interview'],
  ['progress', '/progress'],
] as const)(
  'does not import a configured module when %s is off',
  async (id, path) => {
    const features = jest.replaceProperty(appConfig, 'features', {
      ...appConfig.features,
      [id]: false,
    })
    const modules = jest.replaceProperty(appConfig, 'modules', {
      ...appConfig.modules,
      [id]: '/modules/index.js',
    })
    try {
      open(path)
      await screen.findByText('Этот раздел пока не подключён.')
      expect(loader.import).not.toHaveBeenCalled()
    } finally {
      modules.restore()
      features.restore()
    }
  },
)

test('a module can open pricing and return to the same module view', async () => {
  loader.import.mockResolvedValue({
    contractVersion: 1,
    mount(container: HTMLElement, context: NanoContext) {
      const link = container.ownerDocument.createElement('button')
      link.textContent = 'Открыть тарифы из модуля'
      link.onclick = () => context.navigate('/skillsprint/pro')
      container.append(link)
      return { unmount() {} }
    },
  })
  open('/trainer/practice?topic=react#question')
  fireEvent.click(
    await screen.findByRole('button', { name: 'Открыть тарифы из модуля' }),
  )
  fireEvent.click(await screen.findByRole('link', { name: /^Назад$/ }))
  await screen.findByRole('button', { name: 'Открыть тарифы из модуля' })
  expect(location.pathname + location.search + location.hash).toBe(
    '/skillsprint/trainer/practice?topic=react#question',
  )
})

test('loads only the active section through SystemJS and cleans it up on navigation and root unmount', async () => {
  const unload = jest.fn(() => {})
  const mountModule = jest.fn(
    (container: HTMLElement, _context: NanoContext) => {
      container.textContent = 'Модуль подключён'
      return { unmount: unload }
    },
  )
  loader.import.mockResolvedValue({ contractVersion: 1, mount: mountModule })
  const root = open('')
  await screen.findByRole('link', { name: 'AI-интервью' })
  expect(loader.import).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('link', { name: 'AI-интервью' }))
  const content = await screen.findByText('Модуль подключён')
  await waitFor(() =>
    expect(screen.queryByText('Загружаем раздел…')).toBeNull(),
  )
  expect(
    content.parentElement?.parentElement?.closest('section'),
  ).not.toBeNull()
  expect(root.contains(content)).toBe(true)
  expect(loader.import).toHaveBeenCalledWith(
    'https://interview.example.test/v1/index.js',
  )
  expect<unknown>(mountModule).toHaveBeenCalledWith(
    content,
    expect.objectContaining({
      basePath: '/skillsprint/interview',
      apiBaseUrl: '/api',
      user: expect.objectContaining({ displayName: 'Мария' }),
    }),
  )
  expect(screen.queryByRole('heading', { name: 'AI-собеседование' })).toBeNull()

  fireEvent.click(screen.getByRole('link', { name: 'Тренажёр' }))
  await waitFor(() =>
    expect(loader.import).toHaveBeenLastCalledWith(
      `${location.origin}/assets/trainer/v1/index.js`,
    ),
  )
  await waitFor(() => expect(mountModule).toHaveBeenCalledTimes(2))
  expect(unload).toHaveBeenCalledTimes(1)
  expect(content.isConnected).toBe(false)
  act(() => unmount())
  expect(unload).toHaveBeenCalledTimes(2)
})

test('Suspense shows loading and retry clears a failed SystemJS import', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {})
  let rejectImport: (reason: Error) => void = () => {}
  loader.import
    .mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectImport = reject
        }),
    )
    .mockResolvedValueOnce({
      contractVersion: 1,
      mount: (element: HTMLElement) => {
        element.textContent = 'Повторная загрузка'
        return { unmount: () => {} }
      },
    })
  open('/interview')
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toBe('Загружаем раздел…'),
  )
  await act(async () => rejectImport(new Error('offline')))
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Не удалось открыть раздел',
  )
  expect(loader.delete).toHaveBeenCalledWith(
    'https://interview.example.test/v1/index.js',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Попробовать ещё раз' }))
  expect(await screen.findByText('Повторная загрузка')).toBeTruthy()
})

test('late asynchronous mount cleans up after the user leaves', async () => {
  let finish: (instance: NanoInstance) => void = () => {}
  const mountModule = jest.fn(
    (_container: HTMLElement) =>
      new Promise<NanoInstance>((resolve) => {
        finish = resolve
      }),
  )
  const unload = jest.fn(() => {})
  loader.import.mockResolvedValue({ contractVersion: 1, mount: mountModule })
  open('/interview')
  await waitFor(() => expect(mountModule).toHaveBeenCalled())
  expect(screen.getByRole('status').textContent).toBe('Загружаем раздел…')
  const container = mountModule.mock.calls[0][0]
  fireEvent.click(screen.getByRole('link', { name: 'Прогресс' }))
  await screen.findByText('Этот раздел пока не подключён.')
  expect(container.isConnected).toBe(false)
  await act(async () => finish({ unmount: unload }))
  expect(unload).toHaveBeenCalledTimes(1)
})

test('asynchronous mount errors stay inside the section', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {})
  loader.import.mockResolvedValue({
    contractVersion: 1,
    mount: async () => {
      throw new Error('mount failed')
    },
  })
  open('/interview')
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Не удалось открыть раздел',
  )
  expect(screen.getByRole('link', { name: 'Тренажёр' })).toBeTruthy()
})
