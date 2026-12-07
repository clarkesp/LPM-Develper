import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { signOutState } from "@/lib/sign-out-state";
import { Route } from "./auth";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getSettledSession: vi.fn(),
  devLoginEnabled: vi.fn(),
  devLoginPaused: vi.fn(),
}));
vi.mock("@/lib/dev-login", () => ({
  isDevLoginEnabled: mocks.devLoginEnabled,
  isDevLoginPaused: mocks.devLoginPaused,
  devLoginUrl: (back: string) =>
    `http://api.test/api/dev/login?redirect=${back}`,
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: mocks.getSession },
}));
vi.mock("@/lib/cached-session", () => ({
  getSettledSession: mocks.getSettledSession,
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  redirect: ({ to }: { to: string }) => new Error(`Redirect to ${to}`),
}));
const beforeLoad = Route.options.beforeLoad as (context: {
  location: { pathname: string };
}) => Promise<unknown>;

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getSettledSession.mockReset().mockReturnValue(undefined);
  mocks.devLoginEnabled.mockReset().mockReturnValue(false);
  mocks.devLoginPaused.mockReset().mockReturnValue(false);
});

it.each([
  "/auth/reset-password",
  "/auth/forgot-password",
  "/auth/reset-password/",
])("allows an existing session to open %s", async (pathname) => {
  const session = { user: { id: "existing-user" } };
  mocks.getSession.mockResolvedValue({ data: session });
  await expect(beforeLoad({ location: { pathname } })).resolves.toEqual({
    session,
  });
});

it.each(["/auth/sign-in", "/auth/sign-up", "/auth/verify-otp"])(
  "keeps the authenticated redirect on %s",
  async (pathname) => {
    mocks.getSession.mockResolvedValue({
      data: { user: { id: "existing-user" } },
    });
    await expect(beforeLoad({ location: { pathname } })).rejects.toThrow(
      "Redirect to /dashboard",
    );
  },
);

it("allows signed-out visitors to recover their password", async () => {
  mocks.getSession.mockResolvedValue({ data: null });
  await expect(
    beforeLoad({ location: { pathname: "/auth/reset-password" } }),
  ).resolves.toEqual({
    session: null,
  });
});

it("skips the session request once the session is known", async () => {
  mocks.getSettledSession.mockReturnValue(null);
  await expect(
    beforeLoad({ location: { pathname: "/auth/sign-up" } }),
  ).resolves.toEqual({ session: null });
  expect(mocks.getSession).not.toHaveBeenCalled();
});

it("lets a signing-out session reach the sign-in page", async () => {
  mocks.getSettledSession.mockReturnValue({ user: { id: "leaving" } });
  signOutState.isRedirecting = true;
  try {
    await expect(
      beforeLoad({ location: { pathname: "/auth/sign-in" } }),
    ).resolves.toEqual({ session: { user: { id: "leaving" } } });
  } finally {
    signOutState.isRedirecting = false;
  }
});

describe("with dev login on", () => {
  const original = window.location;
  let href = "";
  beforeEach(() => {
    href = "";
    mocks.devLoginEnabled.mockReturnValue(true);
    mocks.getSettledSession.mockReturnValue(null);
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        origin: "http://localhost:5173",
        set href(value: string) {
          href = value;
        },
        get href() {
          return href;
        },
      },
    });
  });
  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: original,
    });
  });

  it("signs a signed-out visitor straight in", async () => {
    await beforeLoad({ location: { pathname: "/auth/sign-in" } });
    expect(href).toBe(
      "http://api.test/api/dev/login?redirect=http://localhost:5173/dashboard",
    );
  });

  it("shows the sign-in page after you sign out", async () => {
    mocks.devLoginPaused.mockReturnValue(true);
    await expect(
      beforeLoad({ location: { pathname: "/auth/sign-in" } }),
    ).resolves.toEqual({ session: null });
    expect(href).toBe("");
  });
});
