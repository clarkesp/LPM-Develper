# LPM – Local Project Manager (read this first)

This project is tracked in **LPM**, my local project manager (a self-hosted copy of Kaneo).
AI assistants: use this file to find the project board for **this folder** and keep it up to date while you work.

## Where everything is

| What | Where |
| --- | --- |
| App (code) | `/path/to/LPM-Develper` |
| Web board (browser) | http://localhost:5173 |
| API | http://localhost:1337/api |
| API reference (all endpoints) | `curl -s http://localhost:1337/api/openapi` (after logging in, see below) |
| Database | `/path/to/LPM-Develper/data/` (PGlite) |
| All my projects | `/path/to/your/projects/<project-folder>` |
| Workspace in LPM | **My Projects** (change it to whatever you use) |

**Start the app** (if http://localhost:1337/api/health doesn't answer):

```bash
cd /path/to/LPM-Develper && bun run service start   # if installed as a background service
cd /path/to/LPM-Develper && bun run dev             # otherwise, in a terminal you keep open
```

Bun only. Never use pnpm, npm or yarn there.

## Rules for the AI

1. **One folder = one LPM project.** The project name in LPM is exactly this folder's name, e.g. `/path/to/your/projects/medusa-project` → LPM project `medusa-project`.
2. **Only touch the project that matches the folder you are working in.** Never change other projects.
3. If that project doesn't exist in LPM yet, **create it** (step 2 below).
4. **Always go through the API. Never edit the database files.** PGlite allows only one process at a time. Opening `data/` while the app runs can corrupt it, and direct edits skip the live updates in the browser.
5. Keep the board true:
   - New work you discover → add a task.
   - Start something → move it to `in-progress`.
   - Finish → move it to `done`.
   - Blocked or waiting on review → `in-review`, with a note in the description.
6. At the end of a session, make sure the board reflects what actually happened.

## Easiest: the `lpm` command

Run it from anywhere inside the project. It uses the git root's folder name as the project name.

```bash
lpm init                         # find or create this folder's project (run once)
lpm status                       # board with task numbers (add --all to see done)
lpm add "Fix checkout bug" -p high -d "notes (markdown ok)" --due 2026-12-20
lpm start 3                      # → in-progress
lpm review 3                     # → in-review
lpm done 3 4                     # → done
lpm edit 3 --title "New title" -p urgent --due none
lpm show 3                       # full description
lpm projects                     # every project with progress
```

If `lpm` isn't found, install it once: `cd /path/to/LPM-Develper && bun run cli:install`.

The curl recipes below do the same thing without the CLI.

## Even better: MCP tools

If the `lpm` MCP server is connected (check with `claude mcp list`), use its tools directly, e.g. `list_projects`, `create_project`, `list_tasks`, `create_task`, `update_task_status`, `move_task`, `update_task` and `create_task_comment`. The same rules apply: only touch this folder's project.

Set it up once with `lpm mcp install` (Claude Code), or `lpm mcp` to print a config for Cursor and other IDEs.

## How to update the board (copy-paste recipes)

Without the CLI: run these from the project's root folder (not a subfolder). They use `curl` and `python3` and nothing else.

### 1. Log in and find the workspace

```bash
LPM=http://localhost:1337/api
JAR=/tmp/lpm.jar
curl -sf -c $JAR "$LPM/dev/login?json=1" >/dev/null || echo "LPM not running: cd /path/to/LPM-Develper && bun run dev"
WS=$(curl -s -b $JAR $LPM/workspace | python3 -c "import json,sys; w=[x for x in json.load(sys.stdin) if x['name']=='My Projects']; print(w[0]['id'] if w else '')")
echo "workspace: $WS"
```

If `WS` is empty, create the workspace once:

```bash
curl -s -b $JAR -H 'content-type: application/json' -H 'Origin: http://localhost:5173' \
  -XPOST $LPM/auth/organization/create -d '{"name":"My Projects","slug":"my-projects"}' >/dev/null
```

Then run step 1 again.

### 2. Find (or create) this folder's project

```bash
NAME=$(basename "$PWD")
PID=$(curl -s -b $JAR "$LPM/project?workspaceId=$WS" | python3 -c "import json,sys; p=[x for x in json.load(sys.stdin) if x['name']=='$NAME']; print(p[0]['id'] if p else '')")
if [ -z "$PID" ]; then
  # Project key = ticket prefix, e.g. MEDUSA-12. Must be unique; add a number if taken.
  BASE=$(echo "$NAME" | tr -cd '[:alnum:]' | tr '[:lower:]' '[:upper:]' | cut -c1-6)
  for KEY in "$BASE" "${BASE}2" "${BASE}3" "${BASE}4"; do
    PID=$(curl -s -b $JAR -H 'content-type: application/json' -XPOST $LPM/project \
      -d "{\"name\":\"$NAME\",\"workspaceId\":\"$WS\",\"icon\":\"Layout\",\"slug\":\"$KEY\"}" \
      | python3 -c "import json,sys; print(json.load(sys.stdin).get('id',''))")
    [ -n "$PID" ] && break
  done
fi
echo "project $NAME: $PID"
```

### 3. See the board

```bash
curl -s -b $JAR "$LPM/task/tasks/$PID" | python3 -c "
import json,sys
for c in json.load(sys.stdin)['data']['columns']:
    print(f\"== {c['name']} ({len(c['tasks'])})\")
    for t in c['tasks']: print(f\"  {t['id']}  #{t['number']}  [{t['priority']}]  {t['title']}\")"
```

### 4. Add a task

```bash
curl -s -b $JAR -H 'content-type: application/json' -XPOST "$LPM/task/$PID" \
  -d '{"title":"Fix checkout bug","description":"Details here (markdown ok)","priority":"medium","status":"to-do"}' \
  | python3 -c "import json,sys; t=json.load(sys.stdin); print('created', t['id'], '#', t['number'])"
```

### 5. Move a task (change its column)

```bash
TID=<task id from step 3>
curl -s -b $JAR -H 'content-type: application/json' -XPUT "$LPM/task/status/$TID" -d '{"status":"in-progress"}' >/dev/null
```

### 6. Change other fields (any combination)

```bash
curl -s -b $JAR -H 'content-type: application/json' -XPATCH "$LPM/task/$TID" \
  -d '{"title":"New title","priority":"high","dueDate":"2026-12-20T00:00:00.000Z","description":"Updated notes"}' >/dev/null
```

### 7. Delete a task (only if it was a mistake; normally move it to `done`)

```bash
curl -s -b $JAR -XDELETE "$LPM/task/$TID" >/dev/null
```

### Allowed values

- **status** (columns): `to-do`, `in-progress`, `in-review`, `done`
- **priority**: `no-priority`, `low`, `medium`, `high`, `urgent`

For anything else (labels, due dates, subtasks/relations, comments), look it up in the API reference: `curl -s -b $JAR $LPM/openapi`.

## How to use the app yourself

- Open **http://localhost:5173**. You are signed in automatically (single-user dev login, localhost only).
- **Sidebar → Projects** lists every project. One per project folder.
- **Board:** drag cards between To Do → In Progress → In Review → Done. Click a card to edit its title, description, priority and due date.
- **+** at the top of a column adds a task. **Backlog** holds things for later.
- **My tasks** and **Home** show what's due across all projects.
- Changes made by the AI through the API show up live in the browser. No refresh needed.

## The database

- It lives in `/path/to/LPM-Develper/data/` (PGlite = Postgres stored as files, no server).
- **Don't edit it directly**, AI or human. Always use the app or the API.
- **Backups** happen automatically: one on startup and one daily into `backups/` (last 14 kept). `lpm backup` makes one now.
- **Restore:** stop the app, then run `bun run restore backups/<file>.tar.gz` in the LPM-Develper folder.
- **Start over:** stop the app, delete `data/`, start the app. It rebuilds empty.

## Add LPM to a project

The master copy of this file is `/path/to/LPM-Develper/docs/LPM.md`.

1. Copy it into the project:

   ```bash
   cp /path/to/LPM-Develper/docs/LPM.md /path/to/your/projects/<project-folder>/LPM.md
   ```

2. Add this line to the project's `CLAUDE.md` (and/or `AGENTS.md`), creating the file if needed:

   ```
   This project is tracked in LPM. Read LPM.md and keep this project's board up to date as you work.
   ```

The AI will then match the folder name to the LPM project, create it if missing, and keep it updated.
