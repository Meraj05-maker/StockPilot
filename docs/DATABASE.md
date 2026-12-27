# Database design

| Table | Purpose |
|---|---|
| workspaces | Business tenants |
| users | Accounts, roles and recovery metadata |
| suppliers | Supplier details |
| products | SKU, price and stock |
| orders | Purchase orders and receipt status |
| sales | Sales, quantity, price and request ID |
| activity | Audit activity |

All business records reference a workspace. Composite foreign keys enforce tenant consistency across related records. Product stock cannot be negative. Prices use integer paise. See [schema.sql](../database/schema.sql) for constraints and migration logic.
