# SkillSprint

Оболочка BroJS для подготовки к собеседованиям. Запуск, устройство проекта и
подключение модулей описаны в [AGENTS.md](AGENTS.md).

## Интервью на локальной оболочке

В `skillsprint-ai` выполните `npm run build:prod`, затем `npm run preview`.
В корне `SkillSprint` задайте `INTERVIEW_URL=http://localhost:5173/index.js`
в `.env` и запустите `npm start` для разработки или `npm run prom` для
SPA-предпросмотра. Если оболочка уже запущена, перезапустите её, чтобы BroJS
перечитал конфигурацию.

## Подключение Go

1. Запусти `skillsprint_back` с PostgreSQL. При старте Go применит миграции.
2. Добавь в `.env` корня `GO_API_URL=http://127.0.0.1:8080` рядом с
   `INTERVIEW_URL` и перезапусти оболочку.
3. Открой `/skillsprint/register` и зарегистрируйся по почте и паролю.
   Для следующего входа используй `/skillsprint/login`. В разделе интервью
   сохрани цель и начни собеседование. Режим Demo или GigaChat задаёт
   `INTERVIEW_MODE` в Go.

Express сохраняет идентификатор сессии в cookie с `HttpOnly` и `SameSite=Strict`.
Корень восстанавливает вход через `GET /api/go/me`. Кнопка «Выйти из аккаунта»
отзывает текущую сессию. Модуль интервью использует тот же прокси `/api/go`
через поле `apiBaseUrl` контракта v1.
За пределами localhost корень и Express API должны работать на одном HTTPS origin.
Без `GO_API_URL` доступен локальный демовход. Команда `npm run start:stub`
по-прежнему включает заглушку.
