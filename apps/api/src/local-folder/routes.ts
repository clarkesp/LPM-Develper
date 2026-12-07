import type { OpenAPIHono } from "@hono/zod-openapi";
import { and, eq } from "drizzle-orm";
import type { ApiEnvironment } from "../api-environment";
import { auth } from "../auth";
import db from "../database";
import { projectTable, workspaceUserTable } from "../database/schema";
import { canAccessProject } from "../project-access/can-access-project";
import { describeFolder, findProjectFolder } from "./resolve-project-folder";

/** GET /api/local/projects/:projectId/folder – the project's local folder and git status. */
export function registerLocalFolderRoutes(api: OpenAPIHono<ApiEnvironment>) {
  api.get("/local/projects/:projectId/folder", async (c) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json({ error: "Unauthorized" }, 401);

    const projectId = c.req.param("projectId");
    const [project] = await db
      .select({
        name: projectTable.name,
        workspaceId: projectTable.workspaceId,
      })
      .from(projectTable)
      .where(eq(projectTable.id, projectId))
      .limit(1);
    if (!project) return c.json({ error: "Not found" }, 404);

    const [member] = await db
      .select({ id: workspaceUserTable.id })
      .from(workspaceUserTable)
      .where(
        and(
          eq(workspaceUserTable.workspaceId, project.workspaceId),
          eq(workspaceUserTable.userId, session.user.id),
        ),
      )
      .limit(1);
    if (!member || !(await canAccessProject(session.user.id, projectId)))
      return c.json({ error: "Not found" }, 404);

    const dir = findProjectFolder(project.name);
    if (!dir) return c.json({ folder: null });
    return c.json({ folder: await describeFolder(dir) });
  });
}
