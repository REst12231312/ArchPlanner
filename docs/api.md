# API

Префикс `/api/v1`. Формат ошибок и пагинация — [ADR-003](decisions.md).

Изменяющие запросы принимаются только с `Origin`, равным `CLIENT_ORIGIN`. Для запросов с сессией
нужен заголовок `X-CSRF-Token` (значение `csrfToken` из ответа register, login или `/me`).

## Реализовано

| Метод и путь                         | Права            | Вход                                                                          | Ответ                              |
| ------------------------------------ | ---------------- | ----------------------------------------------------------------------------- | ---------------------------------- |
| GET /health                          | все              | —                                                                             | 200 status                         |
| POST /auth/register                  | все              | companyName, fullName, email, password                                        | 201 user, company, role, csrfToken |
| POST /auth/login                     | все              | email, password                                                               | 200 то же                          |
| POST /auth/logout                    | все              | —                                                                             | 204                                |
| GET /me                              | вход             | —                                                                             | 200 user, company, role, csrfToken |
| PATCH /me                            | вход             | fullName                                                                      | 200 profile                        |
| POST /auth/change-password           | вход             | currentPassword, newPassword                                                  | 204                                |
| POST /members/:id/password           | owner, admin (1) | password (временный)                                                          | 204                                |
| GET /health/ready                    | все              | —                                                                             | 200, 503                           |
| GET /members                         | owner, admin     | page, limit                                                                   | 200 items, pageInfo                |
| POST /members                        | owner, admin (1) | fullName, email, password, role                                               | 201 member                         |
| PATCH /members/:id                   | owner, admin (1) | role, status (active, disabled)                                               | 200 member                         |
| GET /products                        | вход             | query, status, category, saleUnit, brand, availability, sort, page, limit     | 200 items, pageInfo                |
| GET /products/brands                 | вход             | —                                                                             | 200 items (производители)          |
| GET /products/:id                    | вход             | —                                                                             | 200 product                        |
| POST /products                       | owner, admin     | поля товара                                                                   | 201 product                        |
| GET /products/import/template        | вход             | —                                                                             | 200 text/csv (образец)             |
| POST /products/import                | owner, admin     | тело text/csv (до 1 МБ, 1000 строк), query apply=1                            | 200 отчёт по строкам               |
| POST /products/starter               | owner, admin     | —                                                                             | 200 created, skipped               |
| PATCH /products/:id                  | owner, admin     | часть полей, active                                                           | 200 product                        |
| POST /files                          | owner, admin     | purpose (image, texture; logo — только owner), тело — сам файл                | 201 file: id, url, thumbUrl        |
| GET /files/:id                       | вход             | variant (original, thumb)                                                     | 200 image/webp                     |
| GET /customers                       | вход             | query, status, page, limit                                                    | 200 items, pageInfo                |
| GET /customers/:id                   | вход             | —                                                                             | 200 customer                       |
| POST /customers                      | вход             | name, phone, email, notes                                                     | 201 customer                       |
| PATCH /customers/:id                 | вход             | часть полей, archived                                                         | 200 customer                       |
| GET /projects                        | вход             | query, status, archived, customerId, sort, page, limit                        | 200 items, pageInfo                |
| GET /projects/:id                    | вход             | —                                                                             | 200 project, rooms                 |
| POST /projects                       | вход (2)         | customerId, name, ownerUserId                                                 | 201 project                        |
| PATCH /projects/:id                  | вход (2)         | version, name, status, ownerUserId, archived                                  | 200 project                        |
| POST /projects/:id/duplicate         | вход             | —                                                                             | 201 project                        |
| GET /dashboard                       | вход             | —                                                                             | 200 projects, offers, activity     |
| POST /projects/:id/rooms             | вход             | name, lengthM, widthM, heightM                                                | 201 room                           |
| PATCH /rooms/:id                     | вход             | version, name, lengthM, widthM, heightM                                       | 200 room                           |
| PUT /rooms/:id/design                | вход             | version, name, designJson                                                     | 200 room                           |
| POST /projects/:id/estimates/preview | вход             | roomId, productId, wastePercent, roomVersion                                  | 200 preview                        |
| POST /projects/:id/estimates         | вход             | то же                                                                         | 201 estimate                       |
| GET /projects/:id/estimates          | вход             | page, limit                                                                   | 200 items, pageInfo                |
| GET /estimates/:id                   | вход             | —                                                                             | 200 estimate                       |
| GET /company                         | вход             | —                                                                             | 200 company                        |
| PATCH /company                       | owner            | name, bin, address, phone, email, logoFileId, quoteValidityDays, defaultTerms | 200 company                        |
| POST /projects/:id/quotes            | вход             | estimateId, terms, discountPercent, extras, revisionOfId                      | 201 quote                          |
| GET /projects/:id/quotes             | вход             | page, limit                                                                   | 200 items, pageInfo                |
| POST /projects/:id/quotes/preview    | вход             | как при выпуске                                                               | 200 document, missing              |
| GET /quotes                          | вход             | query, page, limit                                                            | 200 items, pageInfo                |
| GET /quotes/:id                      | вход             | —                                                                             | 200 quote                          |
| GET /quotes/:id/pdf                  | вход             | —                                                                             | 200 application/pdf                |

