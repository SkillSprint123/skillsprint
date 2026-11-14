const {
  questionSchema,
  questionOptionSchema,
  userSchema,
} = require('./schemas')

// These credentials are fixtures, accepted only by the explicitly enabled stub.
const users = new Map(
  [
    ['stub-user', 1, false],
    ['stub-other', 2, false],
    ['stub-admin', 3, true],
  ].map(([token, id, admin]) => [
    String(token),
    userSchema.parse({
      id,
      name: admin ? 'Администратор' : 'Участник',
      headline: 'Готовлюсь к собеседованию',
      timezone: 'Europe/Moscow',
      is_admin: admin,
    }),
  ]),
)

const questionRows = [
  [
    'JavaScript',
    'Что создаёт замыкание?',
    'Функция и её лексическое окружение',
  ],
  ['JavaScript', 'Что возвращает async-функция?', 'Promise'],
  ['React', 'Для чего нужен key в списке?', 'Для идентификации элементов'],
  ['React', 'Когда вызывается очистка useEffect?', 'При очистке эффекта'],
  ['SQL', 'Для чего нужен JOIN?', 'Для объединения строк таблиц'],
  ['SQL', 'Что обеспечивает транзакция?', 'Атомарность изменений'],
]
const questions = questionRows.map(([topic, text], index) =>
  questionSchema.parse({ id: index + 1, topic, text, difficulty: '1' }),
)
const options = questions.flatMap((question) =>
  ['Правильный ответ', 'Неверный вариант'].map((text, index) =>
    questionOptionSchema.parse({
      id: question.id * 10 + index + 1,
      question_id: question.id,
      text: index === 0 ? questionRows[question.id - 1][2] : text,
      position: index + 1,
    }),
  ),
)

module.exports = { users, questions, options }
