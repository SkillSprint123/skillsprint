import { brojsAppSchema, brojsBootstrapSchema } from './schemas'

function readBootstrapApps() {
  const bootstrap = brojsBootstrapSchema.safeParse(
    (globalThis as typeof globalThis & { __BROJS_CONFIG__?: unknown })
      .__BROJS_CONFIG__,
  )
  if (bootstrap.success) return bootstrap.data.apps
  if (typeof document === 'undefined') return {}

  // BroJS's standard HTML passes apps directly to fireapp(), whose config API
  // exposes config and features but keeps the app registry private.
  const appsPattern =
    /^\s*fireapp\(\s*\{\s*(?:apps|"apps")\s*:\s*(\{[\s\S]*?\})\s*,\s*(?:navigations|"navigations")\s*:/
  for (const script of Array.from(document.scripts)) {
    const appsJson = script.textContent?.match(appsPattern)?.[1]
    if (!appsJson) continue
    try {
      return brojsBootstrapSchema.parse({ apps: JSON.parse(appsJson) }).apps
    } catch {
      continue
    }
  }
  return {}
}

export function readRegisteredApps() {
  return Object.values(readBootstrapApps()).flatMap((value) => {
    const app = brojsAppSchema.safeParse(value)
    return app.success ? [app.data] : []
  })
}
