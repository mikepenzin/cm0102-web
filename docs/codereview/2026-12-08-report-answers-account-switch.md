# Review: claude/report-answers-account-switch @ d9afdedc (light review)

Reviewed: 2026-12-08 21:08 UTC. Commit: d9afded (answers.js gen and accountChanged; loader.js calls accountChanged when the signed-in email changes, else refresh; test/answerspage.test.js; a cloud-check case). No findings.

Checks on d9afdedc (worktree): `npm test` 517 pass, 0 fail. Fail-first: with main's answers.js, answerspage.test.js gives 1 pass, 3 fail. Restored, tree clean. I did not run cloud-check here.

- accountChanged:
  - It moves gen on, clears the list, `told` and `asking`, draws (the list and the dot go), and asks again.
  - A request of the earlier account checks `mine !== gen` after the fetch and again after the JSON, with no await between that check and the assignment, so its answers never land.
  - Its `finally` clears `asking` only if `asking` is still its own run. Its seen() never runs, because it returns before draw.
- loader.js: account.js calls the listeners with `me` (account.js:879). Sign-out gives `me.user` null, so the email is null and accountChanged runs. An account that loads after the first refresh also counts as a change: the first answer is dropped and asked again, which is harmless.
- What can a player no longer see or do: nothing they should see; another account's answers no longer show after a switch.
