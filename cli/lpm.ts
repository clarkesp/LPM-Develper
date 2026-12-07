#!/usr/bin/env bun
/**
 * lpm – command-line client for LPM (Local Project Manager).
 *
 * Works on the project for the folder you're in: the project's name in LPM is
 * the git repository's folder name (or the current folder if not in git).
 * No dependencies; run with Bun.
 *
 * Config (env):
 *   LPM_URL        API base, default http://localhost:1337
 *   LPM_WORKSPACE  workspace name, default: your only/first workspace
 *   LPM_PROJECT    override the project name
 *   LPM_API_KEY    use an API key instead of dev login
 */
import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const API = `${(process.env.LPM_URL || "http://localhost:1337").replace(/\/$/, "")}/api`;
const tty = process.stdout.isTTY;
const paint = (code: number) => (s: string) =>
  tty ? `\x1b[${code}m${s}\x1b[0m` : s;
const c = {
  dim: paint(2),
  bold: paint(1),
  red: paint(31),
  green: paint(32),
  yellow: paint(33),
  blue: paint(34),
  cyan: paint(36),
  magenta: paint(35),
};

type Task = {
  id: string;
  number: number;
  title: string;
  status: string;
  priority: string;
  description?: string | null;
  dueDate?: string | null;
  startDate?: string | null;
};
type Column = { id: string; name: string; isFinal?: boolean; tasks: Task[] };
type Project = { id: string; name: string; slug: string; workspaceId: string };

class LpmError extends Error {}
const fail = (msg: string): never => {
  throw new LpmError(msg);
};

// ---------- http ----------
let cookie = "";
async function login() {
  if (process.env.LPM_API_KEY || cookie) return;
  let res: Response;
  try {
    res = await fetch(`${API}/dev/login?json=1`);
  } catch {
    fail(
      `LPM isn't running at ${API}.\n  Start it: bun run service start   (or: bun run dev in the LPM-Develper folder)`,
    );
  }
  if (!res!.ok)
    fail(
      `Dev login failed (${res!.status}). Is DEV_LOGIN=true in LPM's .env? Otherwise set LPM_API_KEY.`,
    );
  cookie = res!.headers
    .getSetCookie()
    .map((s) => s.split(";")[0])
    .join("; ");
}

async function api<T>(
  method: string,
  route: string,
  body?: unknown,
): Promise<T> {
  await login();
  const headers: Record<string, string> = {};
  if (process.env.LPM_API_KEY) headers["x-api-key"] = process.env.LPM_API_KEY;
  else headers.cookie = cookie;
  if (body !== undefined) {
    headers["content-type"] = "application/json";
    headers.origin = "http://localhost:5173";
  }
  const res = await fetch(`${API}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok)
    fail(
      `${method} ${route} → ${res.status}: ${data?.message || data?.error || text}`,
    );
  return data as T;
}

// ---------- lookup ----------
function folderName(): string {
  if (process.env.LPM_PROJECT) return process.env.LPM_PROJECT;
  try {
    const top = execSync("git rev-parse --show-toplevel", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    if (top) return path.basename(top);
  } catch {}
  return path.basename(process.cwd());
}

async function workspaceId(create = false): Promise<string> {
  const list = await api<{ id: string; name: string }[]>("GET", "/workspace");
  const want = process.env.LPM_WORKSPACE;
  const ws = want ? list.find((w) => w.name === want) : list[0];
  if (ws) return ws.id;
  if (!create)
    fail(
      want
        ? `No workspace named "${want}".`
        : "No workspace yet. Run: lpm init",
    );
  const name = want || "My Projects";
  await api("POST", "/auth/organization/create", {
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  });
  return workspaceId(false);
}

async function findProject(name = folderName()): Promise<Project | undefined> {
  const ws = await workspaceId();
  const list = await api<Project[]>("GET", `/project?workspaceId=${ws}`);
  return list.find((p) => p.name === name);
}

async function currentProject(): Promise<Project> {
  const name = folderName();
  return (
    (await findProject(name)) ??
    fail(`No LPM project named "${name}". Create it with: lpm init`)
  );
}

async function board(p: Project) {
  const r = await api<{ data: { columns: Column[]; plannedTasks?: Task[] } }>(
    "GET",
    `/task/tasks/${p.id}`,
  );
  return r.data;
}

async function taskByNumber(p: Project, n: number): Promise<Task> {
  const b = await board(p);
  const all = [
    ...b.columns.flatMap((col) => col.tasks),
    ...(b.plannedTasks ?? []),
  ];
  return (
    all.find((t) => t.number === n) ??
    fail(`No task #${n} in ${p.name}. See: lpm status --all`)
  );
}

