# Review: claude/live-persist @ b60c8e2b

24 December 2026 (UTC), by the second reviewer. One commit on claude/live-next-2 a7a9c72f: the page asks the browser again for its promise to
keep the site's storage.

**Verdict: ready for the main site, once CI on b60c8e2b has ended green** (the browser groups were still running at 13:50 UTC). No finding.

**Read:** `saves.js` keepAsk, the page's use of it in `loader.js`, `account.js` (when a change of the account is told), `engine.js` isFirefox.

**Run here:** the page in Chromium with an own `navigator.storage` that counts the questions, an answer that changes, and the clock moved on:
asked once at the start; not again within a minute of it; once after a minute however often the player comes back; once at a **sign-in through the
small window** (the case the author had not tried; a sign-in that leaves the page starts it again, and the start asks); once at an install. When the
answer becomes yes, Help and Saved games say so at once, and it is never asked again. With Firefox's name: never asked by any of these, so no
prompt comes from them. No page error. `saves.test.js` 24 ok.

**Not run:** the browser's real answer (Chromium's own rules), Safari, a phone.

## What can a player no longer see or do after it?

Nothing.
