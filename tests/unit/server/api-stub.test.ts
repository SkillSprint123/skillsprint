import { expect, jest, test } from '@jest/globals'
import { createApiStub } from '../../../server/api/stub/service'
import {
  answerStatsSchema,
  errorSchema,
  goalSchema,
  interviewSessionSchema,
  operationSchemas,
  overviewSchema,
  planSchema,
  practiceSessionSchema,
  progressSchema,
  questionSchema,
  studySessionSchema,
  userSchema,
} from '../../../server/api/stub/schemas'
import type {
  GoalInput,
  Question,
  StubRequest,
} from '../../../server/api/stub/types'
import openapi from '../../fixtures/openapi.json'

const goal: GoalInput = {
  role: 'frontend',
  current_level: 'junior',
  target_level: 'middle',
  interview_date: '2026-12-01',
  daily_minutes: 30,
}
const fixture = () => {
  const now = jest.fn(() => new Date('2026-11-07T10:00:00Z'))
  const stub = createApiStub(now)
  const call = (
    method: StubRequest['method'],
    path: string,
    body?: unknown,
    token = 'stub-user',
  ) => {
    const result = stub.request({
      method,
      path,
      body,
      authorization: `Bearer ${token}`,
    })
    if (result.status >= 300 && path !== '/health')
      expect(errorSchema.safeParse(result.body).success).toBe(true)
    return result
  }
  return { stub, call, now }
}

test('health is public; personal endpoints require known stub credentials and preserve server identity', () => {
  const { stub, call } = fixture()
  expect(stub.request({ method: 'GET', path: '/health' })).toStrictEqual({
    status: 200,
    body: { status: 'ok' },
  })
  expect(stub.request({ method: 'GET', path: '/api/me' }).status).toBe(401)
  expect(call('GET', '/api/me', undefined, 'invalid-token').status).toBe(401)
  const user = userSchema.parse(call('GET', '/api/me?user_id=99').body)
  expect(user).toMatchObject({
    id: 1,
    is_admin: false,
    timezone: 'Europe/Moscow',
  })
  expect(
    userSchema.parse(call('GET', '/api/me', undefined, 'stub-admin').body)
      .is_admin,
  ).toBe(true)
  expect(call('GET', '/api/unknown').status).toBe(404)
  call('GET', '/health')
})

test('questions support exact topic filters, administrator CRUD, options and deletion conflicts', () => {
  const { call } = fixture()
  expect(call('GET', '/api/questions?topic=JavaScript').body).toEqual(
    expect.arrayContaining([expect.objectContaining({ topic: 'JavaScript' })]),
  )
  expect(call('GET', '/api/questions?topic=javascript').body).toEqual([])
  const input = { text: 'Что такое индекс?', topic: 'SQL', difficulty: '2' }
  expect(call('POST', '/api/questions', input).status).toBe(403)
  const created = call('POST', '/api/questions', input, 'stub-admin')
  expect(created.status).toBe(201)
  const question = questionSchema.parse(created.body)
  expect(call('GET', `/api/questions/${question.id}`).body).toEqual(question)
  expect(
    call(
      'PUT',
      `/api/questions/${question.id}`,
      { ...input, text: 'Как работает индекс?' },
      'stub-admin',
    ).body,
  ).toMatchObject({ text: 'Как работает индекс?' })
  expect(call('GET', '/api/questions/1/options').body).toEqual([
    expect.objectContaining({ question_id: 1, position: 1 }),
    expect.objectContaining({ question_id: 1, position: 2 }),
  ])
  expect(call('POST', '/api/questions/1/check', { option_id: 21 }).status).toBe(
    404,
  )
  expect(
    call('POST', '/api/questions/1/check', { option_id: 11 }).body,
  ).toEqual({ is_correct: true })
  expect(
    call('DELETE', '/api/questions/1', undefined, 'stub-admin').status,
  ).toBe(409)
  expect(
    call('DELETE', `/api/questions/${question.id}`, undefined, 'stub-admin'),
  ).toEqual({ status: 204 })
  expect(call('GET', `/api/questions/${question.id}`).status).toBe(404)
})