// ---------- output ----------
const PRIO: Record<string, (s: string) => string> = {
  urgent: c.red,
  high: c.yellow,
  medium: c.blue,
  low: c.dim,
  "no-priority": c.dim,
};
const fmtDate = (d?: string | null) =>
  d
    ? new Date(d).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

function line(t: Task) {
  const prio = (PRIO[t.priority] ?? c.dim)(t.priority.padEnd(6).slice(0, 6));
  const due = t.dueDate ? c.dim(`  due ${fmtDate(t.dueDate)}`) : "";
  return `  ${c.dim(`#${String(t.number).padStart(3)}`)}  ${prio}  ${t.title}${due}`;
}

async function printStatus(p: Project, all: boolean) {
  const b = await board(p);
  const total = b.columns.reduce((n, col) => n + col.tasks.length, 0);
  const done = b.columns
    .filter((col) => col.isFinal || col.id === "done")
    .reduce((n, col) => n + col.tasks.length, 0);
  console.log(
    `${c.bold(p.name)}  ${c.dim(`${done}/${total} done`)}  ${c.dim(`http://localhost:5173/dashboard/workspace/${p.workspaceId}/project/${p.id}/board`)}`,
  );
  for (const col of b.columns) {
    const isDone = col.isFinal || col.id === "done";
    console.log(
      `\n${c.bold(col.name)} ${c.dim(`(${col.tasks.length})`)}  ${c.dim(col.id)}`,
    );
    if (isDone && !all && col.tasks.length) {
      console.log(c.dim("  … hidden, use --all"));
      continue;
    }
    for (const t of col.tasks) console.log(line(t));
  }
  if (b.plannedTasks?.length) {
    console.log(
      `\n${c.bold("Backlog")} ${c.dim(`(${b.plannedTasks.length})`)}`,
    );
    for (const t of b.plannedTasks) console.log(line(t));
  }
}

// ---------- args ----------
function parseArgs(argv: string[]) {
  const flags: Record<string, string | true> = {};
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const m = a.match(/^--?([a-z-]+)(?:=(.*))?$/);
    if (!m) rest.push(a);
    else if (m[2] !== undefined) flags[m[1]] = m[2];
    else if (
      argv[i + 1] &&
      !argv[i + 1].startsWith("-") &&
      [
        "p",
        "priority",
        "s",
        "status",
        "d",
        "desc",
        "description",
        "due",
        "title",
        "t",
        "skip",
      ].includes(m[1])
    )
      flags[m[1]] = argv[++i];
    else flags[m[1]] = true;
  }
  return { flags, rest };
}

