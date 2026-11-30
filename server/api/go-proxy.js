const axios = require('axios')
const { Router, json } = require('express')

const sessionCookie = 'skillsprint_session'
const requestPath = /^\/[a-z\d_-]+(?:\/[a-z\d_-]+)*\/?$/i
const tokenPattern = /^[a-f\d]{64}$/

/** @param {import('express').Request} req */
function readToken(req) {
  const cookie = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(sessionCookie + '='))
  try {
    const token = decodeURIComponent(
      cookie?.slice(sessionCookie.length + 1) || '',
    )
    return tokenPattern.test(token) ? token : ''
  } catch {
    return ''
  }
}

/**
 * @param {import('express').Request} req
 * @returns {import('express').CookieOptions}
 */
function cookieOptions(req) {
  return {
    path: '/api/go',
    httpOnly: true,
    sameSite: 'strict',
    secure:
      req.secure || !['localhost', '127.0.0.1', '[::1]'].includes(req.hostname),
  }
}

/** @param {string} apiOrigin */
function createGoProxy(apiOrigin) {
  const origin = new URL(apiOrigin)
  if (
    !['http:', 'https:'].includes(origin.protocol) ||
    origin.pathname !== '/' ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash
  ) {
    throw new Error('GO_API_URL must be an HTTP(S) origin')
  }

  const upstream = axios.create({
    proxy: false,
    maxRedirects: 0,
    responseType: 'text',
    validateStatus: (status) => ![301, 302, 303, 307, 308].includes(status),
  })

  const router = Router()
  router.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    if (req.method !== 'GET' && req.get('X-SkillSprint-Request') !== '1') {
      return res.status(403).json({ error: 'Same-origin API request required' })
    }
    next()
  })
  router.use(json({ limit: '1mb' }))

  /**
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @param {string} path
   * @param {string} token
   * @param {string | undefined} body
   * @param {((data: string) => string)=} onSuccess
   */
  async function forward(req, res, path, token, body, onSuccess) {
    const disconnected = new AbortController()
    const timeout = AbortSignal.timeout(63000)
    const abort = () => disconnected.abort()
    res.once('close', abort)
    try {
      if (req.method === 'GET' && body !== undefined) {
        throw new Error('GET request cannot have a body')
      }
      const { status, data } = await upstream.request({
        url: new URL('/api' + path, origin).href,
        method: req.method,
        headers: {
          Authorization: token ? 'Session ' + token : undefined,
          'Content-Type': body === undefined ? false : 'application/json',
        },
        data: body,
        signal: AbortSignal.any([timeout, disconnected.signal]),
      })
      res
        .status(status)
        .type('application/json')
        .send(
          status >= 200 && status < 300 && onSuccess ? onSuccess(data) : data,
        )
    } catch {
      if (!disconnected.signal.aborted) {
        res
          .status(timeout.aborted ? 504 : 502)
          .json({ error: 'SkillSprint backend unavailable' })
      }
    } finally {
      res.off('close', abort)
    }
  }

  router.post(['/auth/register', '/auth/login'], (req, res) => {
    const path = req.path.toLowerCase().replace(/\/$/, '')
    return forward(req, res, path, '', JSON.stringify(req.body), (data) => {
      const { user, session_token, expires_in } = JSON.parse(data)
      if (
        !user ||
        typeof session_token !== 'string' ||
        !tokenPattern.test(session_token) ||
        typeof expires_in !== 'number' ||
        !Number.isSafeInteger(expires_in * 1000) ||
        expires_in <= 0
      ) {
        throw new Error('Invalid session response')
      }
      res.cookie(sessionCookie, session_token, {
        ...cookieOptions(req),
        maxAge: expires_in * 1000,
      })
      return JSON.stringify(user)
    })
  })

  router.delete('/auth/session', (req, res) => {
    const token = readToken(req)
    if (!token) {
      return res
        .clearCookie(sessionCookie, cookieOptions(req))
        .status(204)
        .end()
    }
    return forward(req, res, '/auth/session', token, undefined, (data) => {
      res.clearCookie(sessionCookie, cookieOptions(req))
      return data
    })
  })

  router.use((req, res) => {
    if (
      !requestPath.test(req.path) ||
      !['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)
    ) {
      return res.status(404).json({ error: 'Route not found' })
    }
    const token = readToken(req)
    if (!token) {
      return res.status(401).json({ error: 'Sign in required' })
    }
    const goPath = req.path + req.url.slice(req.path.length)
    const body =
      req.is('application/json') && req.body !== undefined
        ? JSON.stringify(req.body)
        : undefined
    return forward(req, res, goPath, token, body)
  })
  return router
}

module.exports = { createGoProxy }
