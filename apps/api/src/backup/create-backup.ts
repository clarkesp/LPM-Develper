import fs from "node:fs";
import path from "node:path";
import { findRepoRoot, getPgliteClient, isPgliteMode } from "../database";

/**
 * Local backups of the PGlite database. dumpDataDir() runs inside the API
 * process, so it's consistent while the app is running (copying ./data isn't).
 *
 *   LPM_BACKUP_DIR   default ./backups (relative to the repo root)
 *   LPM_BACKUP_KEEP  how many to keep, default 14
 */
export function backupDir(): string {
  return path.resolve(
    findRepoRoot(),
    process.env.LPM_BACKUP_DIR || "./backups",
  );
}

const FILE_RE = /^lpm-\d{4}-\d{2}-\d{2}-\d{4}\.tar\.gz$/;

function listBackups(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => FILE_RE.test(f))
    .sort();
}

export async function createBackup(): Promise<string | null> {
  if (!isPgliteMode()) return null;
  const dir = backupDir();
  fs.mkdirSync(dir, { recursive: true });
  const blob = await getPgliteClient().dumpDataDir("gzip");
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const file = path.join(dir, `lpm-${stamp}.tar.gz`);
  fs.writeFileSync(file, Buffer.from(await blob.arrayBuffer()));

  const keep = Math.max(1, Number(process.env.LPM_BACKUP_KEEP) || 14);
  const all = listBackups(dir);
  for (const old of all.slice(0, Math.max(0, all.length - keep))) {
    fs.rmSync(path.join(dir, old));
  }
  return file;
}

/** Daily backup: only runs if there isn't one from today yet. */
export async function backupIfNoneToday(): Promise<void> {
  if (!isPgliteMode()) return;
  const d = new Date();
  const today = `lpm-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-`;
  if (listBackups(backupDir()).some((f) => f.startsWith(today))) return;
  const file = await createBackup();
  if (file) console.log(`💾 Backup written: ${file}`);
}
