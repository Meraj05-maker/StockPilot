# StockPilot

[Live demo](https://stockpilot-q5ld.onrender.com/) · [API](docs/API.md) · [Database](docs/DATABASE.md) · [Architecture](docs/ARCHITECTURE.md) · [![CI](https://github.com/Meraj05-maker/StockPilot/actions/workflows/ci.yml/badge.svg)](https://github.com/Meraj05-maker/StockPilot/actions/workflows/ci.yml)

StockPilot helps a shop track what it has, what it sold and which orders are still on the way. Each business gets a separate workspace. Staff can record sales, while admins also manage products, suppliers, purchase orders and team accounts.

**React · Vite · Recharts · Node.js · Express · PostgreSQL**

## Try a sale and a restock

Choose **Sign up**, use fictional details and keep **Load sample inventory and sales** checked. Save your recovery code privately and open the dashboard. Search for **WM-201** in Inventory.

| Action | Units on hand | What to look for |
| --- | ---: | --- |
| Find the wireless mouse | 4 | Low stock because the threshold is 8 |
| Go to Sales and record a sale of 2 | 2 | A new sale for ₹1,798 |
| Try to sell 3 more | 2 | The app rejects the sale and keeps the balance |
| Receive the 20-unit mouse order in Purchases | 22 | The restock alert clears |

Check **Activity** for both changes and use **Export CSV** in Sales. The [test suite](tests/test.js) repeats this example and checks what happens when two buyers compete for the last unit.

## Run locally

Install Node.js 24 and Git. For a fresh checkout, run the following in a terminal.

```sh
git clone https://github.com/Meraj05-maker/StockPilot.git
cd StockPilot
npm ci
npm test
npm start
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). If you already have the project, run the npm commands from the folder containing `package.json`. Windows PowerShell users can use `npm.cmd` in place of `npm`.

The default local setup uses PGlite and saves records in `data/`. No database account is required. For hosted PostgreSQL, see the [environment template](.env.example) and [Render deployment guide](DEPLOY.md). Keep `.env` and `data/` out of Git.

## How it works

- **Stock changes.** A sale deducts stock, records the price at the time of sale and logs the action in one transaction. A purchase order increases stock only when received.
- **Access.** The server checks the user's role and workspace for each action. To try the staff view, add a user under **Team** and sign in through a private browser window.
- **Reports.** The dashboard shows seven days of sales, low-stock products and pending orders. Prices are stored in paise and displayed in rupees.

## Code guide

| Location | Responsibility |
| --- | --- |
| [Pages](client/pages) and [components](client/components) | Sign-in, dashboard, charts, forms and tables |
| [Client API](client/api.js) and [utilities](client/utils) | Requests, formatting and CSV export |
| [Express routes](server/routes) | Authentication, dashboard queries and inventory operations |
| [Database configuration](server/config) and [SQL schema](database/schema.sql) | Connections, transactions and migrations |
| [Sample data](database/seed.js) and [tests](tests) | Demo records, API behaviour and upgrades |

## Accounts and testing

Use a unique email and a password of at least 10 characters and at most 72 UTF-8 bytes. Each signup creates a new workspace. Sessions expire after eight hours. **Forgot password?** requires the latest recovery code and issues a replacement. No reset email is sent. Staff can generate their first code under **Recovery code** after signing in.

Tests use temporary PGlite databases by default. Only set `TEST_DATABASE_URL` for a dedicated, disposable PostgreSQL database. The suite creates and drops a test schema. Read the [security notes](SECURITY.md) before using real data. Email verification and self-service account deletion are still planned.
