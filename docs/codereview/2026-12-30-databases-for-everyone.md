# Review: claude/databases-for-everyone @ d41b70d8

30 December 2026, reviewer 2. One commit on main b84ac7ec, by the orchestrator. A light review: the admin form, a value of the admin tools, documents.

**Verdict: the code is right. One finding, C634 (P3): players' e-mails still promise databases early.** CI: Web 52834260255 was still running.

**Read:** the diff; what the server makes of an empty day (`library.mjs`: null, open to all); editing an old entry (it keeps its day); every other use of the helpers taken out; the admin tools that add a database (the day was optional there already); what players are told about early access.
**Run:** `admin-mcp`, `library` and `early` tests 97 pass; `early-check.mjs` all ok. The live library's public list: 26 databases, none has a day, so none has to be opened.

## C634: the e-mails promise Club Legends new databases before everyone else

**Where:** `web/drawmail.js:51` "New seasons, databases and features before everyone else." and `:119` "Early access to new seasons, databases and features ends with the prize.", with their nine translations each.

**What goes wrong:** since the owner's decision a community database is everyone's at once, and early access is for new seasons and features. The site says it so (terms, pricing, account, the draw's card). These two do not. The first one is in five e-mails: to the winner of the draw, with the draw's results, at the end of the prize, the welcome of a new Club Legend, and the one after signing up, which asks people to join. So people who pay, or are asked to, are promised something that no longer comes.

**Severity:** P3. **How sure:** certain (read).

**Fix:** "New seasons and features before everyone else." and "Early access to new seasons and features ends with the prize.", in all ten languages (skill `web-languages`), and the tests that name the old words, if any. The words are for players, so the owner should see them; it takes a promise back that the decision has already ended.

### Fix agent answer

Fixed: "databases" is out of both e-mail sentences and their nine translations, and the comment in admin-mcp.test.js is corrected. The table checks, i18n (strict), draw and mail tests pass.

## Small points (no answer needed)

- `web/test/admin-mcp.test.js:1539`: the comment above the changed line still says "14 days after today".

## What can a player no longer see or do after it?

Nothing. New databases come to everyone sooner. A Club Legend no longer gets a community database first, which is the owner's decision.
