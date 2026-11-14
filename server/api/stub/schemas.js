const { z } = require('zod')

// Contract: tests/fixtures/openapi.json, SkillSprint API 1.0.0.

const errorSchema = z.object({
  error: z.string(),
})

const healthSchema = z.object({
  status: z.enum(['ok', 'unavailable']),
})

const userSchema = z.object({
  id: z.number().int().safe().min(1),
  name: z.string(),
  headline: z.string(),
  timezone: z.string(),
  is_admin: z.boolean(),
})

const questionInputSchema = z
  .object({
    text: z.string().min(1),
    topic: z.string().min(1),
    difficulty: z.string().min(1),
  })
  .strict()

const questionSchema = z.object({
  id: z.number().int().safe().min(1),
  text: z.string().min(1),
  topic: z.string().min(1),
  difficulty: z.string().min(1),
})

const questionOptionSchema = z.object({
  id: z.number().int().safe().min(1),
  question_id: z.number().int().safe().min(1),
  text: z.string(),
  position: z.number().int().safe().min(1),
})

const checkAnswerInputSchema = z
  .object({
    option_id: z.number().int().safe().min(1),
    session_id: z.number().int().safe().min(1).optional(),
  })
  .strict()

const checkAnswerResultSchema = z.object({
  is_correct: z.boolean(),
})

const answerStatsSchema = z.object({
  total_attempts: z.number().int().safe().min(0),
  correct_attempts: z.number().int().safe().min(0),
})

const goalInputSchema = z
  .object({
    role: z.enum(['frontend', 'backend', 'fullstack']),
    current_level: z.enum(['junior', 'middle', 'senior']),
    target_level: z.enum(['junior', 'middle', 'senior']),
    interview_date: z.string().date(),
    daily_minutes: z.number().int().safe().min(5).max(480),
  })
  .strict()

const goalSchema = z.object({
  role: z.enum(['frontend', 'backend', 'fullstack']),
  current_level: z.enum(['junior', 'middle', 'senior']),
  target_level: z.enum(['junior', 'middle', 'senior']),
  interview_date: z.string().date(),
  daily_minutes: z.number().int().safe().min(5).max(480),
  updated_at: z.string().datetime({ offset: true }),
  days_until_interview: z.number().int().safe(),
})

const planTaskSchema = z.object({
  id: z.number().int().safe().min(1),
  topic: z.string(),
  title: z.string(),
  kind: z.enum(['theory', 'practice']),
  estimated_minutes: z.number().int().safe().min(1),
  scheduled_date: z.string().date(),
  completed: z.boolean(),
  completed_at: z.string().datetime({ offset: true }).nullable(),
})

const planTopicSchema = z.object({
  topic: z.string(),
  total_tasks: z.number().int().safe(),
  completed_tasks: z.number().int().safe(),
  progress_percent: z.number(),
})

const planSchema = z.object({
  goal: goalSchema.nullable(),
  topics: z.array(planTopicSchema),
  tasks: z.array(planTaskSchema),
  today: z.array(planTaskSchema),
  total_tasks: z.number().int().safe(),
  completed_tasks: z.number().int().safe(),
  progress_percent: z.number(),
})

const taskUpdateSchema = z
  .object({
    completed: z.boolean(),
  })
  .strict()

const practiceStartSchema = z
  .object({
    topic: z.string().max(100).optional(),
    difficulty: z.string().max(30).optional(),
    count: z.number().int().safe().min(1).max(20).optional(),
  })
  .strict()

const practiceQuestionSchema = z.object({
  id: z.number().int().safe().min(1),
  text: z.string().min(1),
  topic: z.string().min(1),
  difficulty: z.string().min(1),
  position: z.number().int().safe().min(1),
  options: z.array(questionOptionSchema),
  answered: z.boolean(),
  selected_option_id: z.number().int().safe().min(1).nullable(),
  is_correct: z.boolean().nullable(),
})

const practiceSessionSchema = z.object({
  id: z.number().int().safe().min(1),
  status: z.enum(['active', 'completed']),
  started_at: z.string().datetime({ offset: true }),
  completed_at: z.string().datetime({ offset: true }).nullable(),
  total_questions: z.number().int().safe(),
  answered_questions: z.number().int().safe(),
  correct_answers: z.number().int().safe(),
  current_position: z.number().int().safe().min(0),
  questions: z.array(practiceQuestionSchema),
})

