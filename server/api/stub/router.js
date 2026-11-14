const { Router, json } = require('express')
const { createApiStub } = require('./service')

/** Mount on /api. Each router has an independent in-memory stub.
 * @param {ReturnType<typeof createApiStub>} stub */
const createStubRouter = (stub = createApiStub()) => {
  const router = Router()
  router.use(json({ limit: '1mb', strict: false }))
  router.use((req, res) => {
    const result = stub.request({
      method: /** @type {import('./types').StubRequest['method']} */ (
        req.method
      ),
      path: req.path === '/health' ? req.url : `/api${req.url}`,
      authorization: req.get('authorization'),
      body: req.body,
    })
    res.set('X-SkillSprint-API', 'stub')
    if (result.status === 204) res.status(204).end()
    else res.status(result.status).json(result.body)
  })
  /** @type {import('express').ErrorRequestHandler} */
  const invalidJson = (error, _req, res, next) => {
    if (error instanceof SyntaxError || error?.type === 'entity.too.large') {
      res
        .status(400)
        .json({ error: 'Invalid JSON or request body exceeds 1 MiB' })
      return
    }
    next(error)
  }
  router.use(invalidJson)
  return router
}

module.exports = { createStubRouter }
