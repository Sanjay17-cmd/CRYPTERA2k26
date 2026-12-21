# Local installation

## 1. Install prerequisites

Install Node.js 20 or newer and npm. No global Wrangler installation is required.

```powershell
node --version
npm --version
```

## 2. Install dependencies

From the repository root:

```powershell
npm install
```

## 3. Configure local environment variables

```powershell
Copy-Item apps\api\.env.example apps\api\.dev.vars
```

Edit `apps/api/.dev.vars` and replace `BETTER_AUTH_SECRET` with a unique secret of at least 32 characters. Keep `.dev.vars` out of Git.

## 4. Initialize and seed local D1

```powershell
npm run db:migrate:local
npm run db:seed
```

## 5. Start local services

```powershell
npm run dev
```

- Web: `http://localhost:3000`
- API: `http://localhost:8787`
- Health check: `http://localhost:8787/api/health`