const interviewStartSchema = z
  .object({
    mode: z.enum(['demo', 'gigachat']).optional(),
  })
  .strict()

const interviewQuestionSchema = z.object({
  id: z.number().int().safe().min(1),
  position: z.number().int().safe().min(1),
  text: z.string(),
  answer: z.string().nullable(),
  feedback: z.string().nullable(),
  score: z.number().int().safe().min(0).max(100).nullable(),
  answered_at: z.string().datetime({ offset: true }).nullable(),
})

const interviewSessionSchema = z.object({
  id: z.number().int().safe().min(1),
  role: z.enum(['frontend', 'backend', 'fullstack']),
  current_level: z.enum(['junior', 'middle', 'senior']),
  target_level: z.enum(['junior', 'middle', 'senior']),
  mode: z.enum(['demo', 'gigachat']),
  status: z.enum(['active', 'completed']),
  started_at: z.string().datetime({ offset: true }),
  completed_at: z.string().datetime({ offset: true }).nullable(),
  total_questions: z.number().int().safe(),
  answered_questions: z.number().int().safe(),
  current_position: z.number().int().safe().min(0),
  average_score: z.number().nullable(),
  questions: z.array(interviewQuestionSchema),
})

const interviewAnswerSchema = z
  .object({
    question_id: z.number().int().safe().min(1),
    answer: z.string().min(1).max(10000),
  })
  .strict()

const studyStartSchema = z
  .object({
    kind: z.enum(['theory', 'practice', 'interview']),
  })
  .strict()

const studyReportSchema = z
  .object({
    sequence: z.number().int().safe().min(1),
    active_seconds: z.number().int().safe().min(0).max(300),
    completed: z.boolean().optional(),
  })
  .strict()

const studySessionSchema = z.object({
  id: z.number().int().safe().min(1),
  kind: z.enum(['theory', 'practice', 'interview']),
  started_at: z.string().datetime({ offset: true }),
  active_seconds: z.number().int().safe().min(0),
  last_sequence: z.number().int().safe().min(0),
  completed_at: z.string().datetime({ offset: true }).nullable(),
})

const progressSummarySchema = z.object({
  total_attempts: z.number().int().safe(),
  correct_attempts: z.number().int().safe(),
  questions_completed: z.number().int().safe(),
  accuracy_percent: z.number(),
  study_seconds: z.number().int().safe(),
  streak_days: z.number().int().safe(),
})

const dailyActivitySchema = z.object({
  date: z.string().date(),
  attempts: z.number().int().safe(),
  correct_attempts: z.number().int().safe(),
  study_seconds: z.number().int().safe(),
  active: z.boolean(),
})

const topicProgressSchema = z.object({
  topic: z.string(),
  attempts: z.number().int().safe(),
  correct_attempts: z.number().int().safe(),
  accuracy_percent: z.number(),
})

const progressSchema = z.object({
  from: z.string().date(),
  to: z.string().date(),
  timezone: z.string(),
  summary: progressSummarySchema,
  days: z.array(dailyActivitySchema),
  topics: z.array(topicProgressSchema),
  next_focus: planTaskSchema.nullable(),
  last_practice: practiceSessionSchema.nullable(),
})

const overviewSchema = z.object({
  user: userSchema,
  plan: planSchema,
  progress: progressSchema,
})

const stateSchema = z.object({
  goal: goalSchema.nullable().default(null),
  tasks: z.array(planTaskSchema).default([]),
  practices: z.array(practiceSessionSchema).default([]),
  interviews: z.array(interviewSessionSchema).default([]),
  studies: z.array(studySessionSchema).default([]),
  attempts: z
    .array(
      z.object({
        question_id: z.number(),
        topic: z.string(),
        is_correct: z.boolean(),
        date: z.string(),
      }),
    )
    .default([]),
  activity: z
    .array(z.object({ date: z.string(), seconds: z.number() }))
    .default([]),
  reports: z.record(studyReportSchema).default({}),
  last_report_at: z.number().default(0),
})

const requestSchema = z.object({
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  path: z.string().min(1),
  authorization: z.string().optional(),
  body: z.unknown().optional(),
})
const responseSchema = z.object({
  status: z.number().int(),
  body: z.unknown().optional(),
})

