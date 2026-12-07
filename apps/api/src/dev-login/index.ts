import type { OpenAPIHono } from "@hono/zod-openapi";
import { getConnInfo } from "@hono/node-server/conninfo";
import { eq } from "drizzle-orm";
import type { ApiEnvironment } from "../api-environment";
import { auth } from "../auth";
import db from "../database";
import { userTable } from "../database/schema";

/**
 * Single-user local mode: one-click sign-in without typing a password.
 *
 * Enabled only when DEV_LOGIN=true. Accepts requests from this machine only.
 * Signs in as DEV_LOGIN_EMAIL (creating that account on first use, which makes
 * it the instance admin) and sets the normal session cookie.
 *
 *   Browser:  http://localhost:1337/api/dev/login            → redirects to the app
 *   AI/curl:  curl -c jar "http://localhost:1337/api/dev/login?json=1"
 *             then call the API with -b jar
 */
export function isDevLoginEnabled(): boolean {
  return process.env.DEV_LOGIN === "true";
}

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

export function registerDevLogin(api: OpenAPIHono<ApiEnvironment>) {
  if (!isDevLoginEnabled()) return;

  const email = process.env.DEV_LOGIN_EMAIL?.trim().toLowerCase();
  const password = process.env.DEV_LOGIN_PASSWORD;
  const name = process.env.DEV_LOGIN_NAME?.trim() || "Me";
  if (!email || !password) {
    console.warn("⚠️ DEV_LOGIN=true but DEV_LOGIN_EMAIL / DEV_LOGIN_PASSWORD are not set; dev login disabled.");
    return;
  }
  console.log(`🔓 Dev login enabled for ${email} (localhost only)`);

  api.get("/dev/login", async (c) => {
    const remote = getConnInfo(c).remote.address ?? "";
    // Host check stops other websites reaching this via DNS rebinding.
    const host = (c.req.header("host") ?? "").replace(/:\d+$/, "");
    if (!LOOPBACK.has(remote) || !["localhost", "127.0.0.1", "[::1]"].includes(host)) {
      return c.json({ error: "Dev login is localhost-only" }, 403);
    }

    const [existing] = await db
      .select({ id: userTable.id })
      .from(userTable)
      .where(eq(userTable.email, email))
      .limit(1);

    const result = existing
      ? await auth.api.signInEmail({ body: { email, password }, asResponse: true })
      : await auth.api.signUpEmail({ body: { email, password, name }, asResponse: true });

    if (!result.ok) {
      const detail = await result.text();
      return c.json(
        {
          error: `Dev login failed for ${email}. If this account already exists with a different password, update DEV_LOGIN_PASSWORD in .env.`,
          detail,
        },
        401,
      );
    }

    const cookies = result.headers.getSetCookie();
    if (c.req.query("json")) {
      for (const cookie of cookies) c.header("set-cookie", cookie, { append: true });
      return c.json({ ok: true, email });
    }

    const client = process.env.KANEO_CLIENT_URL || "http://localhost:5173";
    const requested = c.req.query("redirect");
    // Only redirect back into this app, never to an arbitrary site.
    const target = requested && new URL(requested, client).origin === new URL(client).origin ? requested : `${client}/dashboard`;
    for (const cookie of cookies) c.header("set-cookie", cookie, { append: true });
    return c.redirect(target, 302);
  });
}
