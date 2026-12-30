# Review: claude/link-installer-shots (light, CI only)

Branch head 45b296f367afc62a162fde9369df788740784347, from main e5123fb9. It changes two files:
.github/workflows/link-installer-shots.yml and desktop/ci/installer-shots.ps1. It is a CI-only change, so this is a
light pass and nothing was run in a browser.

### Reviewer verdict (2026-12-14 23:21 UTC): no findings

- **Triggers.** The workflow runs on `workflow_dispatch`, or on a `push` to `claude/link-installer-shots` that
  changes one of its two files. A pull request cannot start it, and once merged to main a push there does not start it.
- **Permissions.** The workflow has `contents: read` and no job overrides it. No step names `secrets.*`, and no step
  passes `GITHUB_TOKEN` in `env`.
- **Publishing.** tauri-action is pinned to the same SHA as link-app.yml's build job (84b9d35b, v0.6.2). It has no
  `tagName` or `releaseId`, and no token, so it only builds. link-app.yml's release job is the one with
  `contents: write`, and nothing here copies it. The only output is the artifact `link-installer-shots` (PNGs, kept 30
  days).
- **The script.** installer-shots.ps1 makes no network call, upload, git or gh call, and reads no token. It reads only
  `RUNNER_TEMP`, `USERNAME` and `APPDATA`. The github.com URL is only a Zone.Identifier text on the local copy,
  written so SmartScreen shows. The installer and the app's first run touch only the ephemeral runner.
- **Cache.** The cache key `link-windows-<Cargo.lock>` is the same as link-app.yml's. A cache saved by a run on this
  branch is scoped to the branch, so a run on main cannot read it, and this adds no way into main's cache.
- **CI.** Run 49417547712 is a push run on 45b296f3, and it succeeded.
- **What can a player no longer see or do?** Nothing. No app or page code changes.