const operationSchemas = {
  health: {
    method: 'GET',
    path: '/health',
    status: 200,
    input: null,
    output: healthSchema,
  },
  getMe: {
    method: 'GET',
    path: '/api/me',
    status: 200,
    input: null,
    output: userSchema,
  },
  listQuestions: {
    method: 'GET',
    path: '/api/questions',
    status: 200,
    input: null,
    output: z.array(questionSchema),
  },
  createQuestion: {
    method: 'POST',
    path: '/api/questions',
    status: 201,
    input: questionInputSchema,
    output: questionSchema,
  },
  getQuestion: {
    method: 'GET',
    path: '/api/questions/{id}',
    status: 200,
    input: null,
    output: questionSchema,
  },
  updateQuestion: {
    method: 'PUT',
    path: '/api/questions/{id}',
    status: 200,
    input: questionInputSchema,
    output: questionSchema,
  },
  deleteQuestion: {
    method: 'DELETE',
    path: '/api/questions/{id}',
    status: 204,
    input: null,
    output: null,
  },
  getOptions: {
    method: 'GET',
    path: '/api/questions/{id}/options',
    status: 200,
    input: null,
    output: z.array(questionOptionSchema),
  },
  checkAnswer: {
    method: 'POST',
    path: '/api/questions/{id}/check',
    status: 200,
    input: checkAnswerInputSchema,
    output: checkAnswerResultSchema,
  },
  answerStats: {
    method: 'GET',
    path: '/api/questions/answer-stats',
    status: 200,
    input: null,
    output: answerStatsSchema,
  },
  getGoal: {
    method: 'GET',
    path: '/api/goal',
    status: 200,
    input: null,
    output: goalSchema,
  },
  saveGoal: {
    method: 'PUT',
    path: '/api/goal',
    status: 200,
    input: goalInputSchema,
    output: goalSchema,
  },
  getPlan: {
    method: 'GET',
    path: '/api/plan',
    status: 200,
    input: null,
    output: planSchema,
  },
  updateTask: {
    method: 'PATCH',
    path: '/api/plan/tasks/{id}',
    status: 200,
    input: taskUpdateSchema,
    output: planTaskSchema,
  },
  startPractice: {
    method: 'POST',
    path: '/api/practice-sessions',
    status: 201,
    input: practiceStartSchema,
    output: practiceSessionSchema,
  },
  getPractice: {
    method: 'GET',
    path: '/api/practice-sessions/{id}',
    status: 200,
    input: null,
    output: practiceSessionSchema,
  },
  startInterview: {
    method: 'POST',
    path: '/api/interview-sessions',
    status: 201,
    input: interviewStartSchema,
    output: interviewSessionSchema,
  },
  getInterview: {
    method: 'GET',
    path: '/api/interview-sessions/{id}',
    status: 200,
    input: null,
    output: interviewSessionSchema,
  },
  answerInterview: {
    method: 'POST',
    path: '/api/interview-sessions/{id}/answers',
    status: 200,
    input: interviewAnswerSchema,
    output: interviewSessionSchema,
  },
  startStudy: {
    method: 'POST',
    path: '/api/study-sessions',
    status: 201,
    input: studyStartSchema,
    output: studySessionSchema,
  },
  reportStudy: {
    method: 'PATCH',
    path: '/api/study-sessions/{id}',
    status: 200,
    input: studyReportSchema,
    output: studySessionSchema,
  },
  getProgress: {
    method: 'GET',
    path: '/api/progress',
    status: 200,
    input: null,
    output: progressSchema,
  },
  getOverview: {
    method: 'GET',
    path: '/api/overview',
    status: 200,
    input: null,
    output: overviewSchema,
  },
}

module.exports = {
  errorSchema,
  healthSchema,
  userSchema,
  questionInputSchema,
  questionSchema,
  questionOptionSchema,
  checkAnswerInputSchema,
  checkAnswerResultSchema,
  answerStatsSchema,
  goalInputSchema,
  goalSchema,
  planTaskSchema,
  planTopicSchema,
  planSchema,
  taskUpdateSchema,
  practiceStartSchema,
  practiceQuestionSchema,
  practiceSessionSchema,
  interviewStartSchema,
  interviewQuestionSchema,
  interviewSessionSchema,
  interviewAnswerSchema,
  studyStartSchema,
  studyReportSchema,
  studySessionSchema,
  progressSummarySchema,
  dailyActivitySchema,
  topicProgressSchema,
  progressSchema,
  overviewSchema,
  requestSchema,
  stateSchema,
  responseSchema,
  operationSchemas,
}
