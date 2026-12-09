# Модель данных

PostgreSQL + Prisma. Схема: [schema.prisma](../server/prisma/schema.prisma), миграции:
`server/prisma/migrations`.

| Таблица            | Назначение                                   | Ограничения                                                             |
| ------------------ | -------------------------------------------- | ----------------------------------------------------------------------- |
| Company            | компания, валюта KZT                         | реквизиты в legalDetails, логотип                                       |
| User               | пользователь, хеш Argon2id                   | unique(email), email в нижнем регистре; mustChangePassword              |
| CompanyMember      | роль и статус пользователя в компании        | unique(companyId, userId), index(userId)                                |
| Session            | серверная сессия                             | unique(tokenHash), index(memberId, expiresAt)                           |
| Product            | товар, цена BIGINT в тиынах                  | unique(companyId, sku), CHECK (см. ниже); availability, pricePerM2Minor |
| FileAsset          | метаданные загруженного файла                | unique(storageKey), index(companyId, purpose)                           |
| Customer           | клиент, архивируется                         | index(companyId, archivedAt, name)                                      |
| Project            | проект со статусом и версией                 | составные FK на клиента и ответственного той же компании                |
| Room               | комната, размеры NUMERIC(8,3)                | CHECK: размеры и версия больше 0                                        |
| MaterialAssignment | покрытие поверхности комнаты                 | unique(roomId, surfaceType), CHECK на масштаб и поворот                 |
| Estimate           | неизменяемая смета со снимком входных данных | unique(roomId, version)                                                 |
| EstimateItem       | строка сметы со снимком товара               | CHECK на количество и суммы                                             |
| Quote              | неизменяемое предложение со снимками         | unique(companyId, number); скидка, расходы, revisionOfId                |
| QuoteItem          | строка предложения                           | снимок товара                                                           |
| ActivityLog        | журнал действий                              | index по компании и объекту                                             |

`Room.designJson` хранит только `schemaVersion`, `units` и `walls`: размеры лежат в колонках, покрытие —
в `MaterialAssignment`. Полный designJson собирает API.

CHECK-ограничения Product заданы в миграции вручную: цена и площадь упаковки больше 0, площадь
обязательна при продаже упаковками, запас 0–50 %, стороны текстуры задаются вместе.

Изменение схемы: поправить `schema.prisma`, при запущенной dev-БД выполнить в `server/`
`npx prisma migrate dev --name <имя>`.

Остальные сущности — [раздел 7 ТЗ](requirements.md). Общие правила: UUID, индексы по `companyId`,
деньги `BIGINT` в тиынах, размеры `NUMERIC`.
