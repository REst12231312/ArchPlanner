# ArchPlanner Sales

B2B SaaS для магазинов напольных покрытий: комната → покрытие → расчёт → PDF-предложение.

**Текущее состояние:** Sprint 0 (техническая часть). Есть каркас монорепозитория, минимальный API и
3D proof-of-concept. Авторизации, базы данных и бизнес-функций ещё нет.

## Требования

Node.js 22+ (разработка велась на 24).

## Запуск

```sh
npm ci
cp .env.example .env   # необязательно: есть значения по умолчанию
npm run dev:server     # API: http://localhost:4000/api/v1/health
npm run dev:client     # UI:  http://localhost:5173 (во втором терминале)
```

## Проверки

| Команда             | Что делает                            |
| ------------------- | ------------------------------------- |
| `npm run lint`      | ESLint + проверка форматирования      |
| `npm run typecheck` | TypeScript strict для client и server |
| `npm test`          | Vitest                                |
| `npm run build`     | Сборка client и server                |
| `npm run check`     | Всё перечисленное подряд (как в CI)   |
| `npm run format`    | Автоформатирование                    |

## Структура

```
client/src/{app,pages,features,components,shared,services}
server/src/{modules,middleware,shared}
server/prisma/            схема БД — Sprint 1
docs/                     требования, решения, API, модель данных, процесс
tests/e2e/                E2E — Sprint 7
```

## Документы

- [Техническое задание](docs/requirements.md)
- [Решения (ADR) и открытые вопросы](docs/decisions.md)
- [API](docs/api.md)
- [Модель данных](docs/database.md)
- [Процесс разработки](docs/contributing.md)
- [Discovery: интервью и пилот](docs/discovery.md)
