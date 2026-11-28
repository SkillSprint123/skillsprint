import type { z } from 'zod'
import type {
  overviewSchema,
  serverUserSchema,
  trainingGoalSchema,
} from './schemas'

export type ServerUser = z.infer<typeof serverUserSchema>
export type Overview = z.infer<typeof overviewSchema>
export type TrainingGoal = z.infer<typeof trainingGoalSchema>
