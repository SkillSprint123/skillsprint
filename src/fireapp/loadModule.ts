import { assertNanoModule } from '../../packages/contracts/src'
import type { SystemLoader } from './types'

const system = () =>
  (globalThis as typeof globalThis & { System?: SystemLoader }).System

export async function loadModule(entry: string) {
  const url = new URL(entry, window.location.origin)
  if (!['http:', 'https:'].includes(url.protocol))
    throw new Error('Module URL must use HTTP or HTTPS')

  // BroJS supplies SystemJS on the stand and in its dev server. The SPA preview
  // starts without fire.app, so bring in the loader only when needed there.
  if (!system())
    await import(
      /* webpackChunkName: 'systemjs' */ 'systemjs/dist/system.min.js'
    )
  const loader = system()
  if (!loader) throw new Error('SystemJS is unavailable')

  let module: unknown
  try {
    module = await loader.import(url.href)
  } catch (error) {
    // SystemJS caches failed loads. Clear the failed entry so Retry can request it again.
    loader.delete(url.href)
    throw error
  }
  assertNanoModule(module)
  return module
}
