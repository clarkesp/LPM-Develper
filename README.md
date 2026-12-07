# LPM-Develper

**LPM (Local Project Manager)** is a project board that runs on your own machine, for one person, and that the AI in your IDE can update while you work.

It's a stripped-down fork of [Kaneo](https://github.com/usekaneo/kaneo) (MIT), with the same boards, tasks and live updates. What's different:

- **No database server.** Data lives in a local folder (`./data`) using [PGlite](https://pglite.dev), which is Postgres running in-process. No Postgres, Neon or Supabase.
- **Bun only.** `bun install`, `bun run dev`.
- **Dev login.** Open the app and you're signed in. AI agents and scripts can sign in with one `curl` call. Localhost only.
- **Built for AI agents.** Drop [`docs/LPM.md`](docs/LPM.md) into any project and your IDE's AI knows how to find that project's board, create it if missing, and add or move tasks through the API.
- **Removed:** cloud, billing, the mobile app, the docs and marketing sites, the CLI, and Docker/Helm deployment.

## Quick start

Requirements: [Bun](https://bun.sh) 1.4+ and Node.js 24.15+ (the API runs on Node).

```bash
git clone https://github.com/clarkesp/LPM-Develper.git
cd LPM-Develper
bun install

cp .env.sample .env
# set AUTH_SECRET (openssl rand -hex 32) and DEV_LOGIN_PASSWORD in .env
printf 'VITE_API_URL=http://localhost:1337\nVITE_DEV_LOGIN=true\n' > apps/web/.env.local

bun run dev
```

Open **http://localhost:5173**. On first start the database is created in `./data` and you're signed in automatically.

| | |
| --- | --- |
| Web app | http://localhost:5173 |
| API | http://localhost:1337/api |
| API reference (OpenAPI) | `GET http://localhost:1337/api/openapi` (signed in) |
| Database | `./data/` |

## Let your IDE's AI manage the board

1. Copy [`docs/LPM.md`](docs/LPM.md) into a project, then edit the paths at the top to match your machine.
2. Add one line to that project's `CLAUDE.md` / `AGENTS.md`:

   ```
   This project is tracked in LPM. Read LPM.md and keep this project's board up to date as you work.
   ```

The AI matches the project folder's name to an LPM project, creates it if missing, and adds or moves tasks through the API while it works. Changes show up live in the browser.

For scripts:

```bash
curl -s -c /tmp/lpm.jar "http://localhost:1337/api/dev/login?json=1"   # session cookie
curl -s -b /tmp/lpm.jar http://localhost:1337/api/workspace             # any endpoint with -b
```

## Data

- Everything is stored in `./data/`. **Back up** by stopping the app and copying the folder.
- Don't open or edit `./data/` while the app is running: PGlite allows only one process. Use the app or the API.
- To use a real Postgres instead, remove `PGLITE_DIR` from `.env` and set `DATABASE_URL`.

## Security

Dev login signs in anyone who can reach `localhost`. **Don't expose an instance with `DEV_LOGIN=true` to a network.** See [SECURITY.md](SECURITY.md).

## Project layout

- `apps/api`: Hono API, database (Drizzle and PGlite), auth, realtime
- `apps/web`: React app
- `packages/*`: shared libraries (permissions, editor, email templates, MCP server, plugin SDK)
- `plugins/gantt`: built-in Gantt plugin
- `docs/LPM.md`: the drop-in guide for AI agents

## Contributing

Ideas, issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Based on [Kaneo](https://github.com/usekaneo/kaneo) by Andrej Acevski and contributors, also MIT.
