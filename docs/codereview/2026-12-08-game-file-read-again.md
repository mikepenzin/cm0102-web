# Review: claude/game-file-read-again (948ec19f)

Reviewed 2026-12-08 06:45 UTC against origin/main (994e325d). Two commits, page code only:
- 847483d8: the tests;
- 948ec19f: the fix, in web/vault.js readForGame, web/retry.js gameFileBlob with `fresh`, and web/loader.js passing the options on.

## What can a player no longer see or do?

Nothing. A read that failed now gets one more try. The earlier error path (EIO, and the game's own box) stays for a second failure.

## The risks asked about

- **Fetched twice, or a loop.**
  - The second try is once per readForGame call (`again`): a second failure throws the first error and the read gives EIO, as before.
  - The fresh Blob becomes node.vaultBlob only when the node still has the same Blob id (`node.vaultBlobId === id`). The next reads then use it and do not fetch again.
  - Two reads in flight that both fail can each fetch the file once. That is bounded, not a loop.
- **The size.** A fresh copy of another size is refused (`fresh?.size !== size`, the first error is thrown).
  - For a game file, gameFileBlob already refuses another size or version (X-CM-Version) with "the game was updated since this page loaded".
  - `fresh: true` skips only the cache read. The server answer is checked as before, and goes back into the cache (`put` with its own catch).
  - sw.js leaves /game alone (sw.js:49), so the fetch does not come from a cached copy.
- **Saves and a stale record.**
  - A save placeholder is read again from `blobOf(await get(node.vaultKey))`, the same source sourceOf takes at its open.
  - A save's record is written only from its node (putParts of the node's bytes). A lazy node ('out') has not changed since its record was stored, so the record cannot be newer than the pieces already read, and the size check holds.
  - A record that cannot be read throws from blobOf, and the read gives EIO as before.
  - Note, not a finding: vault-check tests only the game file path. The save path (no vaultSource) has no test. One with a save placeholder whose Blob fails at a read would cover it.
- **The log.** It names the node by vaultKey, else its path: a game file has no key, and before this the log line said "undefined".

## Tests first

- **retry.test.js.** With 847483d8's vault.js, retry.js and loader.js, retry.test.js fails ("a fresh copy … skips the cache, and goes back in it": 9 pass, 1 fail).
- **vault-check.** It fails on "a game file whose Blob fails at a read is read again" (n -1, the NotFoundError).
- Both pass at 948ec19f.

## Checks run here (worktree at 948ec19f)

- npm test: 467 pass, 0 fail.
- `NODE_PATH=$(npm root -g) node test/vault-check.cjs`: all ok.
- i18n: not needed, no new text.

No findings.
