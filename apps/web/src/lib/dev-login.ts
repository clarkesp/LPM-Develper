// Single-user local mode (see apps/api/src/dev-login): the app signs in
// automatically. Signing out pauses that in this browser, so you stay signed
// out until you choose "Continue with dev login" on the sign-in page.
const PAUSED_KEY = "lpm:dev-login-paused";

export function isDevLoginEnabled(): boolean {
  return import.meta.env.VITE_DEV_LOGIN === "true";
}

export function isDevLoginPaused(): boolean {
  try {
    return localStorage.getItem(PAUSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function pauseDevLogin(): void {
  try {
    localStorage.setItem(PAUSED_KEY, "1");
  } catch {
    // Storage blocked: sign-out still works, auto sign-in just comes back.
  }
}

export function resumeDevLogin(): void {
  try {
    localStorage.removeItem(PAUSED_KEY);
  } catch {
    // Nothing stored to clear.
  }
}

export function devLoginUrl(returnTo: string): string {
  const api = import.meta.env.VITE_API_URL || "http://localhost:1337";
  return `${api}/api/dev/login?redirect=${encodeURIComponent(returnTo)}`;
}
