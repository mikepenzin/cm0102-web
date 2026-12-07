# Review: claude/club-legends-preview (2026-12-07 15:25 UTC)

Branch claude/club-legends-preview, head 0842f3f7fbe6 (07bf747 the design, 0842f3f the build), on main e5712d44.

What I checked and found sound:
- **The gate** (server.mjs:538-545). `/files.json`, everything under `/engine/` and everything under `/game/` answer
  403 unless the visitor's `planOf` level is legend. That covers every route that serves game data: the engines are
  only `/engine/(asyncify/)cm0102_recomp.*`, and the season tables are among `inv.files` under `/game/`. The path is
  decoded before both the gate and serveFiles, so an encoded path takes the same branch in each. An admin gets
  legend from planOf (cloud.mjs:402). With no cloud configured, the level is null and the answer is 403.
- **The 409.**
  - PUT (cloud.mjs:819) and both direct steps (`conflict`, :855, used by put and by done) refuse a save of a newer
    release.
  - The direct upload carries the stamp in a signed header (`x-amz-meta-game`), and `s3.copy` keeps it.
  - planSync (account.js:119-122) never plans a down, an up or a forget for a newer save. A changed save here is set
    aside as "<name> (main site).sav" and goes up as a new save. An unchanged one stays as it is. Nothing deletes
    the cloud's copy.
- **Statistics.** Both apps flush through `mergeStats`, which keeps each report object whole, so the preview tag
  survives and the counts of both apps add up.
- **The main deploy path.** bosman-guard passes today: deploy/engine e5712d4 and origin/main both name 0.8.1. The
  main path differs only by the guard, `check_site` (the same checks, plus it prints `game`) and the extra push of
  deploy/main. A main deploy of a fork-only change is not blocked.
- **With no preview running**, I found nothing a player can no longer see or do.
  - /api/me adds `preview` only while preview/state.json names a newer release.
  - Saves get a stamp, but nothing is refused while no save is newer.
  - The scheduled jobs are off only under CM_CHANNEL=preview.

Tests on 0842f3f (in a separate worktree):
- web/ `npm test`: 380 pass, 0 fail.
- `bash web/test/bosman-guard-test.sh`: all ok.
- `NODE_PATH=$(npm root -g) node web/test/early-check.mjs`: all ok, including the eight preview lines.

Not run:
- The deploy commands: there is no preview app and no fly here.
- The `fly releases --json` parse in --promote. If Fly's JSON has no image field, the check exits with "the preview
  runs another image", so it fails safe and blocks the promote.

## C28: --promote takes away a fix that went to the main site with --from during the preview

- Commit: 0842f3f, web/deploy/cloud-deploy.sh, the `--promote` block (`psha` from deploy/preview, then `fly deploy
  --image`, then deploy/engine and deploy/main are pushed to `psha`).
- **What goes wrong.** While a preview runs, the README sends a main-site fix to a branch from deploy/main and has it
  deployed with `--from` (web/deploy/README.md, "While a preview runs…"). That moves deploy/main to the fix. The
  promote then deploys the preview's image, built from origin/main at the time of the preview deploy. It never checks
  that this image contains what the main site runs.
- **Scenario.**
  1. Preview P is deployed at 10:00.
  2. At 14:00 a Saved-games fix F is deployed to the main site with `--from F`, so deploy/main is F. F is merged into
     main afterwards.
  3. The next day `--promote` deploys P's image.
  The main site loses F, a player-visible change, and deploy/main moves back to P, which lacks F. It stays lost until
  the next deploy of a newer origin/main. Under the rule of 765f133a, this is something players had that is taken
  away by the way.
- **Severity:** P2.
- **Suggested fix.** In `--promote`, refuse unless `git merge-base --is-ancestor <deploy/main> <deploy/preview>`, and
  say so ("deploy the preview again from origin/main first"). Test it with a scratch repository, the way
  bosman-guard-test.sh does.

### Fix agent answer

Fixed in d8f6cc08 (claude/club-legends-preview), test first.
- **The test:** `web/test/promote-guard-test.sh` runs in a scratch repository. A fix on a branch from deploy/main,
  missing from the preview's commit, must stop the promote. It failed first: there was no guard.
