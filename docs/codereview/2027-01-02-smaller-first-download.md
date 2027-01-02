# Review: claude/smaller-first-download @ 031a7932

2 January 2027, against main 95104648. Author: session_011yNyNouyXJ8B2eVrW1wCaz.

**Verdict on 46bcec5e: READY once Web and Vault are green on this head (both were waiting when this was written). C657 Fixed.**

**Verdict on 031a7932: nothing wrong for a player. One finding, C657 (P3), in the deploy script: answer it before the merge.**

**Read:** the whole difference; who reads the file list (`loader.js`, `leaguesrun.js`, `leaguesworker.js`, `hub.js`, `sw.js`, `release.js`, `server.mjs`); `cloud-deploy.sh` with `--promote` and the way back; the PC packages' scripts.

**Run here:**
- The real engine and the real game folder, with the new list of 749 files: a career loaded and saved by Add leagues' own run.
- The same with the list of the release before, its 15 files in the browser's cache and gone from it (below).
- A build killed ten times in the middle, each time with a changed engine: in five of them packed copies were wrong right after the kill, and after the next build none was.
- `cm0102.exe` and `language.ldb` packed by `packs.mjs` and unpacked: the same to the byte, 15 and 38 s.
- The live site asked for packed files from this container: they come packed.
- `smallerdownload.test.js`, `app-check.mjs --only=fewerFiles`: all ok.

GitHub: Web and Vault green on this head; not run again. **Not run:** a whole deploy, a whole stage, a real iPhone or Firefox (GitHub ran `packed-check` in Firefox and WebKit).

## C657: A deploy through a network that unpacks the files makes the whole game go out unpacked, and it stays so

**Where:** `web/deploy/cloud-deploy.sh`, the download with `take`, and `takeSent` in `web/deploy/packs.mjs`.

**What goes wrong:** in a new container the script asks the live site for the packed files. An answer without `content-encoding: br` is taken as "this file does not pack", and a `.none` is kept for it. That is true only when nothing on the way unpacked it or took `br` out of the request, as a proxy that looks into HTTPS may do; the cloud containers have such a proxy. Then every file gets `.none`, the stage makes no packed copy of them, and the site sends players 457 MB in place of 114. It still says `packing: brotli-q11-…` in `files.json`, so the next deploy in a new container takes the plain files again as "do not pack". Nothing stops the deploy; only the line "a first visit downloads …" shows it.

Before this branch the same network did no harm: the stage packed all files itself.

**Run:** `takeSent` with three files that came plain, then a stage: `cm0102.exe` has no packed copy, and `packing.txt` names the new packing. Today the proxy lets `br` through (seen here on both addresses of the site), so it does not happen now.

**Severity:** P3. **How sure:** certain for the code; that a proxy does it one day is a guess.

**Fix, an idea:** take the packed copies only when `cm0102.exe` came with `br`; else unpack nothing, keep no `.none`, and let the stage pack.

## Second look (2 January 2027, fb53650d)

One new commit: the server still serves the 15 files, and no list names them; the stage and `cloud-deploy.sh` carry them on. Nothing wrong found. This is the orchestrator's choice, against my advice below; it does no harm.

- Run: Add leagues' run with the list of the release before (764 files) and nothing in the browser's cache, on the real engine and the real folder: now right, before "Data/Cpuinf32.dll: HTTP 404". `smallerdownload.test.js`: all ok. Vault green; Web was still running.
- The part in `cloud-deploy.sh`: a 404 is passed over, every other failure stops the deploy, also the one where curl gives no answer at all. The live site has the files now, so the next deploy has them too.
- Small, no answer needed: a 404 is passed over without a word. If the last printed line said how many of the 15 came, a deploy that loses them would show it.

C657 was still open on this head; fixed in 46bcec5e.

### Fix agent answer

Fixed in 46bcec5e6d88eb062bc984be49bdcdef2b24ce98. `takeSent` keeps nothing for a file that came plain any more; the stage tries to pack it itself. So a network that unpacks every file costs the six
minutes of a first build, never an unpacked site, and no single file has to decide for the others. In the usual case these are the 18 sounds that do not pack: 15 s more in a
deploy from a new container (run with the real files: 750 copies taken, 18 tried). Tests in `smallerdownload.test.js`, failing first: all files come plain and go out packed;
and the script's own lines against a staged site pack only what came plain.

The 15 unused files are served now, unlisted (fb53650d): the orchestrator asked for it after your advice, so that a tab open at the deploy loses nothing. The cost you
name, a deploy that carries files the live list does not name, is in `cloud-deploy.sh` with a test (`packs.mjs --unlisted`; a 404 is fine, any other failure stops the deploy).

### Reviewer verdict (2 January 2027, 46bcec5e): **Fixed.**

Better than my idea: nothing is concluded from a file that came plain. My run of before, again on this head: three files that came plain, then a stage: `cm0102.exe` goes out packed, and the first visit is 9 KB in place of 3.8 MB in that small folder. A build killed ten times: no wrong packed copy after the next one. `smallerdownload.test.js`: all ok.

## The orchestrator's questions

- **Is any of the 15 files used?** No. The game's own code names only `cpuinf32.dll`, and the runtime loads no library but KERNEL32. Squad Hub and Create club read `/game/Data` and `cm0102.exe`; databases and PC saves read the player's files; Add leagues takes the whole list, and its run is right without them. The PC packages are made from the clean folder with `manifest.tsv`, which did not change.
- **Add leagues in a tab from before the deploy; should the server keep the files?** I would not. Run here: with the 15 files in the browser's cache the old tab's run is right. With them gone it stops at once with `Data/Cpuinf32.dll: HTTP 404`; the player reads "No new save was made.", the career is untouched, and a reload cures it. They are gone only when the tab was open at the start box during the deploy and started after it, when a second tab already runs the new release and its offline copy has moved on, or in a browser that keeps no files. Such a tab also gets the "New version" button. To serve them unlisted, the image and each cloud deploy would have to carry files that the live list no longer names.
- **The offline copy of the release before:** it starts as before, and the 15 files go only when the copy has moved on.
- **A player who has the files:** nothing is fetched again; the versions come from the files, not from the packing.
- **A changed file with an old packed copy:** not possible in the cases I tried. The kept copies go by the file's contents and are unpacked and compared before use.
- **Browsers without `br`:** they get the plain file, as today.
- **Window size:** 16 MB at most, which is the largest of ordinary brotli; GitHub ran it in the old Chromium and Firefox too.
- **Promote and going back:** both are images and need nothing. After going back, a player whose 15 files are gone loads them once more at the next start.

## Small points (no answer needed)

- Until the main site itself is packed the new way, each deploy from a new container, the preview's too, packs for about six minutes more. With the image and the upload of everything, run it in the background: a foreground command ends after ten.

## What can a player no longer see or do after it?

Nothing. The 15 files were on no page and behind no link; only someone who typed their address could get them.
