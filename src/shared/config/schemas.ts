import { z } from 'zod'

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

export const appConfigSchema = z.object({
  basePath: basePathSchema,
  apiBaseUrl: z.string().min(1).default('/api'),
  serverAuth: featureFlagSchema,
  modules: z.record(z.string().trim()).default({}),
  version: z.string().min(1),
  features: z.object({
    'learning-plan': featureFlagSchema.default(true),
    trainer: featureFlagSchema.default(true),
    interview: featureFlagSchema,
    progress: featureFlagSchema.default(true),
  }),
})
