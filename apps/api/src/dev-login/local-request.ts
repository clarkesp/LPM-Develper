const LOOPBACK_ADDRESSES = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * True when the request comes from this machine *and* was addressed to a local
 * host name. The Host check stops other websites reaching dev login through
 * DNS rebinding (their page talks to 127.0.0.1 but sends their own Host).
 */
export function isLocalRequest(
  remoteAddress: string | undefined,
  hostHeader: string | undefined,
): boolean {
  const host = (hostHeader ?? "").replace(/:\d+$/, "").toLowerCase();
  return LOOPBACK_ADDRESSES.has(remoteAddress ?? "") && LOCAL_HOSTS.has(host);
}

/** Where to send the browser after sign-in: back into the app, never to another site. */
export function resolveRedirect(
  requested: string | undefined,
  clientUrl: string,
): string {
  const fallback = `${clientUrl.replace(/\/$/, "")}/dashboard`;
  if (!requested) return fallback;
  try {
    const target = new URL(requested, clientUrl);
    return target.origin === new URL(clientUrl).origin ? target.href : fallback;
  } catch {
    return fallback;
  }
}
