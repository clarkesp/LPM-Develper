# Contributing to LPM-Develper

Thanks for helping. LPM is a local, single-user project manager that AI agents can drive. Keep changes in that spirit: simple to run, nothing that needs a cloud service.

## Setup

```bash
bun install
cp .env.sample .env        # set AUTH_SECRET and DEV_LOGIN_PASSWORD
printf 'VITE_API_URL=http://localhost:1337\nVITE_DEV_LOGIN=true\n' > apps/web/.env.local
bun run dev                # API :1337, web :5173, data in ./data
```

Use **Bun only**. Don't commit `package-lock.json`, `pnpm-lock.yaml` or `yarn.lock`.

## Before opening a pull request

```bash
bun run typecheck
bun run test
```

- Keep pull requests small and focused, one change per PR.
- Database changes: edit `apps/api/src/database/schema.ts`, generate a migration with `bun --filter @kaneo/api db:generate`, and check it runs on a fresh `./data` (delete the folder and start the app).
- Never commit `.env`, `apps/web/.env.local` or `./data/`.
- `AGENTS.md` has the code conventions inherited from Kaneo (small modules, thin handlers, Zod schemas, i18n keys).

## Ideas and bugs

Open an issue at https://github.com/clarkesp/LPM-Develper/issues.
