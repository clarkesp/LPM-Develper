# Changelog

## Unreleased

- Signing out with dev login on now keeps you signed out; "Continue with dev login" on the sign-in page signs you back in.
- Tests for the PGlite migrator and dev login's localhost and redirect checks.
- The API can run on Bun (`start:bun`, experimental) and honours `PORT`.
- CI on GitHub Actions with Bun (typecheck and unit tests).
- Removed Kaneo Cloud billing and trials, the kaneo.app analytics snippet, Sentry error reporting, OIDC back-channel logout, and the Slack, Discord, Mattermost, Telegram and Tangled integrations. Their database tables are left in place so existing data is untouched. GitHub, GitLab, Gitea, generic webhooks, custom OAuth and optional Redis remain.

## 0.1.0

First release of LPM-Develper, forked from [Kaneo](https://github.com/usekaneo/kaneo) 2.50.0. Kaneo's own history is in its repository.

- Local database with PGlite (`PGLITE_DIR`); no Postgres server needed.
- Bun replaces pnpm as the package manager.
- Dev login for single-user local use, for both browser and API (`DEV_LOGIN`).
- `docs/LPM.md`: drop-in guide so IDE AI agents can find, create and update a project's board.
- Removed cloud and deployment pieces: mobile app, docs and marketing sites, CLI, Docker/Helm, CI and release tooling.
