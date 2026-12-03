# API

Префикс `/api/v1`. Формат ошибок и пагинация — [ADR-003](decisions.md).

Изменяющие запросы принимаются только с `Origin`, равным `CLIENT_ORIGIN`. Для запросов с сессией
нужен заголовок `X-CSRF-Token` (значение `csrfToken` из ответа register, login или `/me`).

## Реализовано

| Метод и путь         | Права            | Вход                                           | Ответ                              |
| -------------------- | ---------------- | ---------------------------------------------- | ---------------------------------- |
| GET /health          | все              | —                                              | 200 status                         |
| POST /auth/register  | все              | companyName, fullName, email, password         | 201 user, company, role, csrfToken |
| POST /auth/login     | все              | email, password                                | 200 то же                          |
| POST /auth/logout    | все              | —                                              | 204                                |
| GET /me              | вход             | —                                              | 200 user, company, role, csrfToken |
| GET /members         | owner, admin     | page, limit                                    | 200 items, pageInfo                |
| POST /members        | owner, admin (1) | fullName, email, password, role                | 201 member                         |
| PATCH /members/:id   | owner, admin (1) | role, status (active, disabled)                | 200 member                         |
| GET /products        | вход             | query, status, category, saleUnit, page, limit | 200 items, pageInfo                |
| GET /products/:id    | вход             | —                                              | 200 product                        |
| POST /products       | owner, admin     | поля товара                                    | 201 product                        |
| PATCH /products/:id  | owner, admin     | часть полей, active                            | 200 product                        |
| POST /files          | owner, admin     | purpose (image, texture), тело — сам файл      | 201 file: id, url, thumbUrl        |
| GET /files/:id       | вход             | variant (original, thumb)                      | 200 image/webp                     |
| GET /customers       | вход             | query, status, page, limit                     | 200 items, pageInfo                |
| GET /customers/:id   | вход             | —                                              | 200 customer                       |
| POST /customers      | вход             | name, phone, email, notes                      | 201 customer                       |
| PATCH /customers/:id | вход             | часть полей, archived                          | 200 customer                       |

(1) Администратор управляет только менеджерами. Никто не изменяет владельца и самого себя.

## Коды ошибок

| HTTP | Коды                                                          |
| ---- | ------------------------------------------------------------- |
| 400  | VALIDATION_ERROR, BAD_REQUEST                                 |
| 401  | UNAUTHORIZED, INVALID_CREDENTIALS                             |
| 403  | FORBIDDEN, CSRF_ORIGIN, CSRF_TOKEN                            |
| 404  | NOT_FOUND (в том числе чужой объект)                          |
| 409  | EMAIL_TAKEN, SKU_TAKEN, CONFLICT                              |
| 413  | PAYLOAD_TOO_LARGE                                             |
| 422  | PACK_AREA_REQUIRED, TEXTURE_SIZE, INVALID_FILE, INVALID_IMAGE |
| 429  | RATE_LIMITED                                                  |
| 500  | INTERNAL_ERROR                                                |

## Запланировано

Остальные маршруты — [раздел 8 ТЗ](requirements.md).
