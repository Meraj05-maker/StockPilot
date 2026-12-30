# How StockPilot records a sale

The [sale form](../client/components/Editor.jsx) creates a request ID when it opens. The [API client](../client/api.js) submits the product, quantity and request ID to Express. The server derives the business from the signed-in account.

```mermaid
flowchart TD
  A["POST /api/sales"] --> B["Verify the session and load the workspace"]
  B --> C{"Can the active product supply this quantity?"}
  C -->|No| D["Reject the sale and keep the original balance"]
  C -->|Yes| E["Deduct stock and insert the sale at the current price"]
  E --> F{"Is the request ID new?"}
  F -->|No| G["Roll back the transaction"]
  F -->|Yes| H["Log the sale and commit"]
  H --> I["Refresh the dashboard"]
```

## Why stock stays consistent

The [inventory routes](../server/routes/inventory.js) check available stock inside the SQL update. If two people try to buy the last unit, only one update can succeed. A duplicate request ID also rolls back the deduction. An order receipt updates only a pending order and credits its quantity in the same transaction.

The [connection layer](../server/config/db.js) uses a PostgreSQL pool when a database URL is set and PGlite for local use. It applies the [schema](../database/schema.sql) at startup. The [migration test](../tests/test.js) starts with a previous schema and checks that a second startup preserves both the account and its inventory.

## Workspace boundaries

[Authentication](../server/routes/auth.js) verifies the session and loads the user, role and workspace from the database. [Dashboard queries](../server/routes/dashboard.js) filter records by that workspace and return the latest 100 activity entries. Only admins receive the team list. The database also checks that related business records belong to the same workspace.

To try this locally, create another account with a different email and leave sample data unchecked. Its inventory should start empty, even if the two businesses have the same name. Use fictional data and exclude credentials and recovery codes from any screenshots.
