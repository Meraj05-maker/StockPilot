# StockPilot

A full-stack inventory manager for a small electronics store. Record sales, spot products that need restocking, and receive supplier orders. The demo includes fictional data and uses Indian rupees.

For GitHub, Neon and Render setup, see [DEPLOY.md](DEPLOY.md).

## Start on Windows

1. Install Node.js 24 LTS with npm. Extract the ZIP first.
2. In VS Code, open the StockPilot folder containing package.json. Choose Terminal → New Terminal.
3. Run these commands. The first downloads dependencies and needs internet.

```powershell
node --version
npm.cmd ci
npm.cmd start
```

4. Wait for the StockPilot URL and open http://127.0.0.1:3000 in Chrome or Edge. Leave the terminal running. If port 3000 is taken, add PORT=3100 to a file named .env and restart on port 3100.
5. Create your admin login. Use a new demo password with 10 or more characters. Keep sample data checked for the guided tour. Store your login safely since there is no email recovery.
6. Stop with Ctrl+C. For subsequent runs use npm.cmd start. On macOS or Linux use npm in place of npm.cmd.

Local mode uses PGlite, an embedded build of PostgreSQL, stored in data/. Start one instance at a time. A new signing key is generated on restart unless JWT_SECRET is configured. Sign in again if prompted.

## Two-minute demo

- In Inventory, search for WM-201. The wireless mouse starts with four units.
- Choose Record sale in Overview, select Wireless mouse and sell two. The balance becomes two. Try to sell three more and check that the app refuses. Open Sales and export the filtered results as CSV.
- In Purchases find the wireless mouse order for 20 units. Choose Receive and confirm. Inventory now shows 22 units and the alert disappears. Confirm the change in Activity.
- In Team, add a staff login. Open a private browser window and sign in as that employee. Staff can record sales and view reports. Only the admin can create orders, receive goods, edit products or manage accounts.
- For a blank workspace add a supplier first. Add a product with a unique SKU, selling price, stock and alert threshold. A product at or below its threshold appears in Overview. Archive a product only when stock is zero and there are no pending orders.

## Project map

| File | What to read |
| --- | --- |
| main.jsx | React components, form submissions, search, charts and CSV export |
| style.css and vite.config.js | Tailwind CSS, responsive layout and Vite build |
| server.js | Starts Express and connects to the database |
| api.js | REST endpoints, validation, login, permissions and transaction boundaries |
| db.js and schema.sql | PostgreSQL adapter, tables, keys and constraints |
| seed.js | Sample records with closing inventory balances |
| test.js | Supertest integration tests using the Node test runner |

## API

All paths start with /api. Send JSON. Protected endpoints use an Authorization header with a Bearer token.

| Method | Path | Access |
| --- | --- | --- |
| GET, POST | /setup | Check configuration or create the first admin |
| POST | /login | Email and password |
| GET | /dashboard | Admin and staff. Only admin receives team details |
| POST | /sales | Both roles. Send product ID as product, qty and a UUID requestId |
| POST | /suppliers, /team, /products, /orders | Admin |
| PATCH, DELETE | /products/:id | Admin. DELETE archives an empty product and preserves its history |
| POST | /orders/:id/receive | Admin. Receive a complete order once |

## Run tests

Run npm.cmd test. Tests use a disposable in-memory database by default. They cover concurrent purchases of the last unit, duplicate receipts, duplicate sale references, role checks, invalid input, account setup and historical prices. The outer suite is counted separately by Node.

For server PostgreSQL, create an empty dedicated database and put its connection URL in .env as DATABASE_URL. Restart the application. It creates the schema automatically. This starts a separate workspace without copying local data. To run tests against a separate PostgreSQL test database, use PowerShell in the project directory.

```powershell
$env:TEST_DATABASE_URL = 'postgresql://USER:PASSWORD@localhost:5432/stockpilot_test'
npm.cmd test
Remove-Item Env:TEST_DATABASE_URL
```

Replace the example credentials. The test user needs permission to create and drop its own temporary schema. Never point tests at a production database.

## Scope

This is a single-store portfolio app. In hosted mode the first administrator needs a private SETUP_KEY. The local database and hosted database are separate. Keep all credentials outside the repository.

Sessions use eight-hour JWTs in session storage. Sign-out clears the browser token. There is no server-side token revocation. Prices are stored as integer paise. Charts use browser-local calendar days and gross sales, excluding refunds and taxes. Alerts appear in the app. Refresh to see other users' changes. Orders support full receipt only. The dashboard loads full sales history and the latest 100 activity events. Before commercial use, add pagination, backups, session revocation, recovery, independent security review and operational monitoring.
