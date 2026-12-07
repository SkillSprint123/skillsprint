import { z } from 'zod'

import { appSectionSchema } from '../shared/routing/schemas'

export const modulePagePropsSchema = appSectionSchema
  .pick({ title: true, description: true })
  .extend({
    nanoId: appSectionSchema.shape.nanoId.unwrap(),
    entry: z.string(),
    basePath: z.string().min(1),
    ownHeading: z.boolean(),
    disabled: z.boolean(),
  })
