/** @jest-environment jsdom */
import React from 'react'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import App from '../../../src/app/App'
import {
  ACCOUNT_STORAGE_KEY,
  createAccount,
  enterAccount,
} from '../../../src/features/auth/storage'

jest.mock('../../../src/shared/config/config', () => ({
  appConfig: {
    basePath: '/skillsprint',
    apiBaseUrl: '/api',
    modules: {},
    version: 'test',
    features: {
      'learning-plan': true,
      trainer: true,
      interview: false,
      progress: true,
    },
  },
}))

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = jest.fn(() => ({
    matches: true,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia
  window.scrollTo = jest.fn()
})
afterEach(cleanup)

const open = (path: string, signedIn = true) => {
  if (signedIn)
    localStorage.setItem(
      ACCOUNT_STORAGE_KEY,
      JSON.stringify(enterAccount(createAccount(), { displayName: 'Мария' })),
    )
  window.history.replaceState({}, '', path)
  return render(<App />)
}

test('protected navigation returns to the requested account after quick login without storing a password', async () => {
  open('/skillsprint/account?tab=profile#details', false)
  const loader = screen.getByRole('status')
  expect(loader.textContent).toBe('Загрузка SkillSprint…')
  expect(getComputedStyle(loader).minHeight).toBe('100dvh')
  expect(loader.querySelector('[aria-hidden="true"]')).not.toBeNull()
  await screen.findByRole('heading', { name: 'С возвращением' })
  expect(screen.queryByRole('status')).toBeNull()
  expect(window.location.pathname).toBe('/skillsprint/login')
  fireEvent.change(screen.getByLabelText('Пароль'), {
    target: { value: 'not-stored' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Показать пароль' }))
  expect(screen.getByLabelText('Пароль').getAttribute('type')).toBe('text')
  fireEvent.click(screen.getByRole('button', { name: 'Скрыть пароль' }))
  fireEvent.click(screen.getByRole('button', { name: /Войти/ }))
  await screen.findByRole('heading', { name: 'Мой аккаунт', level: 1 })
  expect(window.location.search).toBe('?tab=profile')
  expect(window.location.hash).toBe('#details')
  expect(localStorage.getItem(ACCOUNT_STORAGE_KEY)).not.toContain('not-stored')
})

test('registration accepts a name and opens the overview with owned styles', async () => {
  const headStyles = document.head.querySelectorAll('style').length
  const view = open('/skillsprint/register', false)
  await screen.findByRole('heading', { name: 'Давай знакомиться' })
  fireEvent.change(screen.getByLabelText('Как к тебе обращаться'), {
    target: { value: 'Анна' },
  })
  fireEvent.change(screen.getByLabelText('Электронная почта'), {
    target: { value: 'anna@example.com' },
  })
  fireEvent.click(screen.getByRole('button', { name: /Создать аккаунт/ }))
  await screen.findByRole('heading', { name: /Уверенность/ })
  expect(
    screen.getByRole('link', { name: 'Открыть аккаунт' }).textContent,
  ).toContain('Анна')
  expect(
    view.container.querySelector('[data-skillsprint-styles] style'),
  ).not.toBeNull()
  view.unmount()
  expect(document.head.querySelectorAll('style')).toHaveLength(headStyles)
})

test('mobile menu closes with Escape, when tapping outside, and after selecting a link', async () => {
  open('/skillsprint')
  const heading = await screen.findByRole('heading', { name: /Уверенность/ })
  const menuButton = screen.getByLabelText('Открыть меню')
  const menu = document.getElementById(
    menuButton.getAttribute('aria-controls')!,
  )!
  const overviewLink = within(menu).getByRole('link', { name: 'Обзор' })
  const accountLink = within(menu).getByRole('link', {
    name: 'Открыть аккаунт',
  })

  expect(menuButton.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(menuButton)
  expect(menuButton.getAttribute('aria-expanded')).toBe('true')
  fireEvent.keyDown(overviewLink, { key: 'Escape' })
  expect(menuButton.getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(menuButton)
  fireEvent.pointerDown(heading)
  expect(menuButton.getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(menuButton)
  fireEvent.click(overviewLink)
  expect(menuButton.getAttribute('aria-expanded')).toBe('false')

  fireEvent.click(menuButton)
  fireEvent.click(accountLink)
  await screen.findByRole('heading', { name: 'Мой аккаунт', level: 1 })
  expect(menuButton.getAttribute('aria-expanded')).toBe('false')
  expect(accountLink.getAttribute('aria-current')).toBe('page')
})

test('account validates edits, cancels a draft, persists valid changes and signs out', async () => {
  open('/skillsprint/account')
  await screen.findByRole('heading', { name: 'Мой аккаунт', level: 1 })
  const name = screen.getByLabelText('Имя')
  fireEvent.change(name, { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }))
  expect(screen.getByText('Укажи, как к тебе обращаться.')).not.toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Отменить' }))
  expect((name as HTMLInputElement).value).toBe('Мария')
  fireEvent.change(name, { target: { value: 'Новое имя' } })
  fireEvent.change(screen.getByLabelText('Направление'), {
    target: { value: 'Frontend' },
  })
  fireEvent.change(screen.getByLabelText('Уровень'), {
    target: { value: 'middle' },
  })
  fireEvent.change(screen.getByLabelText(/Моя цель/), {
    target: { value: 'Новая работа' },
  })
  fireEvent.click(screen.getByRole('radio', { name: 'Зелёный' }))
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }))
  expect(screen.getByText('Изменения сохранены.')).not.toBeNull()
  expect(JSON.parse(localStorage.getItem(ACCOUNT_STORAGE_KEY)!)).toMatchObject({
    profile: {
      displayName: 'Новое имя',
      role: 'Frontend',
      level: 'middle',
      goal: 'Новая работа',
      avatar: 'teal',
    },
  })
  fireEvent.click(screen.getByRole('button', { name: /Выйти/ }))
  await screen.findByRole('heading', { name: 'С возвращением' })
  expect(JSON.parse(localStorage.getItem(ACCOUNT_STORAGE_KEY)!)).toMatchObject({
    signedIn: false,
  })
})

test('pricing links back to the account from the top of the page', async () => {
  open('/skillsprint/account')
  fireEvent.click(
    await screen.findByRole('link', { name: 'Управлять тарифом' }),
  )
  const back = await screen.findByRole('link', { name: 'Назад в аккаунт' })
  expect(window.location.pathname).toBe('/skillsprint/pro')
  fireEvent.click(back)
  await screen.findByRole('heading', { name: 'Мой аккаунт', level: 1 })
  expect(window.location.pathname).toBe('/skillsprint/account')
})

test('pricing returns to the originating plan view and lets paid users reopen it there', async () => {
  const planPath = '/skillsprint/plan/week?view=tasks#today'
  open(planPath)
  fireEvent.click(await screen.findByRole('link', { name: 'Тарифы' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Выбрать Pro' }))
  const back = screen.getByRole('link', { name: 'Назад к плану' })
  expect(back.getAttribute('href')).toBe(planPath)
  fireEvent.click(back)
  await screen.findByRole('heading', { name: 'План подготовки' })
  expect(location.pathname + location.search + location.hash).toBe(planPath)
  fireEvent.click(screen.getByRole('link', { name: 'Управлять тарифом' }))
  await screen.findByRole('button', { name: 'Выбрать Бесплатный' })
})

test('pricing opened directly returns to the overview', async () => {
  open('/skillsprint/pro')
  fireEvent.click(await screen.findByRole('link', { name: 'Назад к обзору' }))
  await screen.findByRole('heading', { name: /Уверенность/ })
  expect(location.pathname).toBe('/skillsprint')
})

test('pricing saves a plan and allows returning to free', async () => {
  open('/skillsprint')
  const accountLink = await screen.findByRole('link', {
    name: 'Открыть аккаунт',
  })
  expect(within(accountLink).getByText('Бесплатный')).not.toBeNull()
  expect(accountLink.hasAttribute('aria-current')).toBe(false)
  expect(screen.getByRole('link', { name: 'Тарифы' })).not.toBeNull()
  fireEvent.click(await screen.findByRole('link', { name: /Выбрать тариф/ }))
  const pro = await screen.findByRole('button', { name: /Выбрать Pro/ })
  fireEvent.click(pro)
  expect(screen.getByRole('status').textContent).toContain(
    'выбран в деморежиме',
  )
  expect(JSON.parse(localStorage.getItem(ACCOUNT_STORAGE_KEY)!)).toMatchObject({
    plan: 'pro',
  })
  fireEvent.click(screen.getByRole('link', { name: 'Назад к обзору' }))
  await screen.findByRole('heading', { name: /Уверенность/ })
  expect(within(accountLink).getByText('Pro')).not.toBeNull()
  expect(screen.queryByRole('link', { name: /Выбрать тариф/ })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Тарифы' })).toBeNull()
  fireEvent.click(accountLink)
  await screen.findByRole('heading', { name: 'Мой аккаунт', level: 1 })
  expect(accountLink.getAttribute('aria-current')).toBe('page')
  fireEvent.click(screen.getByRole('link', { name: 'Управлять тарифом' }))
  await screen.findByRole('button', { name: /Выбрать Бесплатный/ })
  fireEvent.click(screen.getByRole('button', { name: /Выбрать Бесплатный/ }))
  expect(JSON.parse(localStorage.getItem(ACCOUNT_STORAGE_KEY)!)).toMatchObject({
    plan: 'free',
  })
  expect(within(accountLink).getByText('Бесплатный')).not.toBeNull()
})

test('unavailable storage keeps edits in the tab and reports the limitation', async () => {
  open('/skillsprint/pro')
  await screen.findByRole('button', { name: /Выбрать Ultimate/ })
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  fireEvent.click(screen.getByRole('button', { name: /Выбрать Ultimate/ }))
  expect(screen.getByText(/выбран только для этой вкладки/)).not.toBeNull()
  expect(
    screen.getByText(/Вход действует только в текущей вкладке/),
  ).not.toBeNull()
  fireEvent.click(screen.getByRole('link', { name: 'Открыть аккаунт' }))
  await screen.findByRole('heading', { name: 'Мой аккаунт', level: 1 })
  fireEvent.change(screen.getByLabelText('Имя'), {
    target: { value: 'Черновик' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }))
  expect(
    screen.getByText('Изменения применены только в текущей вкладке.'),
  ).not.toBeNull()
})

test('storage events synchronize another tab and ignore unrelated keys', async () => {
  open('/skillsprint/account')
  await screen.findByRole('heading', { name: 'Мой аккаунт', level: 1 })
  const next = enterAccount(createAccount(), { displayName: 'Другая вкладка' })
  act(() =>
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'unrelated',
        newValue: JSON.stringify(next),
        storageArea: localStorage,
      }),
    ),
  )
  expect((screen.getByLabelText('Имя') as HTMLInputElement).value).toBe('Мария')
  act(() =>
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: ACCOUNT_STORAGE_KEY,
        newValue: JSON.stringify(next),
        storageArea: sessionStorage,
      }),
    ),
  )
  expect((screen.getByLabelText('Имя') as HTMLInputElement).value).toBe('Мария')
  act(() =>
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: ACCOUNT_STORAGE_KEY,
        newValue: JSON.stringify(next),
        storageArea: localStorage,
      }),
    ),
  )
  await waitFor(() =>
    expect((screen.getByLabelText('Имя') as HTMLInputElement).value).toBe(
      'Другая вкладка',
    ),
  )
  act(() =>
    window.dispatchEvent(
      new StorageEvent('storage', { key: null, storageArea: localStorage }),
    ),
  )
  await screen.findByRole('heading', { name: 'С возвращением' })
})

test.each([
  ['/skillsprint/interview', 'AI-собеседование отключено конфигурацией.'],
  ['/skillsprint/missing', 'Страница не найдена'],
])('renders the disabled or missing route %s', async (path, text) => {
  open(path)
  await screen.findByText(text)
})
