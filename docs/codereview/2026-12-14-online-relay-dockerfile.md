# Review: claude/online-relay-dockerfile (light pass)

Branch head 738724304f53ba54be22749bed8696ac637e72c5. It is one commit, 73872430, on top of claude/online-relay
eb8a3b43; eb8a3b43 is docs only over d0ca654d, which was reviewed in `2026-12-14-online-relay.md`. Reviewed 2026-12-14 18:23 UTC.

The change:
- `web/deploy/online/stage.mjs` copies the app's files, the Dockerfile and fly.toml into a gitignored stage folder.
  It then runs `npm ci --omit=dev --ignore-scripts` there against the new `web/deploy/online/package-lock.json`.
- The Dockerfile copies `node_modules/` and the files, and has no `RUN`.
- The README steps are updated.

Checked in a worktree of the head:
- **Tests.** `node --test test/online.test.js` gives 17 tests, 17 pass. That includes the new stage test, which walks
  the imports from `online.mjs` and finds no `RUN` in the Dockerfile.
- **Staging.** `node deploy/online/stage.mjs <tmp>` staged `ws` 8.18.3 and the six files with the Dockerfile and
  fly.toml.
- **The staged app starts.** `node online.mjs` in the stage folder, with a dummy secret, answers `/v1/health` with
  `{"ok":true,"api":1}`.
- **The lock.** The lockfile pins ws 8.18.3 with the same integrity hash as `web/package-lock.json`.
- **gitignore.** `.gitignore` covers `web/deploy/online/stage/`.

No CI run was listed for this head. No image was built here: there is no Docker in this container.

No findings. What can a player no longer see or do? Nothing: this only changes how the relay is deployed.
