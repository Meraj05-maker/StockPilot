# Upgrade StockPilot on Render

## Protect the existing shop

1. Rotate any previously exposed Neon password first. Keep the updated pooled connection string private. Update DATABASE_URL in Render and any private local .env using that database.
2. Make a backup or snapshot of your Neon database before deployment. Test the upgrade on a separate database copy first. The new app runs the migration when the server starts. Keep your old .env, local data and .git folders private and out of this ZIP.
3. Stop old local servers connected to production. Schedule a maintenance window. Suspend the old service or otherwise prevent old code from serving requests during the cutover. The old app has no workspace filters. Never run it against the upgraded database.

## Local preview

Extract this ZIP into a fresh folder without .env and follow README.md. The fresh local workspace does not change your online account. To test a copy of the original Neon database use only its separate test branch URL.

## Publish from Windows

Keep your existing Git repository at D:\StockPilot. First check git status and preserve any local edits. Copy the contents of the new ZIP over your project source files, without replacing .git, .env or data. If you have custom edits, merge them first. Do not copy node_modules or dist. The included render.yaml assumes the existing Singapore service. Confirm the region matches the existing service and review git diff.

```powershell
Set-Location D:\StockPilot
git remote -v
git status
npm.cmd ci
npm.cmd test
npm.cmd run build
git add .gitignore README.md DEPLOY.md INTERVIEW.md api.js db.js index.html main.jsx package.json package-lock.json render.yaml schema.sql seed.js server.js style.css test.js vite.config.js legacy.sql recover.js
git diff --cached --stat
```

Confirm the remote is your StockPilot repository, the branch is main, and no credentials or database files are staged. Pushing can start deployment.

```powershell
git commit -m "Add public signup, isolated business workspaces and password recovery"
git push origin main
```

Use the existing Render service. Keep DATABASE_URL and JWT_SECRET in its environment. SETUP_KEY is no longer required. Ensure Render deploys the new commit before opening access. If auto-deploy is disabled, deploy the latest commit manually. Check /healthz, sign in to the existing shop and verify inventory. Existing users are grouped into Original workspace. Previous sessions require a fresh login. Check a second account in an incognito window before sharing the URL. A rollback to the old app requires restoring the matching pre-upgrade database backup.

## If the original owner forgot the password

After a successful upgrade, only a trusted database operator should use this command. Verify the account owner's identity first. Use a private terminal with .env pointing to the same Neon database as Render. For local PGlite stop the local app before using this command.

```powershell
node --env-file-if-exists=.env recover.js
```

Enter the account email at the prompt. The command revokes old sessions and prints a private single-use recovery code. Use it with Forgot password? on the matching site. Never send the code in chat or show it in screenshots. Save the replacement code in a password manager. Do not run this command as a Render build or start command.
