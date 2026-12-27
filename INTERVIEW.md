# StockPilot study guide

## Follow a sale from screen to database

1. In main.jsx, find Editor. It reads the form and generates one UUID per sale form. Reusing that ID on a retry lets the database recognize the repeated request.
2. The api helper sends JSON and a bearer token to Express. In api.js, find jwt.verify and the users query. Authentication identifies the user. Authorization decides which actions that person can perform. The server checks access even when someone bypasses the UI.
3. Search api.js for stock>=$1. The database tests available stock and subtracts the quantity in one UPDATE. When two buyers request the last unit, PostgreSQL makes one writer wait. With the default read committed isolation level, the waiting update checks the updated row again. If there is no stock left, it changes no rows and the API returns HTTP 409.
4. The sale uses the database price, never a price supplied by the browser. The price on the sales row remains unchanged when the catalog price changes.
5. db.js wraps the stock update, sale and activity record in one transaction. A duplicate request ID triggers a unique constraint. Rolling back restores the stock. A repeated request receives a conflict, so check Sales before opening another form after a network error.
6. The frontend reloads data after success. Other browser sessions use Refresh. No WebSocket connection is involved.

## Explain the design

- Why PostgreSQL? Foreign keys connect a sale to an existing product and employee. Constraints prevent negative inventory. Transactions group related writes.
- Why use integer paise? A unit price of ₹10.25 is stored as 1025, so everyday calculations avoid fractional currency rounding errors.
- Why archive? Deleting a product could break references from old sales. Archiving keeps the row and its SKU.
- What is different about receiving? A conditional update sets the received timestamp only if it is still null. The stock increment runs in the same transaction.
- What does the chart measure? Gross sale amounts over seven local calendar days. No cost model is included, so the chart cannot show profit.

## Make one change yourself

Add a filter for the last 30 days to Sales. Start with the rows filter in Records. Compare the sale timestamp with the chosen date range. Check that Export CSV includes only visible rows. Test an empty date range and a sale right at the boundary. Commit your change separately and explain the tradeoff between filtering in the browser and filtering with SQL.

## Possible résumé wording after hands-on work

**StockPilot | Full-Stack Inventory and Order Management**
React, Plain CSS, Node.js, Express, PostgreSQL, JWT, Supertest

- Managed product inventory, sales and purchase orders through a React dashboard and role-protected Express APIs.
- Used PostgreSQL transactions and conditional updates to prevent overselling and duplicate stock receipts.
- Tested competing sales, duplicate submissions and staff permissions with Supertest.

Adapt these bullets to what you personally implemented or validated. Be open about AI assistance. Avoid claiming production use, user counts or business impact without evidence.

## Business isolation

Public signup creates a workspace and its admin in the same transaction. Every authenticated request loads the user's workspace from PostgreSQL. Both read and write queries filter by this server-selected ID. Composite foreign keys reject cross-workspace links. A product SKU is unique within a workspace. An email is unique across the app. Registration never grants access to another existing workspace.

Recovery codes are generated randomly and stored as hashes. The database atomically replaces a used code and increments a session version checked on every request. This prevents reuse and revokes earlier sessions. There is no email reset provider.