test.each([
  ['GET', '/api/questions/0', undefined],
  ['GET', '/api/questions/1.5', undefined],
  ['GET', '/api/questions/9007199254740992', undefined],
  ['POST', '/api/questions/1/check', { option_id: '11' }],
  ['POST', '/api/questions/1/check', { option_id: 11, user_id: 2 }],
  ['POST', '/api/practice-sessions', { count: 21 }],
  ['PUT', '/api/goal', { ...goal, interview_date: '2026-02-30' }],
  ['PUT', '/api/goal', { ...goal, interview_date: '2026-11-06' }],
  [
    'PUT',
    '/api/goal',
    { ...goal, current_level: 'senior', target_level: 'junior' },
  ],
  ['PUT', '/api/goal', { ...goal, daily_minutes: 4 }],
  ['PUT', '/api/goal', { ...goal, user_id: 2 }],
  ['POST', '/api/study-sessions', { kind: 'unknown' }],
] as const)(
  'invalid input returns 400 for %s %s (%j)',
  (method, path, body) => {
    expect(fixture().call(method, path, body).status).toBe(400)
  },
)

test('goal changes preserve task completion except on role change; tasks and sessions are user scoped', () => {
  const { call } = fixture()
  expect(call('GET', '/api/goal').status).toBe(404)
  expect(call('GET', '/api/plan').body).toMatchObject({
    goal: null,
    tasks: [],
    today: [],
    progress_percent: 0,
  })
  expect(
    goalSchema.parse(call('PUT', '/api/goal', goal).body).days_until_interview,
  ).toBe(24)
  expect(call('GET', '/api/goal').body).toMatchObject(goal)
  const plan = planSchema.parse(call('GET', '/api/plan').body)
  expect(plan.total_tasks).toBeGreaterThan(0)
  const task = plan.tasks[0]
  expect(
    call('PATCH', `/api/plan/tasks/${task.id}`, { completed: true }).body,
  ).toMatchObject({ completed: true, completed_at: '2026-11-07T10:00:00.000Z' })
  call('PUT', '/api/goal', { ...goal, daily_minutes: 60 })
  const sameRole = planSchema.parse(call('GET', '/api/plan').body)
  expect(sameRole.tasks[0]).toMatchObject({ id: task.id, completed: true })
  expect(sameRole.progress_percent).toBe(100 / plan.total_tasks)
  expect(
    call(
      'PATCH',
      `/api/plan/tasks/${task.id}`,
      { completed: false },
      'stub-other',
    ).status,
  ).toBe(404)
  expect(call('GET', '/api/goal', undefined, 'stub-other').status).toBe(404)
  call('PUT', '/api/goal', { ...goal, role: 'backend' })
  expect(
    call('PATCH', `/api/plan/tasks/${task.id}`, { completed: false }).status,
  ).toBe(404)
  expect(planSchema.parse(call('GET', '/api/plan').body).completed_tasks).toBe(
    0,
  )
})

test('practice answers are ordered, idempotent and isolated; completion advances statistics once', () => {
  const { call } = fixture()
  const session = practiceSessionSchema.parse(
    call('POST', '/api/practice-sessions', { topic: 'JavaScript', count: 20 })
      .body,
  )
  expect(session.total_questions).toBe(2)
  expect(
    call('GET', `/api/practice-sessions/${session.id}`, undefined, 'stub-other')
      .status,
  ).toBe(404)
  const [first, second] = session.questions
  expect(
    call('POST', `/api/questions/${second.id}/check`, {
      option_id: second.options[0].id,
      session_id: session.id,
    }).status,
  ).toBe(409)
  const answer = { option_id: first.options[0].id, session_id: session.id }
  expect(call('POST', `/api/questions/${first.id}/check`, answer).body).toEqual(
    { is_correct: true },
  )
  expect(call('POST', `/api/questions/${first.id}/check`, answer).body).toEqual(
    { is_correct: true },
  )
  expect(
    call('POST', `/api/questions/${first.id}/check`, {
      ...answer,
      option_id: first.options[1].id,
    }).status,
  ).toBe(409)
  call('POST', `/api/questions/${second.id}/check`, {
    option_id: second.options[1].id,
    session_id: session.id,
  })
  expect(
    call('GET', `/api/practice-sessions/${session.id}`).body,
  ).toMatchObject({
    status: 'completed',
    answered_questions: 2,
    correct_answers: 1,
    current_position: 0,
  })
  expect(
    answerStatsSchema.parse(call('GET', '/api/questions/answer-stats').body),
  ).toEqual({ total_attempts: 2, correct_attempts: 1 })
  expect(
    call('GET', '/api/questions/answer-stats', undefined, 'stub-other').body,
  ).toEqual({ total_attempts: 0, correct_attempts: 0 })
  expect(
    call('POST', '/api/practice-sessions', { topic: 'missing' }).status,
  ).toBe(404)
  expect(
    call('DELETE', `/api/questions/${first.id}`, undefined, 'stub-admin')
      .status,
  ).toBe(409)
})

