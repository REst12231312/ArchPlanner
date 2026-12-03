# API

Префикс `/api/v1`. Формат ошибок и пагинация — [ADR-003](decisions.md).

Изменяющие запросы принимаются только с `Origin`, равным `CLIENT_ORIGIN`. Для запросов с сессией
нужен заголовок `X-CSRF-Token` (значение `csrfToken` из ответа register, login или `/me`).

## Реализовано

| Метод и путь        | Права         | Вход                                   | Ответ                              |
| ------------------- | ------------- | -------------------------------------- | ---------------------------------- |
| GET /health         | все           | —                                      | 200 `{status}`                     |
| POST /auth/register | все           | companyName, fullName, email, password | 201 user, company, role, csrfToken |
| POST /auth/login    | все           | email, password                        | 200 то же                          |
| POST /auth/logout   | все           | —                                      | 204                                |
| GET /me             | вход          | —                                      | 200 user, company, role, csrfToken |
| GET /members        | owner, admin  | page, limit                            | 200 items, pageInfo                |
| POST /members       | owner, admin* | fullName, email, password, role        | 201 member                         |
| PATCH /members/:id  | owner, admin* | role?, status? (`active`/`disabled`)   | 200 member                         |

\* Администратор управляет только менеджерами. Никто не изменяет владельца и самого себя.

Коды: `VALIDATION_ERROR`, `BAD_REQUEST` 400; `UNAUTHORIZED`, `INVALID_CREDENTIALS` 401; `FORBIDDEN`,
`CSRF_ORIGIN`, `CSRF_TOKEN` 403; `NOT_FOUND` 404 (в том числе чужой объект); `EMAIL_TAKEN`,
`CONFLICT` 409; `RATE_LIMITED` 429; `INTERNAL_ERROR` 500.

## Запланировано

Остальные маршруты — [раздел 8 ТЗ](requirements.md).
