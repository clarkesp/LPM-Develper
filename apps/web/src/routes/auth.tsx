import { createFileRoute, redirect } from "@tanstack/react-router";
import { configQueryOptions } from "@/hooks/queries/config/use-get-config";
import { instanceStatusQueryOptions } from "@/hooks/queries/instance/use-instance-status";
import { authClient } from "@/lib/auth-client";
import { getSettledSession } from "@/lib/cached-session";
import { signOutState } from "@/lib/sign-out-state";

async function resolveSession() {
  const settled = getSettledSession();
  if (settled !== undefined) return settled;
  try {
    const { data } = await authClient.getSession();
    return data;
  } catch (error) {
    if (import.meta.env.DEV) console.warn("getSession failed", error);
    // getSession() rejected (e.g. network error): treat as unauthenticated,
    // allow auth pages to render
    return null;
  }
}

export const Route = createFileRoute("/auth")({
  beforeLoad: async ({ location }) => {
    const session = await resolveSession();
    const isPasswordRecovery = [
      "/auth/forgot-password",
      "/auth/reset-password",
    ].includes(location.pathname.replace(/\/$/, ""));
    if (session && !isPasswordRecovery && !signOutState.isRedirecting) {
      throw redirect({
        to: "/dashboard",
      });
    }
    // Single-user local mode: skip the sign-in form (see apps/api/src/dev-login).
    if (
      !session &&
      !isPasswordRecovery &&
      !signOutState.isRedirecting &&
      import.meta.env.VITE_DEV_LOGIN === "true"
    ) {
      const api = import.meta.env.VITE_API_URL || "http://localhost:1337";
      const back = `${window.location.origin}/dashboard`;
      window.location.href = `${api}/api/dev/login?redirect=${encodeURIComponent(back)}`;
      return { session };
    }
    return { session };
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(configQueryOptions()),
      context.queryClient.ensureQueryData(instanceStatusQueryOptions()),
    ]).catch(() => undefined),
});