const PRIORITIES = ["no-priority", "low", "medium", "high", "urgent"];
const toPriority = (v: unknown) => {
  if (v === undefined) return undefined;
  const p = String(v) === "none" ? "no-priority" : String(v);
  return PRIORITIES.includes(p)
    ? p
    : fail(`Priority must be one of: ${PRIORITIES.join(", ")}`);
};
const toDate = (v: unknown) => {
  if (v === undefined) return undefined;
  const s = String(v);
  if (s === "none") return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00` : s);
  return Number.isNaN(d.getTime())
    ? fail(`Bad date: ${s} (use YYYY-MM-DD)`)
    : d.toISOString();
};
const nums = (xs: string[]) => {
  const ns = xs.map(Number);
  if (!ns.length || ns.some((n) => !Number.isInteger(n) || n < 1))
    fail("Give task number(s), e.g. lpm done 3 4");
  return ns;
};

const HELP = `${c.bold("lpm")} – LPM from the terminal. Acts on the project named after this folder (git root).

  lpm init                       find or create this folder's project
  lpm status [--all]             board for this project (done hidden unless --all)
  lpm add "title" [-p high] [-s in-progress] [-d "notes"] [--due 2026-12-20]
  lpm start <n>                  move to in-progress
  lpm review <n>                 move to in-review
  lpm done <n> [n...]            move to done
  lpm move <n> <status>          any column (to-do, in-progress, in-review, done)
  lpm edit <n> [--title "..."] [-p low] [-d "notes"] [--due 2026-12-20|none]
  lpm show <n>                   full task with description
  lpm rm <n>                     delete a task
  lpm projects                   all projects with progress
  lpm open                       print this project's board URL
  lpm import <folder> [--dry-run] [--skip a,b]
                                 create a project for every subfolder that has none
  lpm backup                     write a database backup now (./backups)
  lpm mcp                        create an API key + print MCP config for any IDE
  lpm mcp install                same, and register it with Claude Code (user scope)

  Priorities: no-priority, low, medium, high, urgent
  Env: LPM_URL, LPM_WORKSPACE, LPM_PROJECT, LPM_API_KEY`;

// ---------- commands ----------
async function main(argv: string[]) {
  const [cmd = "status", ...args] = argv;
  const { flags, rest } = parseArgs(args);

  switch (cmd) {
    case "help":
    case "-h":
    case "--help":
      return console.log(HELP);

    case "init": {
      const name = folderName();
      const existing = await findProject(name).catch(() => undefined);
      if (existing)
        return (
          console.log(`${c.green("✓")} ${name} is already tracked`),
          printStatus(existing, false)
        );
      const ws = await workspaceId(true);
      const base =
        name
          .replace(/[^a-zA-Z0-9]/g, "")
          .toUpperCase()
          .slice(0, 6) || "PRJ";
      for (const key of [
        base,
        `${base}2`,
        `${base}3`,
        `${base}4`,
        `${base}5`,
      ]) {
        try {
          const p = await api<Project>("POST", "/project", {
            name,
            workspaceId: ws,
            icon: "Layout",
            slug: key,
          });
          console.log(
            `${c.green("✓")} created project ${c.bold(name)} (key ${key})`,
          );
          return flags.quiet ? undefined : printStatus(p, false);
        } catch (e) {
          if (!String((e as Error).message).includes("409")) throw e;
        }
      }
      return fail(
        "Couldn't find a free project key; create it in the web app.",
      );
    }

    case "status":
    case "s":
      return printStatus(await currentProject(), Boolean(flags.all || flags.a));

    case "add":
    case "a": {
      const title = rest.join(" ").trim() || fail('Usage: lpm add "title"');
      const p = await currentProject();
      const t = await api<Task>("POST", `/task/${p.id}`, {
        title,
        description: String(flags.d ?? flags.desc ?? flags.description ?? ""),
        priority: toPriority(flags.p ?? flags.priority) ?? "medium",
        status: String(flags.s ?? flags.status ?? "to-do"),
        ...(flags.due ? { dueDate: toDate(flags.due) } : {}),
      });
      return console.log(
        `${c.green("✓")} added`,
        line(t).trim(),
        c.dim(`[${t.status}]`),
      );
    }

    case "start":
    case "review":
    case "done":
    case "d":
    case "todo":
    case "move":
    case "mv": {
      const status =
        {
          start: "in-progress",
          review: "in-review",
          done: "done",
          d: "done",
          todo: "to-do",
        }[cmd] ??
        rest.pop() ??
        fail("Usage: lpm move <n> <status>");
      const p = await currentProject();
      for (const n of nums(rest)) {
        const t = await taskByNumber(p, n);
        await api("PUT", `/task/status/${t.id}`, { status });
        console.log(`${c.green("✓")} #${n} ${t.title} ${c.dim("→")} ${status}`);
      }
      return;
    }

    case "edit": {
      const [n] = nums(rest.slice(0, 1));
      const p = await currentProject();
      const t = await taskByNumber(p, n);
      const patch: Record<string, unknown> = {};
      if (flags.title ?? flags.t) patch.title = String(flags.title ?? flags.t);
      if (flags.p ?? flags.priority)
        patch.priority = toPriority(flags.p ?? flags.priority);
      if (flags.d ?? flags.desc ?? flags.description)
        patch.description = String(flags.d ?? flags.desc ?? flags.description);
      if (flags.due) patch.dueDate = toDate(flags.due);
      if (flags.s ?? flags.status)
        patch.status = String(flags.s ?? flags.status);
      if (!Object.keys(patch).length)
        fail('Nothing to change. e.g. lpm edit 3 -p high --title "New title"');
      const u = await api<Task>("PATCH", `/task/${t.id}`, patch);
      return console.log(
        `${c.green("✓")} updated`,
        line(u).trim(),
        c.dim(`[${u.status}]`),
      );
    }

    case "show": {
      const [n] = nums(rest.slice(0, 1));
      const t = await api<Task>(
        "GET",
        `/task/${(await taskByNumber(await currentProject(), n)).id}`,
      );
      console.log(
        `${c.bold(`#${t.number} ${t.title}`)}\n${c.dim(`status ${t.status} · priority ${t.priority}${t.dueDate ? ` · due ${fmtDate(t.dueDate)}` : ""}`)}\n`,
      );
      return console.log(t.description || c.dim("(no description)"));
    }

    case "rm": {
      const [n] = nums(rest.slice(0, 1));
      const t = await taskByNumber(await currentProject(), n);
      await api("DELETE", `/task/${t.id}`);
      return console.log(`${c.green("✓")} deleted #${n} ${t.title}`);
    }

    case "projects":
    case "ls": {
      const ws = await workspaceId();
      const list = await api<
        (Project & {
          statistics?: { completionPercentage: number; totalTasks: number };
        })[]
      >("GET", `/project?workspaceId=${ws}`);
      const here = folderName();
      for (const p of list) {
        const s = p.statistics;
        const mark = p.name === here ? c.green("▶") : " ";
        console.log(
          `${mark} ${p.name.padEnd(32)} ${c.dim(p.slug.padEnd(8))} ${s ? `${String(s.completionPercentage).padStart(3)}%  ${s.totalTasks} tasks` : ""}`,
        );
      }
      return;
    }

    case "open": {
      const p = await currentProject();
      return console.log(
        `http://localhost:5173/dashboard/workspace/${p.workspaceId}/project/${p.id}/board`,
      );
    }

    case "import": {
      const root = path.resolve(
        rest[0] ??
          fail(
            "Usage: lpm import <folder-of-projects> [--dry-run] [--skip a,b]",
          ),
      );
      if (!fs.existsSync(root) || !fs.statSync(root).isDirectory())
        fail(`Not a folder: ${root}`);
      const skip = new Set(
        String(flags.skip ?? "")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      );
      const dirs = fs
        .readdirSync(root, { withFileTypes: true })
        .filter(
          (e) =>
            e.isDirectory() && !e.name.startsWith(".") && !skip.has(e.name),
        )
        .map((e) => e.name)
        .sort();
      const ws = await workspaceId(!flags["dry-run"]).catch(() => "");
      const existing = new Set(
        ws
          ? (await api<Project[]>("GET", `/project?workspaceId=${ws}`)).map(
              (p) => p.name,
            )
          : [],
      );
      const todo = dirs.filter((d) => !existing.has(d));
      console.log(
        `${dirs.length} folders in ${root}: ${dirs.length - todo.length} already tracked, ${todo.length} new.`,
      );
      if (flags["dry-run"]) {
        for (const d of todo) console.log(`  ${c.cyan("+")} ${d}`);
        return console.log(
          c.dim("\nDry run. Nothing created. Remove --dry-run to create them."),
        );
      }
      for (const d of todo) {
        process.env.LPM_PROJECT = d;
        await main(["init", "--quiet"]);
      }
      delete process.env.LPM_PROJECT;
      return;
    }

    case "backup": {
      const r = await api<{ file: string }>("POST", "/local/backup", {});
      return console.log(`${c.green("✓")} backup written: ${r.file}`);
    }

    case "mcp":
      return mcp(rest[0] === "install");

    default:
      fail(`Unknown command "${cmd}". Run: lpm help`);
  }
}

