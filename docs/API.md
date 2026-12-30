# REST API

Public endpoints include `POST /api/signup`, `POST /api/login`, `POST /api/reset` and `GET /healthz`.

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

## Record a sale

Send JSON to `POST /api/sales`. Use a product ID from the current dashboard, a positive whole quantity and a new UUID for each sale. Reuse that UUID if retrying the same request.

```json
{
  "product": 1,
  "qty": 2,
  "requestId": "9a931e3b-9fa5-41f8-9940-44634d414878"
}
```

The server reads the price from the product record. A successful request returns the saved sale. An unavailable product, insufficient stock or a repeated sale reference returns HTTP 409. The transaction leaves stock unchanged on failure.

## Implementation

- [Route registration and error responses](../server/routes/api.js)
- [Accounts and sessions](../server/routes/auth.js)
- [Dashboard data](../server/routes/dashboard.js)
- [Inventory, purchasing, sales and team actions](../server/routes/inventory.js)
- [Input validation](../server/validation.js)

Deleting a product archives it. The product must have zero stock and no pending purchase orders. Existing sales retain the original price and product reference.
