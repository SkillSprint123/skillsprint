const { z } = require('zod')
const schemas = require('./schemas')
const fixtures = require('./fixtures')

const DAY = 86_400_000

class StubError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/** @template {{ id: number }} T @param {T[]} items @param {number} id */
const findById = (items, id) => {
  const item = items.find((value) => value.id === id)
  if (!item) throw new StubError(404, 'Resource not found')
  return item
}

/** @param {string} day @param {number} days */
const shiftDay = (day, days) =>
  new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10)

/** @param {number} completed @param {number} total */
const percent = (completed, total) => (total ? (completed / total) * 100 : 0)

/** A fresh factory owns all mutable data; nothing is stored in PostgreSQL.
 * @param {import('./types').StubClock} now */
const createApiStub = (now = () => new Date()) => {
  const questions = structuredClone(fixtures.questions)
  const options = structuredClone(fixtures.options)
  /** @type {Map<number, import('./types').StubState>} */
  const states = new Map()
  const operations = Object.entries(schemas.operationSchemas).sort(
    ([, a], [, b]) =>
      Number(a.path.includes('{id}')) - Number(b.path.includes('{id}')),
  )
  let nextId = 100
  let failure = 0
  const timestamp = () => now().toISOString()
  const today = () =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Moscow',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now())

  /** @param {import('./types').StubState} state @param {number} seconds */
  const activity = (state, seconds = 0) => {
    state.activity.push({ date: today(), seconds })
  }

  /** @param {import('./types').StubState} state */
  const getGoal = (state) => {
    if (!state.goal) throw new StubError(404, 'Goal not found')
    return {
      ...state.goal,
      days_until_interview: Math.round(
        (Date.parse(state.goal.interview_date) - Date.parse(today())) / DAY,
      ),
    }
  }

  /** @param {import('./types').StubState} state */
  const getPlan = (state) => {
    const counts = (/** @type {import('./types').PlanTask[]} */ tasks) => {
      const completed = tasks.filter((task) => task.completed).length
      return {
        total_tasks: tasks.length,
        completed_tasks: completed,
        progress_percent: percent(completed, tasks.length),
      }
    }
    return {
      goal: state.goal ? getGoal(state) : null,
      topics: [...new Set(state.tasks.map((task) => task.topic))].map(
        (topic) => ({
          topic,
          ...counts(state.tasks.filter((task) => task.topic === topic)),
        }),
      ),
      tasks: state.tasks,
      today: state.tasks.filter(
        (task) =>
          task.scheduled_date === today() ||
          (!task.completed && task.scheduled_date < today()),
      ),
      ...counts(state.tasks),
    }
  }

  /** @param {import('./types').StubState} state @param {URLSearchParams} query */
  const getProgress = (state, query) => {
    const end = z
      .string()
      .date()
      .parse(query.get('to') ?? today())
    const start = z
      .string()
      .date()
      .parse(query.get('from') ?? shiftDay(today(), -6))
    const length = Math.round((Date.parse(end) - Date.parse(start)) / DAY) + 1
    if (length < 1 || length > 366 || end > today())
      throw new StubError(400, 'Invalid date range')
    const correct = state.attempts.filter(
      (attempt) => attempt.is_correct,
    ).length
    const active = new Set([
      ...state.activity.map((item) => item.date),
      ...state.attempts.map((item) => item.date),
    ])
    let day = active.has(today()) ? today() : shiftDay(today(), -1)
    let streak = 0
    while (active.has(day)) {
      streak += 1
      day = shiftDay(day, -1)
    }
    return {
      from: start,
      to: end,
      timezone: 'Europe/Moscow',
      summary: {
        total_attempts: state.attempts.length,
        correct_attempts: correct,
        questions_completed: new Set(
          state.attempts.map((attempt) => attempt.question_id),
        ).size,
        accuracy_percent: percent(correct, state.attempts.length),
        study_seconds: state.activity.reduce(
          (sum, item) => sum + item.seconds,
          0,
        ),
        streak_days: streak,
      },
      days: Array.from({ length }, (_, index) => {
        const date = shiftDay(start, index)
        const attempts = state.attempts.filter(
          (attempt) => attempt.date === date,
        )
        return {
          date,
          attempts: attempts.length,
          correct_attempts: attempts.filter((attempt) => attempt.is_correct)
            .length,
          study_seconds: state.activity
            .filter((item) => item.date === date)
            .reduce((sum, item) => sum + item.seconds, 0),
          active: active.has(date),
        }
      }),
      topics: [...new Set(state.attempts.map((attempt) => attempt.topic))].map(
        (topic) => {
          const attempts = state.attempts.filter(
            (attempt) => attempt.topic === topic,
          )
          const correct = attempts.filter(
            (attempt) => attempt.is_correct,
          ).length
          return {
            topic,
            attempts: attempts.length,
            correct_attempts: correct,
            accuracy_percent: percent(correct, attempts.length),
          }
        },
      ),
      next_focus: state.tasks.find((task) => !task.completed) ?? null,
      last_practice: state.practices.at(-1) ?? null,
    }
  }

  /** @param {import('./types').StubRequest} input
   * @returns {import('./types').StubResponse} */
  const request = (input) => {
    try {
      const req = schemas.requestSchema.parse(input)
      const url = new URL(req.path, 'http://stub.local')
      const operation = operations.find(
        ([, value]) =>
          value.method === req.method &&
          new RegExp(`^${value.path.replace('{id}', '[^/]+')}$`).test(
            url.pathname,
          ),
      )
      if (!operation) throw new StubError(404, 'Endpoint not found')
      const [name, contract] = operation
      if (name === 'health') {
        const unavailable = failure === 503
        if (unavailable) failure = 0
        return {
          status: unavailable ? 503 : 200,
          body: { status: unavailable ? 'unavailable' : 'ok' },
        }
      }
      const token = /^Bearer ([^\s]+)$/.exec(req.authorization ?? '')?.[1]
      const user = token ? fixtures.users.get(token) : undefined
      if (!user) throw new StubError(401, 'A stub Bearer token is required')
      if (failure) {
        const status = failure
        failure = 0
        throw new StubError(
          status,
          status === 504 ? 'Request timed out' : 'Stub service unavailable',
        )
      }
      if (
        ['createQuestion', 'updateQuestion', 'deleteQuestion'].includes(name) &&
        !user.is_admin
      )
        throw new StubError(403, 'Administrator access required')
      let state = states.get(user.id)
      if (!state) {
        state = schemas.stateSchema.parse({})
        states.set(user.id, state)
      }
      const match = contract.path.includes('{id}')
        ? url.pathname.match(/\/(\d+)(?:\/[^/]+)?$/)
        : null
      const id = contract.path.includes('{id}')
        ? z.coerce
            .number()
            .int()
            .positive()
            .safe()
            .parse(match?.[1] ?? '')
        : 0
      // Dispatch parses inputs using each operation's schema for precise types.
      if (contract.input) contract.input.parse(req.body)
      /** @type {unknown} */
      let body
      switch (name) {
        case 'getMe':
          body = user
          break
        case 'listQuestions':
          body = questions.filter(
            (question) =>
              !url.searchParams.has('topic') ||
              question.topic === url.searchParams.get('topic'),
          )
          break
        case 'getQuestion':
          body = findById(questions, id)
          break
        case 'createQuestion': {
          const question = {
            ...schemas.questionInputSchema.parse(req.body),
            id: nextId++,
          }
          questions.push(question)
          body = question
          break
        }
        case 'updateQuestion': {
          const question = findById(questions, id)
          Object.assign(question, schemas.questionInputSchema.parse(req.body))
          body = question
          break
        }
        case 'deleteQuestion': {
          findById(questions, id)
          const used = [...states.values()].some(
            (state) =>
              state.attempts.some((attempt) => attempt.question_id === id) ||
              state.practices.some((session) =>
                session.questions.some((question) => question.id === id),
              ),
          )
          if (used)
            throw new StubError(
              409,
              'Question has answer history or belongs to a practice session',
            )
          questions.splice(
            questions.findIndex((question) => question.id === id),
            1,
          )
          for (let i = options.length - 1; i >= 0; i--)
            if (options[i].question_id === id) options.splice(i, 1)
          break
        }
        case 'getOptions':
          findById(questions, id)
          body = options.filter((option) => option.question_id === id)
          break
        case 'answerStats':
          body = {
            total_attempts: state.attempts.length,
            correct_attempts: state.attempts.filter(
              (attempt) => attempt.is_correct,
            ).length,
          }
          break
        case 'checkAnswer': {
          const question = findById(questions, id)
          const answer = schemas.checkAnswerInputSchema.parse(req.body)
          const option = findById(
            options.filter((option) => option.question_id === id),
            answer.option_id,
          )
          const correct = option.position === 1
          if (answer.session_id) {
            const session = findById(state.practices, answer.session_id)
            const item = findById(session.questions, id)
            if (item.answered) {
              if (item.selected_option_id !== option.id)
                throw new StubError(409, 'Answer already accepted')
              body = { is_correct: item.is_correct }
              break
            }
            if (item.position !== session.current_position)
              throw new StubError(409, 'Answer questions in order')
            item.answered = true
            item.selected_option_id = option.id
            item.is_correct = correct
            session.answered_questions += 1
            if (correct) session.correct_answers += 1
            session.current_position =
              session.questions.find((question) => !question.answered)
                ?.position ?? 0
            if (!session.current_position) {
              session.status = 'completed'
              session.completed_at = timestamp()
            }
          }
          state.attempts.push({
            question_id: id,
            topic: question.topic,
            is_correct: correct,
            date: today(),
          })
          body = { is_correct: correct }
          break
        }
        case 'getGoal':
          body = getGoal(state)
          break
        case 'saveGoal': {
          const goal = schemas.goalInputSchema.parse(req.body)
          const levels = ['junior', 'middle', 'senior']
          if (
            goal.interview_date < today() ||
            levels.indexOf(goal.target_level) <
              levels.indexOf(goal.current_level)
          )
            throw new StubError(400, 'Invalid goal date or level')
          if (state.goal?.role !== goal.role) {
            const topics =
              goal.role === 'frontend'
                ? ['JavaScript', 'React']
                : goal.role === 'backend'
                  ? ['SQL', 'HTTP']
                  : ['JavaScript', 'SQL']
            state.tasks = topics.flatMap((topic, index) =>
              ['theory', 'practice'].map((kind) =>
                schemas.planTaskSchema.parse({
                  id: nextId++,
                  topic,
                  title: `${kind === 'theory' ? 'Повторить' : 'Отработать'} ${topic}`,
                  kind,
                  estimated_minutes: 15,
                  scheduled_date: shiftDay(today(), index),
                  completed: false,
                  completed_at: null,
                }),
              ),
            )
          }
          state.goal = {
            ...goal,
            updated_at: timestamp(),
            days_until_interview: 0,
          }
          body = getGoal(state)
          break
        }
        case 'getPlan':
          body = getPlan(state)
          break
        case 'updateTask': {
          const task = findById(state.tasks, id)
          const update = schemas.taskUpdateSchema.parse(req.body)
          if (task.completed !== update.completed) {
            task.completed = update.completed
            task.completed_at = update.completed ? timestamp() : null
            activity(state)
          }
          body = task
          break
        }
        case 'startPractice': {
          const filter = schemas.practiceStartSchema.parse(req.body)
          const attempts = (/** @type {number} */ id) =>
            state.attempts.filter((attempt) => attempt.question_id === id)
              .length
          const selected = questions
            .filter(
              (question) =>
                (!filter.topic || question.topic === filter.topic) &&
                (!filter.difficulty ||
                  question.difficulty === filter.difficulty) &&
                options.some((option) => option.question_id === question.id),
            )
            .sort((a, b) => attempts(a.id) - attempts(b.id))
            .slice(0, filter.count ?? 3)
          if (!selected.length)
            throw new StubError(404, 'No questions match the filters')
          const session = schemas.practiceSessionSchema.parse({
            id: nextId++,
            status: 'active',
            started_at: timestamp(),
            completed_at: null,
            total_questions: selected.length,
            answered_questions: 0,
            correct_answers: 0,
            current_position: 1,
            questions: selected.map((question, index) => ({
              ...question,
              position: index + 1,
              options: options.filter(
                (option) => option.question_id === question.id,
              ),
              answered: false,
              selected_option_id: null,
              is_correct: null,
            })),
          })
          state.practices.push(session)
          body = session
          break
        }
        case 'getPractice':
          body = findById(state.practices, id)
          break
        case 'startInterview': {
          if (!state.goal)
            throw new StubError(409, 'Save a preparation goal first')
          const start = schemas.interviewStartSchema.parse(req.body)
          if (start.mode === 'gigachat')
            throw new StubError(503, 'GigaChat is unavailable in stub mode')
          const session = schemas.interviewSessionSchema.parse({
            id: nextId++,
            role: state.goal.role,
            current_level: state.goal.current_level,
            target_level: state.goal.target_level,
            mode: 'demo',
            status: 'active',
            started_at: timestamp(),
            completed_at: null,
            total_questions: 3,
            answered_questions: 0,
            current_position: 1,
            average_score: null,
            questions: [
              'Расскажите о своём проекте.',
              'Как вы проверяете качество решения?',
              'Как вы разбираете сложные ошибки?',
            ].map((text, index) => ({
              id: nextId++,
              position: index + 1,
              text,
              answer: null,
              feedback: null,
              score: null,
              answered_at: null,
            })),
          })
          state.interviews.push(session)
          body = session
          break
        }
        case 'getInterview':
          body = findById(state.interviews, id)
          break
        case 'answerInterview': {
          const session = findById(state.interviews, id)
          const answer = schemas.interviewAnswerSchema.parse(req.body)
          if (!answer.answer.trim())
            throw new StubError(400, 'Answer cannot be blank')
          const question = findById(session.questions, answer.question_id)
          if (question.answer !== null) {
            if (question.answer !== answer.answer)
              throw new StubError(409, 'Answer already accepted')
          } else {
            if (question.position !== session.current_position)
              throw new StubError(409, 'Answer questions in order')
            question.answer = answer.answer
            question.answered_at = timestamp()
            question.feedback =
              'Ответ сохранён в демонстрационном режиме без AI-оценки.'
            session.answered_questions += 1
            session.current_position =
              session.questions.find((question) => question.answer === null)
                ?.position ?? 0
            if (!session.current_position) {
              session.status = 'completed'
              session.completed_at = timestamp()
            }
            activity(state)
          }
          body = session
          break
        }
        case 'startStudy': {
          const start = schemas.studyStartSchema.parse(req.body)
          const session = {
            id: nextId++,
            kind: start.kind,
            started_at: timestamp(),
            active_seconds: 0,
            last_sequence: 0,
            completed_at: null,
          }
          state.studies.push(session)
          body = session
          break
        }
        case 'reportStudy': {
          const session = findById(state.studies, id)
          const report = schemas.studyReportSchema.parse(req.body)
          const key = `${id}:${report.sequence}`
          const previous = state.reports[key]
          if (previous) {
            if (
              previous.active_seconds !== report.active_seconds ||
              !!previous.completed !== !!report.completed
            )
              throw new StubError(
                409,
                'Sequence already reported with different data',
              )
            body = session
            break
          }
          if (!report.active_seconds && !report.completed)
            throw new StubError(400, 'Zero seconds requires completion')
          if (
            session.completed_at ||
            report.sequence !== session.last_sequence + 1
          )
            throw new StubError(
              409,
              'Invalid report sequence or completed session',
            )
          const available = Math.floor(
            (now().getTime() -
              Math.max(Date.parse(session.started_at), state.last_report_at)) /
              1000,
          )
          if (report.active_seconds > available)
            throw new StubError(
              409,
              'Active time exceeds elapsed time or overlaps another timer',
            )
          session.active_seconds += report.active_seconds
          session.last_sequence = report.sequence
          if (report.completed) session.completed_at = timestamp()
          state.reports[key] = report
          if (report.active_seconds) {
            state.last_report_at = now().getTime()
            activity(state, report.active_seconds)
          }
          body = session
          break
        }
        case 'getProgress':
          body = getProgress(state, url.searchParams)
          break
        case 'getOverview':
          body = {
            user,
            plan: getPlan(state),
            progress: getProgress(state, url.searchParams),
          }
          break
        default:
          throw new StubError(404, 'Endpoint not found')
      }
      const output = contract.output?.safeParse(body)
      if (output && !output.success)
        throw new Error(
          `Invalid stub response for ${name}: ${output.error.message}`,
        )
      return {
        status: contract.status,
        ...(output?.success ? { body: structuredClone(output.data) } : {}),
      }
    } catch (error) {
      if (error instanceof StubError)
        return { status: error.status, body: { error: error.message } }
      if (error instanceof z.ZodError)
        return { status: 400, body: { error: 'Invalid request data' } }
      throw error
    }
  }

  return {
    request,
    /** @param {500 | 503 | 504} status */
    failNext: (status) => {
      failure = status
    },
  }
}

module.exports = { createApiStub }
