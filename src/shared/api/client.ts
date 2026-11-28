import type { z } from 'zod'
import { appConfig } from '../config/config'

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`SkillSprint API: ${status}`)
  }
}

export async function requestApi<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(appConfig.apiBaseUrl + path, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'X-SkillSprint-Request': '1',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
  if (!response.ok) throw new ApiError(response.status)
  return schema.parse(
    response.status === 204 ? undefined : await response.json(),
  )
}
