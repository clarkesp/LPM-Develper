<div align="center">

# LPM – Local Project Manager

**A local-first, self-hosted kanban board and project manager that your AI coding assistant can update while it works.**

Runs on your own machine with one command. No cloud account, no Docker, no database server.
Built for solo developers and indie hackers who juggle many projects and want Claude Code, Cursor, Windsurf, Copilot or any MCP-capable AI agent to keep the board up to date.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Bun](https://img.shields.io/badge/runtime-Bun-black?logo=bun)](https://bun.sh)
[![PGlite](https://img.shields.io/badge/database-PGlite%20(Postgres)-336791?logo=postgresql&logoColor=white)](https://pglite.dev)
[![MCP](https://img.shields.io/badge/AI-MCP%20server-8A2BE2)](#mcp-server-for-ai-agents)
[![Fork of Kaneo](https://img.shields.io/badge/fork%20of-Kaneo-orange)](https://github.com/usekaneo/kaneo)

[Quick start](#quick-start) · [Features](#features) · [AI agents](#let-your-ai-manage-the-board) · [CLI](#the-lpm-cli) · [MCP](#mcp-server-for-ai-agents) · [FAQ](#faq)

</div>

---

## What is LPM?

LPM (Local Project Manager) is an open-source project management app that lives on **your** computer. You get kanban boards, a backlog, list view, calendar and Gantt timeline in the browser at `http://localhost:5173`. Your AI coding assistant gets an API, a command-line tool and an MCP server, so it can create tasks, move cards and write notes as it works through your code.

It's a stripped-down fork of [Kaneo](https://github.com/usekaneo/kaneo), the fast, open-source, self-hosted project manager, reshaped for **one developer on one machine**:

- **Local-first and private.** Everything is stored in a folder on your disk (`./data`), using [PGlite](https://pglite.dev): real PostgreSQL compiled to WebAssembly, running inside the app. Nothing leaves your machine.
- **Zero setup.** No Postgres install, no Docker, no Redis, no sign-up. `bun install` and `bun run dev`.
- **No login screen.** Dev login signs you in automatically on localhost, and AI agents and scripts sign in with one `curl` call.
- **AI-native.** It has an MCP server with 40+ tools, the `lpm` CLI, and a drop-in guide ([`docs/LPM.md`](docs/LPM.md)) that teaches any AI agent how to find and update the board for the folder it's working in.
- **One folder, one project.** Each project folder on disk maps to a board with the same name, and the AI only touches the board for the folder it's in.

> **Why?** If you have dozens of side projects, client repos and experiments, it's hard to remember what's done and what's next in each one. Hosted tools like Jira, Linear, Trello or Notion are built for teams and live in the cloud. LPM is built for one person, works offline, and lets your AI pair-programmer do the bookkeeping.

## Features

### Boards and views
- **Kanban board** with drag and drop, and columns for to-do, in progress, in review and done
- **List view**, **backlog**, **calendar view** and **Gantt chart / timeline**
- **Live updates.** Changes made by your AI or the CLI appear in the browser instantly over WebSockets.
- Command palette, keyboard shortcuts, search, and light and dark themes
- Interface in 21 languages

### Tasks
- Priorities, due dates, recurring tasks, labels and assignees
- Rich-text descriptions, comments and an activity history
- **Custom fields**, **time tracking** and **task relations**
- Ticket IDs per project (e.g. `API-42`), bulk edit and duplicate

### Developer workflow
- **Local folder and git status** in every project header: branch, uncommitted changes, last commit, and an **"Open in VS Code / Cursor / Windsurf / Zed"** button
- **GitHub, GitLab and Gitea integrations.** Link issues and pull requests to tasks, and move cards automatically with workflow rules (e.g. "PR merged → done").
- **Generic webhooks** for your own scripts and automations
- **iCal calendar feed** so due dates show up in your calendar app
- **Import** from Trello, Jira, Linear, Plane, Planka and Kaneo
- REST API with an **OpenAPI** spec (`/api/openapi`) and API keys

### Local and safe by default
- Listens on **127.0.0.1 only**, so other devices on your network can't reach it
- **Automatic daily backups**: compressed snapshots in `./backups`, keeping the last 14
- One-command **restore**
- Runs in the background as a **systemd user service** that starts on login
- No telemetry, no analytics, no external services required

## Quick start

**Requirements:** [Bun](https://bun.sh) 1.4+ and Node.js 24.15+. The API runs on Node by default, or on Bun (see below).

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
| Health check | `GET http://localhost:1337/api/health` |
| Database | `./data/` |
| Backups | `./backups/` |

### Keep it running in the background (Linux)

`bun run dev` stops when you close the terminal. To run LPM all the time as a systemd user service (it starts on login and restarts if it crashes):

```bash
bun run service install     # build, start, enable on login
bun run service status      # is it running?
bun run service logs        # follow logs
bun run service restart     # rebuild + restart after pulling changes
bun run service uninstall
```

The service runs the production build (`bun run build && bun run start`).

### Run the API on Bun (optional)

The API also runs directly on Bun with no build step:

```bash
bun run --filter @kaneo/api start:bun
```

Sign-in, tasks, live updates and backups all work on Bun. Node stays the default because the test suites run on it. Set `PORT` to run a second copy on another port.

## Let your AI manage the board

LPM is designed so that the AI assistant in your editor keeps the board up to date for you. That works with Claude Code, Cursor, Windsurf, GitHub Copilot, Zed, Cline, Aider, Codex, or anything else that can run a shell command or speak MCP.

1. Copy [`docs/LPM.md`](docs/LPM.md) into a project (for example into `zbox/LPM.md` or the project root), and edit the paths at the top to match your machine.
2. Add one line to that project's `CLAUDE.md`, `AGENTS.md`, `.cursorrules` or equivalent:

   ```
   This project is tracked in LPM. Read LPM.md and keep this project's board up to date as you work.
   ```

From then on, the AI:

- matches the project's folder name to an LPM project, and **creates the board if it doesn't exist yet**
- **adds tasks** for work it discovers, **moves cards** to in progress, in review and done as it works, and writes notes in task descriptions
- **only touches the board for the folder it's working in**, never your other projects
- always goes through the API, never the database files, so changes appear live in your browser

You keep watching and editing the same board in the browser.

## The `lpm` CLI

A small, dependency-free command-line client (Bun) for you and your AI agents. It acts on the project named after the current folder (its git root).

```bash
bun run cli:install            # puts `lpm` in ~/.local/bin (or: bun link)
cd ~/code/my-project
lpm init                       # find or create the "my-project" board
lpm add "Fix login" -p high    # add a task
lpm status                     # numbered tasks per column
lpm start 1                    # move to in progress
lpm done 1                     # move to done
```

| Command | What it does |
| --- | --- |
| `lpm init` | Find or create this folder's project |
| `lpm status [--all]` | Show the board (done tasks hidden unless `--all`) |
| `lpm add "title" [-p high] [-s in-progress] [-d "notes"] [--due 2026-12-20]` | Add a task |
| `lpm start <n>` / `lpm review <n>` / `lpm done <n> [n...]` | Move tasks between columns |
| `lpm move <n> <status>` | Move to any column |
| `lpm edit <n> [--title ...] [-p low] [-d ...] [--due ...\|none]` | Change a task |
| `lpm show <n>` / `lpm rm <n>` | Show or delete a task |
| `lpm projects` | All projects with progress |
| `lpm open` | Print this project's board URL |
| `lpm import <folder> [--dry-run] [--skip a,b]` | Create one project per subfolder, e.g. your whole `~/code` |
| `lpm backup` | Write a database backup now |
| `lpm mcp` / `lpm mcp install` | Set up the MCP server for your IDE |

Environment overrides: `LPM_URL`, `LPM_WORKSPACE`, `LPM_PROJECT`, `LPM_API_KEY`.

## MCP server for AI agents

`packages/mcp` is a [Model Context Protocol](https://modelcontextprotocol.io) server that gives AI agents structured access to your boards. It has 40+ tools, including:

- **Projects and workspaces:** `list_workspaces`, `list_projects`, `get_project`, `create_project`, `update_project`, `list_project_columns`
- **Tasks:** `list_tasks`, `get_task`, `get_task_by_ticket_id`, `create_task`, `update_task`, `update_task_status`, `move_task`, `duplicate_task`, `delete_task`, `update_task_due_date`, `update_task_recurrence`, `update_task_assignee`
- **Labels and custom fields:** `create_label`, `attach_label_to_task`, `list_project_custom_fields`, `set_task_custom_field_value`
- **Comments, relations and time:** `create_task_comment`, `create_task_relation`, `create_time_entry`, `list_task_activity`
- **Search and notifications:** `search`, `list_notifications`, `whoami`

```bash
lpm mcp install   # creates an API key and registers "lpm" with Claude Code (user scope)
lpm mcp           # prints a config block for Cursor, Windsurf, Claude Desktop, VS Code, etc.
```

Revoke keys any time in LPM → Settings → Account → Developer.

### Raw API access

```bash
curl -s -c /tmp/lpm.jar "http://localhost:1337/api/dev/login?json=1"   # session cookie
curl -s -b /tmp/lpm.jar http://localhost:1337/api/workspace             # any endpoint with -b
curl -s -H "x-api-key: $LPM_API_KEY" http://localhost:1337/api/project  # or use an API key
```

## Project folders and git

Set `LPM_PROJECT_ROOTS` in `.env` to the folders that hold your projects (colon-separated). Each project's header then shows its local folder, git branch, uncommitted changes and last commit, plus an "open in editor" button (`LPM_EDITOR`: `vscode`, `cursor`, `windsurf` or `zed`). A project matches a folder by name, the same rule the `lpm` CLI uses.

## Data, backups and restore

- Everything is stored in `./data/` (PGlite, i.e. PostgreSQL in WebAssembly).
- **Automatic backups:** LPM writes a compressed snapshot to `./backups/` when it starts and once a day, keeping the last 14 (`LPM_BACKUP_KEEP`, `LPM_BACKUP_DIR`). `lpm backup` makes one right now.
- **Restore:** stop LPM, then `bun run restore backups/lpm-YYYY-MM-DD-HHMM.tar.gz`. The current `./data` is kept as `data.before-restore-*`.
- Don't open or edit `./data/` while the app is running: PGlite allows only one process. Use the app, the CLI or the API.
- **Prefer a normal Postgres server?** Remove `PGLITE_DIR` from `.env` and set `DATABASE_URL`. The schema and migrations are the same.

## Configuration

All settings live in the root `.env` (see [`.env.sample`](.env.sample)).

| Variable | Default | Purpose |
| --- | --- | --- |
| `PGLITE_DIR` | `./data` | Local database folder. Remove to use `DATABASE_URL` instead. |
| `AUTH_SECRET` | none (required) | Session secret: `openssl rand -hex 32` |
| `DEV_LOGIN` | `true` | Automatic sign-in on localhost |
| `DEV_LOGIN_EMAIL` / `DEV_LOGIN_PASSWORD` / `DEV_LOGIN_NAME` | | The single local account |
| `LPM_HOST` | `127.0.0.1` | Listen address (API and web) |
| `PORT` | `1337` | API port |
| `LPM_PROJECT_ROOTS` | | Folders containing your project folders |
| `LPM_EDITOR` | `vscode` | Editor for "open in editor" links |
| `LPM_BACKUP_DIR` / `LPM_BACKUP_KEEP` | `./backups` / `14` | Backup location and retention |
| `DATABASE_URL` | | Use an external PostgreSQL server instead of PGlite |

Optional extras such as SMTP email, S3 file storage, GitHub/GitLab/Gitea apps and Redis are configured the same way as in Kaneo.

## LPM compared with hosted project managers

| | LPM | Typical cloud PM tool |
| --- | --- | --- |
| Where your data lives | A folder on your disk | Vendor's servers |
| Works offline | Yes | Usually no |
| Account / sign-up | None | Required |
| Cost | Free, MIT | Often a per-seat subscription |
| AI agent access | MCP server, CLI and REST API on localhost | Varies; often cloud API keys |
| Setup | `bun install && bun run dev` | Sign up, invite, configure |
| Built for | One developer, many projects | Teams |

## FAQ

**Is LPM a Jira, Linear or Trello alternative?**
For a solo developer, yes: boards, backlog, calendar, Gantt, labels, custom fields and time tracking, running locally. It isn't trying to replace team tools for large organisations.

**Does it work offline?**
Yes. Everything runs on your machine and nothing needs the internet. Integrations like GitHub need a connection only when you use them.

**Do I need Docker or PostgreSQL?**
No. The database is PGlite, Postgres compiled to WebAssembly, stored in `./data`. If you'd rather use a real Postgres server, set `DATABASE_URL`.

**Which AI assistants work with it?**
Any that can run shell commands (via the `lpm` CLI or `curl`) or connect to an MCP server: Claude Code, Cursor, Windsurf, GitHub Copilot in VS Code, Zed, Cline, Continue, Aider, Codex and others.

**Can I expose it on my network or the internet?**
It listens on `127.0.0.1` by design. Dev login signs in anyone who can reach it, so **don't expose an instance with `DEV_LOGIN=true`**. LPM is meant to stay local. See [SECURITY.md](SECURITY.md).

**How is this different from Kaneo?**
Kaneo is a self-hosted project manager for teams, typically run with Docker and PostgreSQL. LPM keeps Kaneo's boards and live updates. It adds PGlite storage, dev login, the `lpm` CLI, the AI drop-in guide, local folder and git info, backups and a background service. It removes cloud billing, analytics, error reporting, chat integrations, the mobile app and the deployment tooling.

**Which platforms are supported?**
Anywhere Bun and Node run. The background service script is for Linux (systemd). On macOS and Windows, use `bun run dev` or your own process manager.

## Project layout

```
apps/api        Hono API: database (Drizzle + PGlite), auth, realtime, integrations
apps/web        React app (Vite, TanStack Router/Query, Tailwind)
packages/*      Shared libraries: permissions, editor, email templates, MCP server, plugin SDK
plugins/gantt   Built-in Gantt / timeline plugin
cli/lpm.ts      The lpm command-line client (Bun, no dependencies)
docs/LPM.md     Drop-in guide for AI agents
scripts/        Background service and helper scripts
```

**Tech stack:** TypeScript, Bun, Hono, React, Vite, TanStack Router and Query, Tailwind CSS, Drizzle ORM, PGlite / PostgreSQL, Better Auth, WebSockets, Model Context Protocol.

## Contributing

Ideas, issues and pull requests are welcome, especially around AI-agent workflows, the CLI and local-first features. See [CONTRIBUTING.md](CONTRIBUTING.md). Bun only, please: no pnpm, npm or yarn.

## License

[MIT](LICENSE). Based on [Kaneo](https://github.com/usekaneo/kaneo) by Andrej Acevski and contributors, also MIT.

---

<sub>Keywords: local project manager, self-hosted kanban board, offline project management, local-first task manager, AI project manager, MCP server, Model Context Protocol, Claude Code, Cursor, Windsurf, GitHub Copilot, AI coding agent, developer task tracker, solo developer, indie hacker, PGlite, Bun, open-source Jira alternative, Trello alternative, Linear alternative, Kaneo fork.</sub>