// ---------- MCP ----------
async function mcp(install: boolean) {
  const repo = path.resolve(
    path.dirname(fs.realpathSync(process.argv[1])),
    "..",
  );
  const entry = path.join(repo, "packages/mcp/dist/index.js");
  if (!fs.existsSync(entry))
    fail(
      `MCP server not built (${entry}).\n  Run: cd ${repo} && bun run build:deps`,
    );
  const name = `lpm-mcp ${os.hostname()} ${new Date().toISOString().slice(0, 10)}`;
  const { key } = await api<{ key: string }>("POST", "/auth/api-key/create", {
    name,
  });
  const env = { KANEO_API_URL: API.replace(/\/api$/, ""), KANEO_API_KEY: key };
  const config = {
    mcpServers: { lpm: { command: "node", args: [entry], env } },
  };

  if (install) {
    try {
      execFileSync("claude", ["mcp", "remove", "lpm", "--scope", "user"], {
        stdio: "ignore",
      });
    } catch {}
    try {
      execFileSync(
        "claude",
        [
          "mcp",
          "add",
          "lpm",
          "--scope",
          "user",
          "-e",
          `KANEO_API_URL=${env.KANEO_API_URL}`,
          "-e",
          `KANEO_API_KEY=${key}`,
          "--",
          "node",
          entry,
        ],
        { stdio: "inherit" },
      );
      console.log(
        `${c.green("✓")} Claude Code now has the "lpm" MCP server (all projects). Restart Claude Code sessions to load it.`,
      );
      console.log(
        c.dim(
          `  Remove with: claude mcp remove lpm --scope user · Revoke the key in LPM → Settings → Account → Developer ("${name}")`,
        ),
      );
      return;
    } catch {
      console.log(
        c.yellow(
          "! Couldn't run `claude mcp add`. Is Claude Code installed? Use the config below instead.\n",
        ),
      );
    }
  }
  console.log(
    `API key "${name}" created. Add this to your IDE's MCP config (Cursor: ~/.cursor/mcp.json, Claude Desktop: claude_desktop_config.json):\n`,
  );
  console.log(JSON.stringify(config, null, 2));
  console.log(
    c.dim(
      `\nKeep the key private. Revoke it in LPM → Settings → Account → Developer.`,
    ),
  );
}

main(process.argv.slice(2)).catch((e) => {
  console.error(
    c.red("✗ ") + (e instanceof LpmError ? e.message : (e as Error).stack),
  );
  process.exit(1);
});
