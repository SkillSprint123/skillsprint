# SkillSprint

Оболочка BroJS для подготовки к собеседованиям. Запуск, устройство проекта и
подключение модулей описаны в [AGENTS.md](AGENTS.md).

## Локальный запуск интервью через Express

1. Создай пустую базу PostgreSQL для `skillsprint_back` и укажи её адрес в
   `DATABASE_URL` в окружении Go. Запусти `go run .` в репозитории Go.
   Сервер применит миграции. Проверь `http://127.0.0.1:8080/health`.
2. В репозитории `skillsprint-ai` выполни `npm ci`, `npm run build:prod`
   и `npm run preview`. Для nano v1 нужен собранный `System.register`
   по адресу `http://localhost:5173/index.js`.
3. В корне SkillSprint выполни `npm ci`, задай в `.env` параметры ниже
   и запусти `npm start`. Для SPA-предпросмотра используй `npm run prom`.
   После изменения `.env` перезапусти оболочку.

   ```dotenv
   GO_API_URL=http://127.0.0.1:8080
   INTERVIEW_URL=http://localhost:5173/index.js
   SKILLSPRINT_API_URL=
   ```

Открой [регистрацию](http://localhost:8099/skillsprint/register) и создай
тестовый аккаунт. В разделе «Интервью» нажми «Начать интервью», заполни и
сохрани цель, затем запусти новую сессию. Обнови страницу во время сессии,
ответь на три вопроса и открой итог. Для повторного входа используй
`/skillsprint/login`.

Express сохраняет сессию в cookie с `HttpOnly` и `SameSite=Strict`.
Оболочка восстанавливает вход через `GET /api/go/me` и передаёт `/api/go`
в поле `apiBaseUrl` контракта nano v1. Прокси направляет запросы интервью
на `/api/interview-sessions` в Go с заголовком `Authorization: Session …`.
Статусы `503` и `504` из Go доходят до модуля.

Режим задаётся в Go через `INTERVIEW_MODE`. В режиме `demo` сервер хранит
сессии и ответы, а в итоге отображается сообщение об отсутствии AI-оценки.
Для режима `gigachat` укажи `GIGACHAT_CREDENTIALS` в окружении Go.

При пустых `GO_API_URL` и `SKILLSPRINT_API_URL` доступен локальный демовход.
`npm run start:stub` включает API-заглушку на `/api`, даже если задан Go API.

## Конфигурация на стенде BroJS

| Параметр                       | Значение                                                       |
| ------------------------------ | -------------------------------------------------------------- |
| `skillsprint.api`              | `/api/go` для Express или настроенный адрес браузерного Go API |
| `skillsprint.server-auth`      | `true` для серверной авторизации                               |
| `skillsprint.module.interview` | URL опубликованного `index.js` в формате `System.register`     |
| `skillsprint.ai-interview`     | `true` включает раздел, `false` выключает                      |

Если ключ `skillsprint.ai-interview` пуст, применяется флаг BroJS
`features.skillsprint['ai-interview'].value`. Для Express за пределами localhost
оболочка и прокси должны работать на одном HTTPS origin, а `GO_API_URL`
задаётся в окружении Express.

### Прямое подключение Go

Когда Go поддерживает браузерные сессии с `HttpOnly`-cookie, укажи в `.env`
корня `SKILLSPRINT_API_URL=http://localhost:8080/api/browser` и перезапусти
оболочку. Задай адрес с префиксом API без завершающего слеша. При разных origin
Go должен разрешить origin оболочки в `CORS_ALLOWED_ORIGINS` и запросы с cookie.
Модуль использует переданный `apiBaseUrl` и отправляет браузерную cookie Go.
