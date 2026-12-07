import { afterEach, expect, it } from "vite-plus/test";
import { isDevLoginPaused, pauseDevLogin, resumeDevLogin } from "./dev-login";

afterEach(() => localStorage.clear());

it("is not paused until you sign out", () => {
  expect(isDevLoginPaused()).toBe(false);
});

it("stays paused after sign-out until you choose dev login again", () => {
  pauseDevLogin();
  expect(isDevLoginPaused()).toBe(true);
  resumeDevLogin();
  expect(isDevLoginPaused()).toBe(false);
});
