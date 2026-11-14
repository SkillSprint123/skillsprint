import { appSectionSchema } from '../../shared/routing/schemas'

export const sectionPagePropsSchema = appSectionSchema.pick({
  title: true,
  description: true,
})
