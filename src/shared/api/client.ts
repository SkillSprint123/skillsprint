import type { AxiosInstance, AxiosRequestConfig } from 'axios'
import type { z } from 'zod'
import { appConfig } from '../config/config'

let api: AxiosInstance | undefined

async function getApi() {
  if (api) return api
  const { default: axios } = await import(
    /* webpackChunkName: 'http' */ 'axios'
  )
  return (api ??= axios.create({
    baseURL: appConfig.apiBaseUrl,
    headers: { 'X-SkillSprint-Request': '1' },
    responseType: 'json',
    validateStatus: null,
    withCredentials: true,
    withXSRFToken: false,
  }))
}

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`SkillSprint API: ${status}`)
  }
}

export async function requestApi<T>(
  path: string,
  schema: z.ZodType<T>,
  options: Pick<
    AxiosRequestConfig<unknown>,
    'method' | 'data' | 'signal' | 'timeout' | 'adapter' | 'fetchOptions'
  > = {},
): Promise<T> {
  const api = await getApi()
  const { status, data } = await api.request<unknown>({ ...options, url: path })
  if (status < 200 || status >= 300) throw new ApiError(status)
  return schema.parse(status === 204 ? undefined : data)
}
