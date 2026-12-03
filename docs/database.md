# Модель данных

PostgreSQL + Prisma. Схема: [schema.prisma](../server/prisma/schema.prisma), миграции:
`server/prisma/migrations`.

| Таблица       | Назначение                            | Ограничения                                   |
| ------------- | ------------------------------------- | --------------------------------------------- |
| Company       | компания, валюта KZT                  | `logoFileId` добавится вместе с FileAsset     |
| User          | пользователь, хеш Argon2id            | unique(email), email в нижнем регистре        |
| CompanyMember | роль и статус пользователя в компании | unique(companyId, userId), index(userId)      |
| Session       | серверная сессия                      | unique(tokenHash), index(memberId, expiresAt) |

Изменение схемы: поправить `schema.prisma`, при запущенной dev-БД выполнить в `server/`
`npx prisma migrate dev --name <имя>`.

Остальные сущности — [раздел 7 ТЗ](requirements.md). Общие правила: UUID, индексы по `companyId`,
деньги `BIGINT` в тиынах, размеры `NUMERIC`.
