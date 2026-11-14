import { expect, test } from '@jest/globals'
import {
  changeAccountPlan,
  createAccount,
  editAccount,
  enterAccount,
  parseStoredAccount,
} from '../../../src/features/auth/storage'
import { plans, getPlan } from '../../../src/features/plans/catalog'
import { planIdSchema, plansSchema } from '../../../src/features/plans/schemas'

test('existing local accounts receive the free plan without losing profile or login', () => {
  const account = enterAccount(createAccount(), { displayName: 'Мария' })
  const legacy = { ...account, plan: undefined }
  const restored = parseStoredAccount(JSON.stringify(legacy))
  expect(restored?.plan).toBe('free')
  expect(restored?.signedIn).toBe(true)
  expect(restored?.profile).toStrictEqual(account.profile)
})

test('demo plan changes preserve profile, persist, and survive profile editing and logout', () => {
  const initial = enterAccount(createAccount(), {})
  for (const plan of planIdSchema.options) {
    const selected = changeAccountPlan(initial, plan)
    expect(selected.plan).toBe(plan)
    expect(selected.signedIn).toBe(true)
    expect(selected.profile).toStrictEqual(initial.profile)
    const updated = editAccount(selected, {
      ...initial.profile,
      displayName: 'Новое имя',
    })
    const restored = parseStoredAccount(
      JSON.stringify({ ...updated, signedIn: false }),
    )
    expect(restored?.plan).toBe(plan)
    expect(enterAccount(restored!, {}).plan).toBe(plan)
  }
})

test('the catalog contains three unique valid plans with a free option and rejects invalid offers', () => {
  expect(getPlan('free').price).toBe(0)
  expect(getPlan('ultimate').price > getPlan('pro').price).toBeTruthy()
  expect(getPlan('pro').price > 0).toBeTruthy()
  expect(plansSchema.safeParse(plans).success).toBe(true)
  expect(plansSchema.safeParse([plans[0], plans[0], plans[2]]).success).toBe(
    false,
  )
  expect(
    plansSchema.safeParse([plans[0], { ...plans[1], price: -1 }, plans[2]])
      .success,
  ).toBe(false)
  expect(planIdSchema.safeParse('unknown').success).toBe(false)
})
