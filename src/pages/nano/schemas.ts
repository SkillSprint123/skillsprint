import { z } from 'zod'

import { appSectionSchema } from '../../shared/routing/schemas'

export const nanoPagePropsSchema = appSectionSchema
  .pick({ title: true, description: true })
  .extend({ nanoId: z.string().min(1), basePath: z.string().min(1) })
