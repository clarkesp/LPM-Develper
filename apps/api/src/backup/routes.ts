import type { OpenAPIHono } from "@hono/zod-openapi";
import type { ApiEnvironment } from "../api-environment";
import { auth } from "../auth";
import { isPgliteMode } from "../database";
import { createBackup } from "./create-backup";

/** POST /api/local/backup – write a backup now (signed-in users only). */
export function registerBackupRoutes(api: OpenAPIHono<ApiEnvironment>) {
  api.post("/local/backup", async (c) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json({ error: "Unauthorized" }, 401);
    if (!isPgliteMode())
      return c.json(
        { error: "Backups are only built in for PGlite (PGLITE_DIR)." },
        400,
      );
    const file = await createBackup();
    return c.json({ ok: true, file });
  });
}
