import type { z } from 'zod'
import type {
  overviewSchema,
  serverUserSchema,
  studyKindSchema,
  studyReportSchema,
  trainingGoalSchema,
} from './schemas'

export type ServerUser = z.infer<typeof serverUserSchema>
export type Overview = z.infer<typeof overviewSchema>
export type TrainingGoal = z.infer<typeof trainingGoalSchema>
export type StudyKind = z.infer<typeof studyKindSchema>
export type StudyReport = z.infer<typeof studyReportSchema>
