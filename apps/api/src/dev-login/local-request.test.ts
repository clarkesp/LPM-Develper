import { describe, expect, it } from "vite-plus/test";
import { isLocalRequest, resolveRedirect } from "./local-request";

describe("isLocalRequest", () => {
  it.each([
    ["127.0.0.1", "localhost:1337"],
    ["::1", "[::1]:1337"],
    ["::ffff:127.0.0.1", "127.0.0.1:1337"],
    ["127.0.0.1", "LOCALHOST"],
  ])("allows %s with Host %s", (remote, host) => {
    expect(isLocalRequest(remote, host)).toBe(true);
  });

  it.each([
    ["192.168.1.20", "localhost:1337", "another device on the network"],
    ["127.0.0.1", "evil.example:1337", "DNS rebinding (foreign Host)"],
    ["127.0.0.1", "localhost.evil.example", "lookalike host"],
    ["127.0.0.1", undefined, "missing Host"],
    [undefined, "localhost", "unknown remote address"],
  ])("rejects %s with Host %s (%s)", (remote, host, _why) => {
    expect(isLocalRequest(remote, host)).toBe(false);
  });
});

describe("resolveRedirect", () => {
  const client = "http://localhost:5173";

  it("defaults to the dashboard", () => {
    expect(resolveRedirect(undefined, client)).toBe(
      "http://localhost:5173/dashboard",
    );
    expect(resolveRedirect("", `${client}/`)).toBe(
      "http://localhost:5173/dashboard",
    );
  });

  it("keeps paths and URLs inside the app", () => {
    expect(resolveRedirect("/dashboard/workspace/abc?x=1", client)).toBe(
      "http://localhost:5173/dashboard/workspace/abc?x=1",
    );
    expect(resolveRedirect("http://localhost:5173/settings", client)).toBe(
      "http://localhost:5173/settings",
    );
  });

  it.each([
    "https://evil.example/",
    "//evil.example/path",
    "http://localhost:9999/",
    "javascript:alert(1)",
    "http://[",
  ])("refuses to leave the app: %s", (requested) => {
    expect(resolveRedirect(requested, client)).toBe(
      "http://localhost:5173/dashboard",
    );
  });
});