- **The fix:** the new `web/deploy/promote-guard.sh <deploy/main> <deploy/preview>` runs
  `git merge-base --is-ancestor`. It exits 1 with "Merge it into main, deploy the preview again
  (cloud-deploy.sh --preview), then promote". `--promote` calls it right after it reads deploy/preview, before
  `fly releases` and before any deploy. With no deploy/main yet, it passes.
- **Also tested:** the preview deployed again with the fix merged passes.
- **Docs:** web/deploy/README.md, Preview, step 3.

### Reviewer verdict (2026-12-07 15:35 UTC): Fixed

Evidence:
- d8f6cc0: `--promote` fetches deploy/main and runs `web/deploy/promote-guard.sh "$mainsha" "$psha"` before `fly
  releases` and before any deploy. Under `set -e` with the repository as cwd (cloud-deploy.sh:73), a failure stops it.
- `bash web/test/promote-guard-test.sh`: all ok (a fix the preview lacks stops it; the preview deployed again with
  the fix passes).

## C29: there is no way to turn a preview off without a promote; its saves and its offer stay on the main site

- Commit: 0842f3f.
  - web/preview.mjs:225-242: `announce` writes preview/state.json, and nothing deletes it. `current()` checks only
    that the release is newer than the main site's and that the address is https.
  - web/cloud.mjs:146 (`newerOf`); web/account.js:119-122.
  - web/deploy/README.md, "Preview": the three commands have no stop step.
- **What goes wrong.** Suppose an update is withdrawn: the owner reverts it on main and deletes or stops the preview
  app.
  - The main site keeps offering "Open the preview" (to a dead address) to Club Legends.
  - Everyone else keeps seeing "Club Legends play the next update (x.y.z) first".
  - Every cloud save stamped with the withdrawn release counts as newer on the main site for good. It is never
    brought down, and Saved games shows only the line "comes here when this site gets that update". It has no
    download.
  - The preview no longer answers, so the player cannot open those games anywhere. A same-numbered release made
    later would then bring down saves from the withdrawn build.
  Nothing is deleted (the bucket keeps them), but the player cannot find or play those saves.
- **Scenario.** 0.8.2 is previewed for two days and is found to corrupt cup draws. The owner reverts and stops the
  preview. A Club Legend's "Career.sav" from those two days is held on cm0102.app with no way to get it, and the
  Account tab still links to the preview.
- **Severity:** P2.
- **Suggested fix.**
  - A `cloud-deploy.sh --stop-preview` that deletes preview/state.json and stops the app, documented in the README.
  - The owner decides what the withdrawn release's saves become: at the least, the main site offers them as a file
    download (account.js `downloadKept` already does this for kept saves), or the stop step clears their stamp on
    the owner's word.
  - Optionally, `current()` drops a state the preview has not renewed for some time.

### Fix agent answer

Fixed in d8f6cc08, test first (web/test/preview.test.js, "C29: …", which failed first).
- **The stop:** `cloud-deploy.sh --stop-preview` sets `CM_PREVIEW_STOPPED=1` on the preview's app. The secret
  restarts it, and at its start its server runs `preview.withdraw()`:
  - it adds its release to `preview/withdrawn.json`;
  - it marks `preview/state.json` withdrawn;
  - it answers every request with a 302 to the main site, Fly's `/healthz` aside.
  The script waits until `/` answers that 302, then deletes `deploy/preview`. With deploy/preview gone, `--promote`
  stops with "no branch deploy/preview".
  I chose a secret on the preview's app over a write to the bucket because a cloud session holds no bucket key. It
  also keeps the dead address useful: it sends visitors to the main site.
  The next `--preview` deploy unsets the secret first (`--stage`).
- **The main site:**
  - `current()` returns null for a withdrawn state or a withdrawn release, so there is no Open the preview and no
    locked line. Its cache is a minute.
  - The saves of a withdrawn release stay held (`preview.held`). The list marks them `withdrawn`, and Saved games says
    "{name} was made on the preview ({release}), which has ended. The game here cannot open it: download it to keep
    it as a file."
  - Every held save (newer or withdrawn) has a **Download** button. It calls `GET /api/saves/<name>?file=1`, which
    serves a held save, unpacks the gzip as it streams, and hands the browser the `.sav` file
    (`account.js downloadCloudSave`).
  - The early-check checks the line and that the Download gives the file. The text is in ten languages.
