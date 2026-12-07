import { z } from 'zod'

const count = z.number().int().nonnegative()
export const serverUserSchema = z.object({
  id: count.positive().safe(),
  name: z.string().min(1),
  email: z.string().optional(),
  headline: z.string(),
  timezone: z.string(),
})
const goalLevelSchema = z.enum(['junior', 'middle', 'senior'])
export const trainingGoalSchema = z.object({
  role: z.enum(['frontend', 'backend', 'fullstack']),
  current_level: goalLevelSchema,
  target_level: goalLevelSchema,
  interview_date: z.string().date(),
  daily_minutes: count.positive(),
})
const overviewTaskSchema = z.object({
  id: count,
  title: z.string(),
  completed: z.boolean(),
})
export const taskCompletionSchema = overviewTaskSchema.pick({
  id: true,
  completed: true,
})
export const studyKindSchema = z.enum(['theory', 'practice', 'interview'])
export const studySessionSchema = z.object({
  id: count.positive().safe(),
  last_sequence: count,
})
export const studyReportSchema = z.object({
  sequence: count.positive(),
  active_seconds: count.max(300),
  completed: z.boolean(),
})
export const overviewSchema = z.object({
  user: serverUserSchema.pick({ id: true }),
  plan: z.object({
    goal: z.object({ interview_date: z.string() }).nullable(),
    today: z.array(overviewTaskSchema),
    completed_tasks: count,
    total_tasks: count,
  }),
  progress: z.object({
    summary: z.object({
      streak_days: count,
      total_attempts: count,
      accuracy_percent: z.number().min(0).max(100),
    }),
  }),
})
