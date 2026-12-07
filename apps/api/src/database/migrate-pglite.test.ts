import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { migratePgliteDatabase } from "./migrate-pglite";

type Migration = { tag: string; when: number; sql: string };

const folders: string[] = [];

function migrationsFolder(migrations: Migration[]): string {
  const dir = mkdtempSync(join(tmpdir(), "lpm-migrations-"));
  folders.push(dir);
  mkdirSync(join(dir, "meta"));
  writeFileSync(
    join(dir, "meta", "_journal.json"),
    JSON.stringify({
      version: "7",
      dialect: "postgresql",
      entries: migrations.map((m, idx) => ({
        idx,
        version: "7",
        when: m.when,
        tag: m.tag,
        breakpoints: true,
      })),
    }),
  );
  for (const m of migrations) writeFileSync(join(dir, `${m.tag}.sql`), m.sql);
  return dir;
}

async function appliedCount(client: PGlite): Promise<number> {
  const { rows } = await client.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM "drizzle"."__drizzle_migrations"`,
  );
  return rows[0]?.n ?? 0;
}

afterEach(() => {
  for (const dir of folders.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

describe("migratePgliteDatabase", () => {
  const first: Migration = {
    tag: "0000_first",
    when: 1000,
    // Several commands in one chunk: drizzle's own PGlite migrator rejects this.
    sql: `CREATE TABLE a (id int);
INSERT INTO a VALUES (1);
--> statement-breakpoint
CREATE TABLE b (id int);`,
  };
  const second: Migration = {
    tag: "0001_second",
    when: 2000,
    sql: "ALTER TABLE a ADD COLUMN name text;",
  };

  it("applies multi-statement migrations and records them", async () => {
    const client = new PGlite();
    await migratePgliteDatabase(client, migrationsFolder([first]));

    const { rows } = await client.query<{ id: number }>("SELECT id FROM a");
    expect(rows).toEqual([{ id: 1 }]);
    await client.query("SELECT * FROM b");
    expect(await appliedCount(client)).toBe(1);
    await client.close();
  });

  it("only applies new migrations on the next start", async () => {
    const client = new PGlite();
    await migratePgliteDatabase(client, migrationsFolder([first]));
    await migratePgliteDatabase(client, migrationsFolder([first, second]));
    await migratePgliteDatabase(client, migrationsFolder([first, second]));

    expect(await appliedCount(client)).toBe(2);
    const { rows } = await client.query("SELECT id, name FROM a");
    expect(rows).toEqual([{ id: 1, name: null }]);
    await client.close();
  });

  it("rolls back the whole batch when a migration fails", async () => {
    const client = new PGlite();
    const broken: Migration = {
      tag: "0001_broken",
      when: 2000,
      sql: "ALTER TABLE missing ADD COLUMN x int;",
    };

    await expect(
      migratePgliteDatabase(client, migrationsFolder([first, broken])),
    ).rejects.toThrow();

    expect(await appliedCount(client)).toBe(0);
    await expect(client.query("SELECT * FROM a")).rejects.toThrow();
    await client.close();
  });

  it("applies the real migrations folder to an empty database", async () => {
    const client = new PGlite();
    await migratePgliteDatabase(client, resolve(__dirname, "../../drizzle"));

    const { rows } = await client.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
    );
    const tables = rows.map((r) => r.table_name);
    expect(tables).toEqual(
      expect.arrayContaining(["user", "workspace", "project", "task"]),
    );
    await client.close();
  }, 60_000);
});
