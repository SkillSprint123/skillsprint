import { expect, test } from '@jest/globals'
import {
  ACCOUNT_STORAGE_KEY,
  createAccount,
  editAccount,
  enterAccount,
  initials,
  parseStoredAccount,
  readAccount,
  returnAfterLogin,
  saveAccount,
} from '../../../src/features/auth/storage'
import {
  accountStateSchema,
  profileFieldsSchema,
} from '../../../src/features/auth/schemas'
import type { AccountStorage } from '../../../src/features/auth/types'

test('quick login always accepts empty or arbitrary login details without changing the account identity', () => {
  const initial = createAccount()
  for (const details of [
    {},
    { email: '', displayName: '' },
    { email: 'any-login', displayName: ' '.repeat(100) },
  ]) {
    const account = enterAccount(initial, details)
    expect(account.signedIn).toBe(true)
    expect(account.mode).toBe('demo')
    expect(account.profile.id).toBe(initial.profile.id)
    expect(account.profile.displayName).toBe('Участник')
  }
  const account = enterAccount(initial, {
    displayName: '  Мария Иванова  ',
    email: 'maria@example.com',
  })
  expect(account.profile.displayName).toBe('Мария Иванова')
  expect(account.profile.email).toBe('maria@example.com')
})

test('local account persists login, profile edits, and logout while never persisting passwords', () => {
  const values = new Map<string, string>()
  const storage: AccountStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
  }
  expect(readAccount(storage)).toBe(null)
  const details = { email: 'demo@example.com', password: 'must-not-be-stored' }
  const loggedIn = enterAccount(createAccount(), details)
  expect(saveAccount(storage, loggedIn)).toBe(true)
  expect(readAccount(storage)).toStrictEqual(loggedIn)
  expect(values.get(ACCOUNT_STORAGE_KEY)?.includes('must-not-be-stored')).toBe(
    false,
  )
  const updated = editAccount(loggedIn, {
    ...loggedIn.profile,
    displayName: 'Алексей',
    role: 'Frontend',
    level: 'middle',
    goal: 'Найти новую работу',
    avatar: 'teal',
  })
  expect(updated.profile.id).toBe(loggedIn.profile.id)
  expect(updated.profile.createdAt).toBe(loggedIn.profile.createdAt)
  expect(saveAccount(storage, { ...updated, signedIn: false })).toBe(true)
  const restored = readAccount(storage)
  expect(restored?.signedIn).toBe(false)
  expect(restored?.profile.displayName).toBe('Алексей')
  expect(enterAccount(restored!, {}).profile.id).toBe(loggedIn.profile.id)
  expect(enterAccount(restored!, {}).profile.goal).toBe('Найти новую работу')
})

test('corrupted storage and unavailable browser storage do not crash account loading', () => {
  for (const value of [
    null,
    '',
    '{',
    '{}',
    JSON.stringify({ signedIn: true }),
    JSON.stringify({ ...createAccount(), schemaVersion: 2 }),
  ])
    expect(parseStoredAccount(value)).toBe(null)
  const broken: AccountStorage = {
    getItem: () => {
      throw new Error('blocked')
    },
    setItem: () => {
      throw new Error('quota')
    },
  }
  expect(readAccount(broken)).toBe(null)
  expect(saveAccount(broken, createAccount())).toBe(false)
  expect(
    accountStateSchema.safeParse({
      ...createAccount(),
      profile: { id: 'fake' },
    }).success,
  ).toBe(false)
})

test('profile validation protects stored fields and avatar initials support Cyrillic', () => {
  const account = createAccount()
  for (const patch of [
    { displayName: ' ' },
    { email: 'invalid' },
    { level: 'unknown' },
    { avatar: 'unknown' },
    { goal: 'a'.repeat(301) },
  ])
    expect(
      profileFieldsSchema.safeParse({ ...account.profile, ...patch }).success,
    ).toBe(false)
  expect(initials('  Мария   Иванова ')).toBe('МИ')
  expect(initials('Алексей')).toBe('А')
  expect(initials('')).toBe('У')
})

test('login returns to local nested routes and rejects external destinations and auth loops', () => {
  expect(
    returnAfterLogin(
      { from: '/skillsprint/interview/session?tab=answer#question' },
      '/skillsprint',
    ),
  ).toBe('/skillsprint/interview/session?tab=answer#question')
  expect(
    returnAfterLogin(
      { from: '/stand/skillsprint/account' },
      '/stand/skillsprint',
    ),
  ).toBe('/stand/skillsprint/account')
  expect(returnAfterLogin({ from: '/account' }, '/')).toBe('/account')
  for (const from of [
    'https://evil.test',
    '//evil.test',
    '/other',
    '/skillsprint/login',
    '/skillsprint/register?next=/skillsprint',
    '/skillsprint/../other',
    '/skillsprint/%2e%2e/other',
    '/skillsprint/\\evil',
    '/skillsprint/account\n',
  ])
    expect(returnAfterLogin({ from }, '/skillsprint')).toBe('/skillsprint')
  expect(returnAfterLogin(undefined, '/skillsprint')).toBe('/skillsprint')
})
