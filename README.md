# SkillSprint

Оболочка BroJS для подготовки к собеседованиям. Запуск, устройство проекта и
подключение модулей описаны в [AGENTS.md](AGENTS.md).

## Интервью на локальной оболочке

В `skillsprint-ai` выполните `npm run build:prod`, затем `npm run preview`.
В корне `SkillSprint` задайте `INTERVIEW_URL=http://localhost:5173/index.js`
в `.env` и запустите `npm start` для разработки или `npm run prom` для
SPA-предпросмотра. Если оболочка уже запущена, перезапустите её, чтобы BroJS
перечитал конфигурацию.
