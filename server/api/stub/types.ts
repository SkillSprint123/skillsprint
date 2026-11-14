import type { z } from 'zod'
import type * as schemas from './schemas'

export type ApiError = z.infer<typeof schemas.errorSchema>
export type Health = z.infer<typeof schemas.healthSchema>
export type User = z.infer<typeof schemas.userSchema>
export type QuestionInput = z.infer<typeof schemas.questionInputSchema>
export type Question = z.infer<typeof schemas.questionSchema>
export type QuestionOption = z.infer<typeof schemas.questionOptionSchema>
export type CheckAnswerInput = z.infer<typeof schemas.checkAnswerInputSchema>
export type CheckAnswerResult = z.infer<typeof schemas.checkAnswerResultSchema>
export type AnswerStats = z.infer<typeof schemas.answerStatsSchema>
export type GoalInput = z.infer<typeof schemas.goalInputSchema>
export type Goal = z.infer<typeof schemas.goalSchema>
export type PlanTask = z.infer<typeof schemas.planTaskSchema>
export type PlanTopic = z.infer<typeof schemas.planTopicSchema>
export type Plan = z.infer<typeof schemas.planSchema>
export type TaskUpdate = z.infer<typeof schemas.taskUpdateSchema>
export type PracticeStart = z.infer<typeof schemas.practiceStartSchema>
export type PracticeQuestion = z.infer<typeof schemas.practiceQuestionSchema>
export type PracticeSession = z.infer<typeof schemas.practiceSessionSchema>
export type InterviewStart = z.infer<typeof schemas.interviewStartSchema>
export type InterviewQuestion = z.infer<typeof schemas.interviewQuestionSchema>
export type InterviewSession = z.infer<typeof schemas.interviewSessionSchema>
export type InterviewAnswer = z.infer<typeof schemas.interviewAnswerSchema>
export type StudyStart = z.infer<typeof schemas.studyStartSchema>
export type StudyReport = z.infer<typeof schemas.studyReportSchema>
export type StudySession = z.infer<typeof schemas.studySessionSchema>
export type ProgressSummary = z.infer<typeof schemas.progressSummarySchema>
export type DailyActivity = z.infer<typeof schemas.dailyActivitySchema>
export type TopicProgress = z.infer<typeof schemas.topicProgressSchema>
export type Progress = z.infer<typeof schemas.progressSchema>
export type Overview = z.infer<typeof schemas.overviewSchema>
export type StubRequest = z.infer<typeof schemas.requestSchema>
export type StubResponse = z.infer<typeof schemas.responseSchema>
export type OperationId = keyof typeof schemas.operationSchemas
export type StubState = z.infer<typeof schemas.stateSchema>
export type StubClock = () => Date
