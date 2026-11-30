import axios, { type AxiosRequestConfig } from 'axios'
import type { z } from 'zod'
import { appConfig } from '../config/config'

const api = axios.create({
  baseURL: appConfig.apiBaseUrl,
  headers: { 'X-SkillSprint-Request': '1' },
  responseType: 'json',
  validateStatus: null,
  withCredentials: true,
  withXSRFToken: false,
})

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`SkillSprint API: ${status}`)
  }
}

export async function requestApi<T>(
  path: string,
  schema: z.ZodType<T>,
  options: Pick<AxiosRequestConfig<unknown>, 'method' | 'data' | 'signal'> = {},
): Promise<T> {
  const { status, data } = await api.request<unknown>({ ...options, url: path })
  if (status < 200 || status >= 300) throw new ApiError(status)
  return schema.parse(status === 204 ? undefined : data)
}
