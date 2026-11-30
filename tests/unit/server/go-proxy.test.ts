import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { afterEach, expect, jest, test } from '@jest/globals'
import express from 'express'

const servers: Server[] = []

async function listen(app: express.Express) {
  const server = app.listen(0, '127.0.0.1')
  servers.push(server)
  await once(server, 'listening')
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()))
          server.closeAllConnections()
        }),
    ),
  )
})

async function startApi(goOrigin: string, mode = '') {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    GO_API_URL: goOrigin,
    SKILLSPRINT_API_MODE: mode,
  })
  const api = express()
  api.use(express.json())
  jest.isolateModules(() => {
    const router = jest.requireActual<express.Router>('../../../server/api')
    api.use('/api', router)
  })
  return listen(api)
}

test('Express turns Go login into a cookie and forwards interview requests and provider errors', async () => {
  const token = 'a'.repeat(64)
  const user = { id: 7, name: 'Тестовый пользователь' }
  const login = {
    email: 'interview@example.test',
    password: 'example-password',
  }
  const answer = { question_id: 3, answer: 'Замыкание сохраняет окружение.' }
  const session = { id: 42, mode: 'gigachat' }
  const requests = jest.fn()
  const expectedAnswers = [
    { status: 503, body: { error: 'AI unavailable' } },
    { status: 504, body: { error: 'AI timed out' } },
    { status: 200, body: { id: 42, answered_questions: 1 } },
  ]
  const responses = [...expectedAnswers]

  const go = express()
  go.use(express.json())
  go.use((req, _res, next) => {
    requests(req.method, req.path, req.get('Authorization'), req.body)
    next()
  })
  go.post('/api/auth/login', (_req, res) => {
    res.json({ user, session_token: token, expires_in: 3600 })
  })
  go.post('/api/interview-sessions', (_req, res) =>
    res.status(201).json(session),
  )
  go.post('/api/interview-sessions/42/answers', (_req, res) => {
    const response = responses.shift()
    if (!response) return res.sendStatus(500)
    res.status(response.status).json(response.body)
  })
  const api = (await startApi(await listen(go))) + '/api/go'
  const jsonHeaders = {
    'Content-Type': 'application/json',
    'X-SkillSprint-Request': '1',
  }

  const anonymous = await fetch(api + '/interview-sessions/latest')
  expect(anonymous.status).toBe(401)
  expect(requests).not.toHaveBeenCalled()

  const response = await fetch(api + '/auth/login', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(login),
  })
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual(user)
  const setCookie = response.headers.get('set-cookie')
  expect(setCookie).toContain(`skillsprint_session=${token};`)
  expect(setCookie).toContain('Path=/api/go')
  expect(setCookie).toContain('HttpOnly')
  expect(setCookie).toContain('SameSite=Strict')
  const cookie = setCookie?.split(';')[0] ?? ''
  expect(requests).toHaveBeenNthCalledWith(
    1,
    'POST',
    '/api/auth/login',
    undefined,
    login,
  )

  const start = await fetch(api + '/interview-sessions', {
    method: 'POST',
    headers: { ...jsonHeaders, cookie },
    body: '{}',
  })
  expect(start.status).toBe(201)
  expect(await start.json()).toEqual(session)
  expect(requests).toHaveBeenNthCalledWith(
    2,
    'POST',
    '/api/interview-sessions',
    `Session ${token}`,
    {},
  )

  const answerPath = '/interview-sessions/42/answers'
  for (const [index, expected] of expectedAnswers.entries()) {
    const result = await fetch(api + answerPath, {
      method: 'POST',
      headers: { ...jsonHeaders, cookie },
      body: JSON.stringify(answer),
    })
    expect(result.status).toBe(expected.status)
    expect(await result.json()).toEqual(expected.body)
    expect(requests).toHaveBeenNthCalledWith(
      index + 3,
      'POST',
      '/api' + answerPath,
      `Session ${token}`,
      answer,
    )
  }
})

test('stub mode serves the stub even when a Go origin is configured', async () => {
  const api = (await startApi('http://127.0.0.1:8080', 'stub')) + '/api'
  const response = await fetch(api + '/me', {
    headers: { Authorization: 'Bearer stub-user' },
  })
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ id: 1 })
  expect((await fetch(api + '/go/me')).status).toBe(404)
})