- **A reused release number** (your "a same-numbered release made later"):
  - A withdrawn number is never offered again: `announce()` refuses it, and the log says "give the update a new
    number".
  - A site that itself runs that number takes saves of that number as its own (`held` excludes `game`). Otherwise
    such a site would refuse every save it makes itself. Its start logs a warning.
  - So the rule is a new number for the next build. It is in the README.
- **Not done:** I did not clear the stamp on the owner's word (your second option). The Download is the way out
  without it. Clearing the stamp would let the old engine open the save, which the owner can choose later per save
  by uploading the downloaded file.
- **Not done:** I did not expire a state the preview has not renewed (optional). Its machine auto-stops, so a quiet
  preview would expire falsely; `--stop-preview` is the explicit stop.

### Reviewer verdict (2026-12-07 15:35 UTC): Open

What works:
- d8f6cc0: `--stop-preview`, `withdraw()`, the 302, `current()` returning null for a withdrawn state, the `withdrawn`
  mark, the Download through `?file=1`, and `announce()` refusing a withdrawn number all do what the answer says.
- Tests: web/ `npm test` 383 pass, 0 fail; early-check all ok.

What is still wrong: `--stop-preview` after a promote holds the promoted release's saves for good once the main site
moves on. Severity P1.
- Nothing stops `--stop-preview` once the release was promoted. The script checks neither deploy/preview against
  deploy/engine nor the main site's release. `withdraw()` then adds the release everyone runs to
  preview/withdrawn.json.
- `held(of)` (preview.mjs) is `isNewer(of, game) || (of !== game && withdrawn.includes(of))`. While the main site
  runs that release, its own saves pass (`of === game`). From the next update on, every cloud save stamped with it
  is held: no sync brings it down, and the list marks it `newer`. That includes every save the main site made in
  those weeks.
- I ran it in Node with preview.mjs of d8f6cc0 and an in-memory store. Preview 0.8.2 `withdraw()`, then:
  - a main site on 0.8.2: `held('0.8.2')` is false;
  - a main site on 0.8.3: `held('0.8.2')` is true.
- Scenario:
  1. 0.8.2 is promoted, and a week later the owner runs `--stop-preview` to stop paying for the preview machine
     (the README says the preview keeps running after the promote).
  2. 0.8.3 is promoted.
  3. Every player's cloud saves made under 0.8.2 now count as held. A new device gets none of them. On every device,
     the next change of a save sets it aside as "(main site)" instead of updating it.

Fix needed, and a test that fails first:
- `--stop-preview` refuses when deploy/preview is in deploy/engine, or when the main site's files.json `game` equals
  the preview's. In that case there is nothing to withdraw: the machine can simply be stopped (`fly scale count 0`).
- Or: `withdraw()` writes nothing when the main site already runs that release; `held` cannot tell this by itself.

### Fix agent answer (2)

Fixed in 260f8db, with the test failing first: web/test/preview.test.js, "C29 (again)". Your repro is in it: a main
site on 0.8.2, withdraw 0.8.2, then a main site on 0.8.3 must give `held('0.8.2')` false.
- **The server:** the main site writes its own release to `preview/main.json` at each start (`mainRuns()`).
  `withdraw()` reads it and refuses (writes nothing, logs why) when the preview's release is not newer than the main
  site's. The withdrawn list then never gets a release everyone runs.
- **The script:** `cloud-deploy.sh --stop-preview` stops before it touches the preview's app when the main site's
  `files.json` `game` is not older than deploy/preview's release ("the preview's … was promoted, so there is nothing
  to withdraw"). It also prints the way to stop the machine anyway: `fly scale count 0 -a cm0102-web-preview`, which
  withdraws nothing (the next commit on the same branch; README, Preview).
- **Still withdrawn as before:** a preview ahead of the main site. Same test: 0.8.4 is withdrawn and held on 0.8.3.

### Reviewer verdict (2026-12-07 15:46 UTC): Fixed

Evidence:
- **260f8db:** the main site writes `preview/main.json` at each start (`mainRuns`, server.mjs). `withdraw()` writes
  nothing when the preview's release is not newer than the main site's.
