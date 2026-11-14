import express from 'express'
import { z } from 'zod'
import stubService from '../../server/api/stub/service.js'
import stubRouter from '../../server/api/stub/router.js'

const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .parse(process.env.STUB_PORT || 8081)
const app = express()
const stub = stubService.createApiStub()
app.get('/health', (_req, res) => {
  const response = stub.request({ method: 'GET', path: '/health' })
  res.status(response.status).json(response.body)
})
app.use('/api', stubRouter.createStubRouter(stub))
const server = app.listen(port, '127.0.0.1', () => {
  console.log(`SkillSprint stub API: http://127.0.0.1:${port}/api`)
  console.log('Fixture Bearer tokens: stub-user, stub-other, stub-admin')
})
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => server.close())