test('practice prioritizes less attempted questions; unlinked checks count as new attempts', () => {
  const { call } = fixture()
  for (let i = 0; i < 2; i++)
    call('POST', '/api/questions/1/check', { option_id: 11 })
  const session = practiceSessionSchema.parse(
    call('POST', '/api/practice-sessions', { topic: 'JavaScript', count: 1 })
      .body,
  )
  expect(session.questions[0].id).toBe(2)
  expect(call('GET', '/api/questions/answer-stats').body).toMatchObject({
    total_attempts: 2,
  })
})

test('demo interview requires a goal and saves three sequential answers without fabricating AI scores', () => {
  const { call } = fixture()
  expect(call('POST', '/api/interview-sessions', {}).status).toBe(409)
  call('PUT', '/api/goal', goal)
  expect(
    call('POST', '/api/interview-sessions', { mode: 'gigachat' }).status,
  ).toBe(503)
  const session = interviewSessionSchema.parse(
    call('POST', '/api/interview-sessions', { mode: 'demo' }).body,
  )
  expect(session.questions).toHaveLength(3)
  expect(
    call(
      'GET',
      `/api/interview-sessions/${session.id}`,
      undefined,
      'stub-other',
    ).status,
  ).toBe(404)
  const path = `/api/interview-sessions/${session.id}/answers`
  expect(
    call('POST', path, { question_id: session.questions[1].id, answer: 'Рано' })
      .status,
  ).toBe(409)
  expect(
    call('POST', path, { question_id: session.questions[0].id, answer: ' ' })
      .status,
  ).toBe(400)
  for (const question of session.questions) {
    const answer = { question_id: question.id, answer: 'Мой ответ' }
    expect(call('POST', path, answer).status).toBe(200)
    expect(call('POST', path, answer).status).toBe(200)
    expect(
      call('POST', path, { ...answer, answer: 'Другой ответ' }).status,
    ).toBe(409)
  }
  const completed = interviewSessionSchema.parse(
    call('GET', `/api/interview-sessions/${session.id}`).body,
  )
  expect(completed).toMatchObject({
    status: 'completed',
    answered_questions: 3,
    current_position: 0,
    average_score: null,
  })
  expect(completed.questions.every((question) => question.score === null)).toBe(
    true,
  )
})

test('study reports reject overlaps, invented time and changed retries, and accept exact retries without duplication', () => {
  const { call, now } = fixture()
  const first = studySessionSchema.parse(
    call('POST', '/api/study-sessions', { kind: 'theory' }).body,
  )
  const second = studySessionSchema.parse(
    call('POST', '/api/study-sessions', { kind: 'practice' }).body,
  )
  const path = `/api/study-sessions/${first.id}`
  const report = { sequence: 1, active_seconds: 30 }
  expect(call('PATCH', path, report).status).toBe(409)
  now.mockReturnValue(new Date('2026-11-07T10:00:30Z'))
  expect(call('PATCH', path, report).body).toMatchObject({
    active_seconds: 30,
    last_sequence: 1,
  })
  expect(call('PATCH', path, report).body).toMatchObject({ active_seconds: 30 })
  expect(call('PATCH', path, { ...report, active_seconds: 20 }).status).toBe(
    409,
  )
  expect(call('PATCH', `/api/study-sessions/${second.id}`, report).status).toBe(
    409,
  )
  expect(call('PATCH', path, { sequence: 3, active_seconds: 1 }).status).toBe(
    409,
  )
  expect(call('PATCH', path, { sequence: 2, active_seconds: 0 }).status).toBe(
    400,
  )
  expect(
    call('PATCH', path, { sequence: 2, active_seconds: 0, completed: true })
      .body,
  ).toMatchObject({
    active_seconds: 30,
    last_sequence: 2,
    completed_at: '2026-11-07T10:00:30.000Z',
  })
  expect(call('PATCH', path, { sequence: 3, active_seconds: 1 }).status).toBe(
    409,
  )
  expect(call('PATCH', path, report, 'stub-other').status).toBe(404)
  expect(
    progressSchema.parse(call('GET', '/api/progress').body).summary
      .study_seconds,
  ).toBe(30)
})

