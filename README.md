# StockPilot – Inventory & Order Management System

**[Live Demo](https://stockpilot-q5ld.onrender.com/)**

React · Node.js · Express · PostgreSQL · Recharts · JWT

## Project structure

```text
client/       React frontend
server/       Express API and database configuration
database/     SQL schema and seed data
tests/        API and migration tests
scripts/      Recovery utility
screenshots/  Screenshot guide
```

Each business has its own products, suppliers, sales, purchase orders, staff and activity records. Admins manage inventory and staff. Staff can view their store and record sales. The UI uses React, plain CSS and Recharts. Express serves the frontend and API. PostgreSQL stores the business records.

## Try it on Windows

Extract into a fresh folder. With Node 24 installed, open the folder containing package.json in VS Code. Run these commands from PowerShell.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd start
```

Open http://127.0.0.1:3000 and choose **Sign up**. Use a unique email, a business name and a password with at least 10 characters and at most 72 UTF-8 bytes. Sample data is optional. Keep your recovery code in a password manager, then choose **Open dashboard**. Use Ctrl+C to stop.

Without DATABASE_URL the app stores data in the local data folder using PGlite. Never commit that folder or .env. For an existing Render deployment, read [DEPLOY.md](DEPLOY.md) before connecting to Neon.

## Quick walkthrough

1. Register with sample data. In Inventory search WM-201. Sell two of its four units and confirm the balance is two. Try selling three and check that the sale is rejected.
2. Receive the 20-unit order in Purchases. Stock becomes 22. Check Activity and export the Sales report.
3. Create a staff user in Team. Use an incognito window to sign in as that employee. They can record sales and cannot edit inventory.
4. In another session sign up using a different email and leave sample data unchecked. Verify that the first store's products and sales are absent.

## Account rules

- One email identifies one account in one workspace. Business names can repeat. Public registration always creates a new business. Only a business admin adds its staff.
- Select **Recovery code** after login to generate a new code with the current password. Existing accounts and new staff should do this on first login. Generating a code invalidates the previous one.
- **Forgot password?** accepts the registered email, current recovery code and a new password. It invalidates existing sessions and displays a replacement code. No email is sent.
- Sessions expire after eight hours. Sign out clears the current tab's token. The service has no email verification or self-service deletion. Use fictional data for public demos. For commercial use add verified email ownership, stronger abuse controls, backups and security review.

## Implementation

| File | Responsibility |
|---|---|
| client/main.jsx, client/style.css | Login, forms, responsive views, charts and CSV export |
| server/routes/api.js | REST endpoints, JWT sessions, validation, role and workspace checks |
| database/schema.sql, server/config/db.js | Transactional schema upgrade, constraints and database connections |
| database/seed.js | Per-business sample records |
| tests/test.js, tests/legacy.sql | API, migration, stock and tenant isolation tests, original schema fixture |
| scripts/recover.js | Private operator recovery tool |
| render.yaml | Render Blueprint |

The API exposes POST /api/signup, /api/login, /api/reset and authenticated POST /api/recovery. GET /api/dashboard loads the signed-in business. POST /api/sales records a sale. Admin endpoints include POST /api/products, /api/suppliers, /api/orders, /api/orders/:id/receive and /api/team plus PATCH and DELETE /api/products/:id. DELETE archives an empty product with no pending orders. Monetary values are stored in paise.

Tests run in temporary PGlite databases by default. Set TEST_DATABASE_URL to a dedicated, disposable PostgreSQL test database for the API suite. It needs permission to create and drop a test schema. Migration testing uses a temporary local database. Never use live credentials for tests.


## Technical documentation

- [System architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE.md)
- [REST API](docs/API.md)
- [Deployment](DEPLOY.md)
- [Security notes](SECURITY.md)
- [Screenshot guide](screenshots/README.md)

## Future improvements

Email verification, expanded reporting, automated backups, and additional integration tests.
