# Review: claude/live-options-kept @ ffa43842

Date: 24 December 2026 (UTC). One commit on claude/live-next-2 ae13680c: `web/cloud.mjs` and its test.

**Verdict: no finding. Ready for the next live update.**

- **What it does:** a change of an option on the main site leaves in the account what a newer server (the preview) kept there. The rule is the same as `storedOptions` in claude/all-options-in-settings 64bf3324: name, word and number.
- **What the page gets** is filtered as before, in the answer and in `/api/me`. A request cannot put in a name that this server does not know.
- **The other writes of the record** (sign-in, the statistics answer) keep the options whole already.
- **An option the main site knows** is written as before.

**Run here:** `cloud.test.js`, 44 of 44. CI is green in all six jobs.

**When it meets main:** `web/cloud.mjs` conflicts with claude/all-options-in-settings; that branch's lines are the ones to take, as the author says.

## What can a player no longer see or do after it?

Nothing. It keeps what was lost before.
