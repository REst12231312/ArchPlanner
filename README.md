# ArchPlanner Sales

B2B SaaS для магазинов напольных покрытий: комната → покрытие → расчёт → PDF-предложение.

**Текущее состояние:** Sprint 7 (техническая часть) и редизайн (6 этапов). Основной сценарий покрыт E2E-тестами,
проект подготовлен к деплою, но не развёрнут ([инструкция](docs/deployment.md)). Правила расчёта и
шаблон PDF временные и магазином не подтверждены (ADR-012, ADR-013). Пилот не проводился.

## Требования

Node.js 22.22+ (разработка велась на 24). PostgreSQL устанавливать не нужно: для разработки и тестов
он берётся из npm-пакета `embedded-postgres`.

## Запуск

```sh
npm ci
cp .env.example .env
npm run db           # терминал 1: dev-БД (данные в .pgdata/), не закрывать
npm run db:migrate   # терминал 2: применить миграции
npm run dev:server   # терминал 2: API http://localhost:4000/api/v1/health
npm run dev:client   # терминал 3: UI  http://localhost:5173
```

Демо-магазин с вымышленными товарами для показа (при запущенной БД): `npm run seed:demo` — команда
напечатает логин и пароль.

Забыли пароль локального аккаунта: `npm run reset-password -w server -- email`.

Свой PostgreSQL: укажите `DATABASE_URL` в `.env` и пропустите `npm run db`.

`npm test` сам поднимает временную БД. Чтобы использовать отдельную свою, задайте
`TEST_DATABASE_URL` (только тестовую: в неё пишутся данные).

## Проверки

| Команда             | Что делает                            |
| ------------------- | ------------------------------------- |
| `npm run lint`      | ESLint + проверка форматирования      |
| `npm run typecheck` | TypeScript strict для client и server |
| `npm test`          | Vitest                                |
| `npm run test:e2e`  | Сборка и E2E в установленном Edge     |
| `npm run i18n`      | Обновить словарь переводов            |
| `npm run build`     | Сборка client и server                |
| `npm run check`     | Всё перечисленное подряд (как в CI)   |
| `npm run format`    | Автоформатирование                    |

## Структура

```
client/src/{app,pages,features,components,shared,services}
server/src/{modules,middleware,shared}
server/prisma/            схема БД и миграции
docs/                     требования, решения, API, модель данных, процесс
tests/e2e/                E2E основного пути (Playwright)
```

## Документы

- [Техническое задание](docs/requirements.md)
- [Решения (ADR) и открытые вопросы](docs/decisions.md)
- [API](docs/api.md)
- [Модель данных](docs/database.md)
- [Процесс разработки](docs/contributing.md)
- [Деплой и эксплуатация](docs/deployment.md)
- [Что сделать до пилота](docs/pilot.md)
- [Discovery: интервью и пилот](docs/discovery.md)
