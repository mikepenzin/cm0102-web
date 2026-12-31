# Review: claude/admin-pt-split @ 4a0bafe3

31 December 2026, by the second reviewer. Base: main 1d6751cd. One commit: `web/stats.mjs` (the count), a sentence in `web/admin.html`, the README, a
test. A light review.

**Verdict: ready to merge. No finding.**

**Read:** the whole difference, the heartbeat (`web/stats.js:179`, `web/stats.mjs:424`), who reads `languages` (the admin page's panel and
the admin tool `overview`, nothing else), and what `web/privacy.html` says.

## The questions asked

- **Are the other counts unchanged?** Yes. 400 made-up people with 24 kinds of code (odd ones too: `pt_br`, `PT-BR`, `pt-AO`, `pt-Latn-BR`, empty, a number,
  30 letters), some older than 30 days, given to main's code and to this one: with the Portuguese rows added up again the two lists are equal, and the rest
  of the summary is the same to the letter.
- **Is anything new collected or kept?** No. What is kept is the same to the letter. The page already sent the whole code, and the privacy page says so
  ("for example "de-DE"").
- **What does the admin tool pass on?** `overview` passes the list as it is, so it now says pt-BR, pt-PT and pt too. Only counts; small ones are exact, as for
  every language before.

## What can a player no longer see or do after it?

Nothing. The admin page alone changes: "pt" there is now only the Portuguese of neither country, and the line under the list says so.

## Run here

The comparison above; unit tests of stats and admin: 102 pass, 0 fail. Not run: the admin page in a browser (one sentence of it changes). CI on this head: none
started.