test('progress uses Moscow dates, zero-filled days and all-time statistics even for a narrower range', () => {
  const { call, now } = fixture()
  call('PUT', '/api/goal', goal)
  call('POST', '/api/questions/1/check', { option_id: 11 })
  call('POST', '/api/questions/1/check', { option_id: 12 })
  now.mockReturnValue(new Date('2026-11-07T21:30:00Z')) // November 8 in Moscow.
  const progress = progressSchema.parse(
    call('GET', '/api/progress?from=2026-11-08&to=2026-11-08').body,
  )
  expect(progress.days).toEqual([
    {
      date: '2026-11-08',
      attempts: 0,
      correct_attempts: 0,
      study_seconds: 0,
      active: false,
    },
  ])
  expect(progress.summary).toMatchObject({
    total_attempts: 2,
    correct_attempts: 1,
    questions_completed: 1,
    accuracy_percent: 50,
    streak_days: 1,
  })
  expect(progress.topics).toEqual([
    {
      topic: 'JavaScript',
      attempts: 2,
      correct_attempts: 1,
      accuracy_percent: 50,
    },
  ])
  expect(
    goalSchema.parse(call('GET', '/api/goal').body).days_until_interview,
  ).toBe(23)
  const overview = overviewSchema.parse(call('GET', '/api/overview').body)
  expect(overview.progress.summary).toEqual(progress.summary)
  expect(
    overview.plan.today.every((task) => task.scheduled_date <= '2026-11-08'),
  ).toBe(true)
  for (const query of [
    'from=2026-11-09',
    'from=2020-01-01',
    'to=2026-11-09',
    'from=2026-02-30',
  ])
    expect(call('GET', `/api/progress?${query}`).status).toBe(400)
})

test('fixtures are isolated per factory and returned data cannot mutate the stub store', () => {
  const first = fixture()
  const returned = first.call('GET', '/api/questions/1').body as Question
  returned.text = 'Changed outside the service'
  expect(first.call('GET', '/api/questions/1').body).not.toMatchObject({
    text: returned.text,
  })
  first.call('PUT', '/api/goal', goal)
  expect(fixture().call('GET', '/api/goal').status).toBe(404)
})

test('server failures and timeouts can be injected once without changing stored data', () => {
  const { stub, call } = fixture()
  for (const status of [500, 504] as const) {
    stub.failNext(status)
    expect(call('PUT', '/api/goal', goal).status).toBe(status)
    expect(call('GET', '/api/goal').status).toBe(404)
  }
  stub.failNext(503)
  expect(call('GET', '/health')).toEqual({
    status: 503,
    body: { status: 'unavailable' },
  })
  expect(call('GET', '/health').status).toBe(200)
})

test('stub routes preserve the methods, paths and success statuses documented by Swagger', () => {
  const documented = Object.entries(openapi.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, operation]) => ({
      id: operation.operationId,
      method: method.toUpperCase(),
      path,
      status: Number(
        Object.keys(operation.responses).find((status) => Number(status) < 300),
      ),
    })),
  )
  const implemented = Object.entries(operationSchemas).map(
    ([id, { method, path, status }]) => ({ id, method, path, status }),
  )
  expect(implemented).toEqual(documented)
})
