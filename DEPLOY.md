# StockPilot on GitHub, Neon and Render

Use this copy in a separate folder. Keep your original local StockPilot folder for its data. The online database starts empty. Your local admin password, accounts and stock will stay on your PC.

## 1. Create a GitHub repository

Open https://github.com/new and create an empty private repository named StockPilot. Leave README, license and .gitignore unchecked. Check the selected owner. Open the extracted folder containing package.json and render.yaml in VS Code. Use PowerShell.

```powershell
Get-Location
Get-ChildItem -Name
git init -b main
git add .
git status --short
```

Check the file list. It must include render.yaml, package.json, package-lock.json and .gitignore. Stop if secrets, .env, node_modules or data appear. Check git config user.name and git config user.email before committing. Use the HTTPS URL of the new, empty repository when prompted.

```powershell
git commit -m "Prepare StockPilot for Neon and Render"
$repo = Read-Host "Paste the new GitHub HTTPS repository URL"
git remote add origin $repo
git remote -v
git push -u origin main
```

If Git asks for sign-in, choose the same account that owns the new repository. Never force push over an existing project.

## 2. Create a separate Neon database

In https://console.neon.tech create a new project for StockPilot. Select an available free option. Use Connect and copy the pooled PostgreSQL connection string with its TLS options intact. This is a password-bearing secret. Enter it only into Render's DATABASE_URL field. Do not send it in chat or store it in Git.

## 3. Deploy the Render Blueprint

At https://dashboard.render.com select New and Blueprint. Authorize access to only the StockPilot repository. Select the main branch and render.yaml. The configuration requests one free web service and uses Neon for storage. Review the plan and stop if the dashboard asks you to pay.

Supply DATABASE_URL when prompted. The Blueprint generates independent JWT_SECRET and SETUP_KEY values. Apply the Blueprint and wait for the build and health check to succeed. Copy the actual HTTPS service URL from Render.

## 4. Initialize your admin

Open the service's Environment settings privately and copy SETUP_KEY. On the live app, enter that key in Workspace setup key, create a new admin account and choose whether to load fictional data. Leave sample data checked for a portfolio demonstration. Keep both keys private. Later sign-ins need only your email and password.

## 5. Verify before sharing

- Open /healthz on the deployed host and confirm OK. This checks that the server started.
- Sign in, record a sample sale, refresh and check inventory. Verify the sale remains after a service restart.
- Test a staff account in a private browser window. Keep the admin account private.
- To share a résumé link, copy the HTTPS address from the live service. Visitors see a login screen. Use screenshots or a recorded walkthrough for an unauthenticated portfolio preview.
- If the service fails, check the build log, the three secret names and the Neon URL. Never post secrets in a log or a screenshot.

Configuration references

- https://render.com/docs/blueprint-spec
- https://neon.com/docs/connect/connect-from-any-app