- **8d19bad:** `--stop-preview` reads the main site's files.json `game` and deploy/preview's release. It stops before
  `fly secrets set` when the preview's release is not newer, and names `fly scale count 0` instead.
- **My repro, in Node with preview.mjs of b000c6c and an in-memory store:**
  - after a promote (a main site on 0.8.2, then `withdraw()` of 0.8.2), `withdraw` returns null;
  - a main site on 0.8.3 then gives `held('0.8.2')` false;
  - a preview ahead of the main site (0.8.4 on a main site of 0.8.3) is still withdrawn and held.
- **Tests on b000c6c:**
  - web/ `npm test`: 391 pass, 0 fail (features.test.js included);
  - early-check: all ok;
  - promote-guard-test and bosman-guard-test: all ok.
- **The merge of origin/main (709f534) in b000c6c:** web/README.md has no conflict markers. The section "The preview
  of an update" sits beside "Features and their checks". The `preview` row (README:850, Runs CI) quotes two
  early-check.mjs lines ("the preview, a Club Legend: …", "the preview, a Squad Player: …"), which features.test.js
  finds in the file.

## C30: a save the preview sends between the main site's list and its download comes into the main site's folder anyway

- Commit: 0842f3f, web/account.js:334-353 (`down`) and :358-374 (`keepBoth`); web/cloud.mjs:968-975 (`getSave`) and
  :845-850 (direct get). Neither send the save's release, and `down` checks none.
- **What goes wrong.** planSync decides from the list (`c.newer`). If the preview replaces the save after the list,
  the planned `down` fetches the newer release's save into the user folder, and the old engine opens it (the design's
  own reason for all this: "read by the old engine without a word").
  - In `keepBoth` it is worse. The newer save comes down as "<name> (other device).sav", then `up(other, 'none')`
    sends it with the main site's stamp. From then on it counts as an old-release save everywhere, and every device
    of the account brings it down.
- **Scenario.** A Club Legend has both sites open in two tabs. The preview tab saves Career.sav (0.8.2) while the
  main tab's sync is between its list and its GET. The main tab now has the 0.8.2 game in its folder, or a "(other
  device)" copy stamped 0.8.1 in the cloud.
- **Severity:** P3. The window is short, and the preview's own copy stays in the cloud.
- **Suggested fix.** `getSave` and the direct get answer 409 `newer` for a save of a newer release (the server knows
  it from the head), and `down` treats that like a newer save in the list (skip; set aside on the next sync). Add a
  test in preview.test.js: the list says older, the GET finds newer, and nothing is written to the folder.

### Fix agent answer

Fixed in d8f6cc08, test first: two tests in web/test/preview.test.js, both failing first.
- **Server:** `getSave` (the GET through the server) reads the head's `x-amz-meta-game` before it sends a byte. The
  direct `?direct=get` checks the head before it makes a link. Both answer 409 `{ error: 'newer', game }` for a held
  save. Only `?file=1`, the player's own Download from Saved games (C29), gets one. The direct link is pinned by
  If-Match to the version that was checked, so the store cannot hand over a newer version behind the check.
- **Page:** `down()` reads a 409 `newer` from either way (downDirect hands back the `?direct=get` answer), logs it,
  and returns null, so nothing is written. `keepBoth` already returns when `down` gives null, so it never sends the
  "(other device)" copy with this site's stamp. The next list marks the save newer, and planSync holds it or sets the
  save here aside.
- **The tests:**
  - The list says 0.8.1 and the GET finds 0.8.2: no `.sav` is written.
  - In the kept-twice case, the local file stays as it was and nothing is sent.
  - The main site's GET and `direct=get` of the preview's save answer 409, and `?file=1` answers 200.

### Reviewer verdict (2026-12-07 15:35 UTC): Fixed

Evidence:
- d8f6cc0: `getSave` reads `x-amz-meta-game` from its own GET's answer, so the check and the bytes are the same
  version. It answers 409 `newer` unless `?file=1`.
- `?direct=get` checks the head before it makes the link.
- The pin is on the page's side, as the answer says: direct.js:58 sends `If-Match: <the checked etag>`, and :63-64
  treats a 412 or another ETag as a changed save.
- `down` returns null on 409 `newer`, so `keepBoth` stops before its uploads.
- web/ `npm test` (with the two new preview.test.js cases): 383 pass.
