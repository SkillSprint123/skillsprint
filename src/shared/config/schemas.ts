import { z } from 'zod'

import { nanoRegistryEntrySchema } from '../../../packages/contracts/src'

// Строка "false" не должна включать feature toggle.
export const featureFlagSchema = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => value === true || value === 'true')
  .catch(false)

export const basePathSchema = z
  .string()
  .refine((value) => value === '' || value.startsWith('/'))
  .optional()
  .transform((value) => (value || '/skillsprint').replace(/\/+$/, '') || '/')
  .catch('/skillsprint')

const moduleVersionSchema = z.union([
  z.enum(['main', 'master']),
  nanoRegistryEntrySchema.shape.version,
])

export const brojsBootstrapSchema = z.object({
  apps: z.record(z.unknown()),
})

export const brojsAppSchema = z.object({
  name: z.string().regex(/^[A-Za-z0-9-]+$/),
  version: moduleVersionSchema,
})

export const moduleBaseUrlSchema = z
  .string()
  .trim()
  .pipe(
    z.union([
      z.string().regex(/^\/(?![/\\])[^?#\\\s]*$/),
      z
        .string()
        .regex(/^https?:\/\/[^?#\\\s]+$/i)
        .url()
        .pipe(
          z.string().refine((value) => {
            const url = new URL(value)
            return !url.username && !url.password
          }),
        ),
    ]),
  )
  .transform((value) => value.replace(/\/+$/, ''))

export const appConfigSchema = z.object({
  basePath: basePathSchema,
  apiBaseUrl: z.string().min(1).default('/api'),
  serverAuth: featureFlagSchema,
  modules: z.record(z.string().trim()).default({}),
  version: z.string().min(1),
  features: z.object({
    'learning-plan': featureFlagSchema,
    trainer: featureFlagSchema,
    interview: featureFlagSchema,
    progress: featureFlagSchema,
  }),
})