(1) Администратор управляет только менеджерами. Никто не изменяет владельца и самого себя.

(2) Назначить ответственным другого сотрудника может только owner или admin.

## Коды ошибок

| HTTP | Коды                                                                                                                                                                                           |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400  | VALIDATION_ERROR, BAD_REQUEST                                                                                                                                                                  |
| 401  | UNAUTHORIZED, INVALID_CREDENTIALS                                                                                                                                                              |
| 403  | FORBIDDEN, CSRF_ORIGIN, CSRF_TOKEN, PASSWORD_CHANGE_REQUIRED                                                                                                                                   |
| 404  | NOT_FOUND (в том числе чужой объект)                                                                                                                                                           |
| 409  | EMAIL_TAKEN, SKU_TAKEN, CONFLICT, VERSION_CONFLICT                                                                                                                                             |
| 413  | PAYLOAD_TOO_LARGE                                                                                                                                                                              |
| 422  | PACK_AREA_REQUIRED, TEXTURE_SIZE, INVALID_FILE, INVALID_IMAGE, INVALID_CUSTOMER, INVALID_OWNER, PROJECT_ARCHIVED, INVALID_PRODUCT, CALCULATION_ERROR, COMPANY_DETAILS_REQUIRED, WRONG_PASSWORD |
| 429  | RATE_LIMITED                                                                                                                                                                                   |
| 500  | INTERNAL_ERROR                                                                                                                                                                                 |

## designJson

`PUT /rooms/:id/design` принимает ровно такую структуру; неизвестные поля отклоняются.

```json
{
  "schemaVersion": 1,
  "units": "m",
  "room": { "length": 5, "width": 4, "height": 2.7 },
  "floor": { "productId": "uuid", "textureScale": [1, 1], "rotationDeg": 0 },
  "walls": { "color": "#f2f0ea" },
  "variants": ["uuid"]
}
```

`floor` может быть `null`; масштаб 0,25–4, поворот — целое 0–359. Повтор уже сохранённого состояния
возвращает 200 без новой версии. В ответе комнаты есть `floorProduct` — товар на полу, в том числе
архивный.

## Сметы

`wastePercent` (0–50, до 2 знаков) и `roomVersion` необязательны. Цены, площади и итоги от клиента не
принимаются. Деньги — целые тиыны; площади и количество — точные десятичные строки. Смета неизменяема
и отдаётся из снимков.

## Запланировано

Остальные маршруты — [раздел 8 ТЗ](requirements.md).
