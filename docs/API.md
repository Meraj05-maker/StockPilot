# REST API

Public: POST `/api/signup`, `/api/login`, `/api/reset`; GET `/healthz`.

Authenticated requests use `Authorization: Bearer TOKEN`.

| Method | Path | Access |
|---|---|---|
| GET | /api/dashboard | Admin / Staff |
| POST | /api/recovery | Admin / Staff |
| POST | /api/sales | Admin / Staff |
| POST | /api/products | Admin |
| PATCH / DELETE | /api/products/:id | Admin |
| POST | /api/suppliers | Admin |
| POST | /api/orders | Admin |
| POST | /api/orders/:id/receive | Admin |
| POST | /api/team | Admin |

See [API implementation](../server/routes/api.js) for request validation and response details.
