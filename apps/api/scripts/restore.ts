/**
 * Restore the PGlite database from a backup made by LPM.
 *
 *   bun run restore backups/lpm-2026-12-07-1930.tar.gz
 *
 * The app must be stopped first. The current ./data is kept as
 * ./data.before-restore-<time> so nothing is lost.
 */
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

function repoRoot(): string {
  let dir = process.cwd();
  while (!fs.existsSync(path.join(dir, "bun.lock"))) {
    const parent = path.dirname(dir);
    if (parent === dir) return process.cwd();
    dir = parent;
  }
  return dir;
}

function envValue(root: string, key: string): string | undefined {
  if (process.env[key]) return process.env[key];
  const envFile = path.join(root, ".env");
  if (!fs.existsSync(envFile)) return undefined;
  const line = fs
    .readFileSync(envFile, "utf8")
    .split("\n")
    .find((l) => l.startsWith(`${key}=`));
  return line
    ?.slice(key.length + 1)
    .trim()
    .replace(/^["']|["']$/g, "");
}

async function main() {
  const root = repoRoot();
  const arg = process.argv[2];
  if (!arg) {
    const dir = path.join(root, "backups");
    const list = fs.existsSync(dir)
      ? fs
          .readdirSync(dir)
          .filter((f) => f.endsWith(".tar.gz"))
          .sort()
      : [];
    console.log("Usage: bun run restore <backup.tar.gz>\n\nAvailable backups:");
    for (const f of list) console.log(`  backups/${f}`);
    process.exit(1);
  }
  const file = path.resolve(process.cwd(), arg);
  if (!fs.existsSync(file)) throw new Error(`Backup not found: ${file}`);

  const apiUrl = envValue(root, "KANEO_API_URL") || "http://localhost:1337";
  const running = await fetch(`${apiUrl}/api/health`).then(
    (r) => r.ok,
    () => false,
  );
  if (running) {
    throw new Error(
      "LPM is running. Stop it first (bun run service stop, or Ctrl+C on bun run dev).",
    );
  }

  const pgliteDir = envValue(root, "PGLITE_DIR");
  if (!pgliteDir)
    throw new Error("PGLITE_DIR is not set in .env; nothing to restore into.");
  const dataDir = path.resolve(root, pgliteDir);

  if (fs.existsSync(dataDir)) {
    const kept = `${dataDir}.before-restore-${new Date().toISOString().replace(/[:.]/g, "-")}`;
    fs.renameSync(dataDir, kept);
    console.log(`Current data moved to ${kept}`);
  }

  const blob = new Blob([fs.readFileSync(file)]);
  const db = new PGlite(dataDir, { loadDataDir: blob });
  const { rows } = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM "user"`,
  );
  await db.close();
  console.log(
    `✓ Restored ${path.basename(file)} into ${dataDir} (${rows[0]?.n ?? 0} user(s)). Start LPM again.`,
  );
}

main().catch((e) => {
  console.error(`✗ ${(e as Error).message}`);
  process.exit(1);
});
