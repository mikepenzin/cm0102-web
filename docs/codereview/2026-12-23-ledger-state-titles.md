# Review: claude/ledger-season-rules @ b1e2efd0 (what is new since 83a16d3a)

Date: 23 December 2026 (UTC). The branch up to 83a16d3a: 2026-12-23-season-rules.md. main has it up to 20b0a0f5.

**Verdict: ready to merge.** No finding. Merge main in first: the one red CI check is a trap that main has mended since.

**Read:** the whole change of f35745a4 and b1e2efd0 in web/ (career.js, yearledger.js), the tests' names.

**Run,** on real saves, a manager for each club of a country, the year ledger of this page after and beside an older one (first read, 8 rounds on one cloud, two devices, a new device, both orders of a merge):
- beside main's page of before the ledger branch (fa0940c9), Brazil, July 2002 and then January 2003: right for all 199 managers. The state titles that came twice are gone after this page's read; 19 managers have them on a new device until then;
- beside the live page (acfde39b): Brazil on three dates, Argentina, Turkey: careers, seasons and titles right after this page's read. The two known points stay: Atlético Goianiense's 48 matches for 36 in November 2002, and three managers of a new device in careers that began in January 2002;
- beside main's 20b0a0f5, Brazil: right for all;
- Poland beside the live page: three clubs keep a cup or title of the database that the live page had counted (Wisla, Polonia, Radomsko). The same without this change, and so decided by the orchestrator before (2026-12-23-review-two-halves.md);
- the new rule in `wantsRead` (a season whose place was put right is read again): four reads in a row in Poland, Turkey, Argentina and Brazil. After the first none asks because of it, and no read changes anything;
- the ledger's, halves', unwritten and two leagues' test files: 95 pass.

**CI on b1e2efd0:** "removing asks first" of careers-check.mjs failed. main's 180824af mends that check's wait and this branch does not have it. The page check was still running at my last look.

**Not run:** the screens; an iPhone.

## Small points (no answer needed)

- Beside main's page of before the ledger branch, Brazil, November 2002 and then January 2004, two managers of 199 have one title twice while both pages write. The preview no longer runs that page.
- In Poland 4 of 36 seasons, and in Brazil 6 of 635, ask for a read each time Season review opens that save, and the read changes nothing. Only time, and as before.

## What can a player no longer see or do after it?

Nothing. A Brazilian state title that the year story counted twice counts once, so the number of trophies can go down by one.
