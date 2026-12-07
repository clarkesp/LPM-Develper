import type { PGlite } from "@electric-sql/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";

/**
 * Applies the drizzle migrations folder to a PGlite database.
 *
 * Drizzle's own PGlite migrator sends each statement as a prepared statement,
 * which rejects migration files containing several commands in one chunk.
 * PGlite's `exec()` accepts multi-statement SQL, so we run them through it,
 * while keeping the same bookkeeping table as drizzle's node-postgres migrator
 * (`drizzle.__drizzle_migrations`), so the data stays compatible with a normal
 * Postgres if you ever move it there.
 */
export async function migratePgliteDatabase(
  client: PGlite,
  migrationsFolder: string,
): Promise<void> {
  const migrations = readMigrationFiles({ migrationsFolder });

  await client.exec(`
    CREATE SCHEMA IF NOT EXISTS "drizzle";
    CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    );
  `);

  const last = await client.query<{ created_at: string | number }>(
    `SELECT created_at FROM "drizzle"."__drizzle_migrations" ORDER BY created_at DESC LIMIT 1`,
  );
  const lastApplied = last.rows[0] ? Number(last.rows[0].created_at) : 0;

  const pending = migrations.filter((m) => m.folderMillis > lastApplied);
  if (pending.length === 0) return;

  await client.transaction(async (tx) => {
    for (const migration of pending) {
      for (const statement of migration.sql) {
        if (statement.trim()) await tx.exec(statement);
      }
      await tx.query(
        `INSERT INTO "drizzle"."__drizzle_migrations" ("hash", "created_at") VALUES ($1, $2)`,
        [migration.hash, migration.folderMillis],
      );
    }
  });
}
