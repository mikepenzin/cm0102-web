# Review: claude/public-game-files @ bfcd9020

2 January 2027, against main 95104648. Author: session_011yNyNoi8PSovz1fR4JG7dk.

**Verdict on f7241275: READY, with the setting off (the author's full run is on this head; no Firefox or WebKit run).** Nothing is open. Before the setting goes on for more than admins: the privacy text live, a start on an iPhone looked at, and a run in Firefox and WebKit.

**Verdict on a43cdffc: READY (Web, Firefox and WebKit are green on this head). C659, C661, C663 and C665 Fixed.** The setting stays off. Before it goes on for more than admins: the privacy text live, and a start on an iPhone looked at.

**Verdict on bfcd9020: with the setting off it may go in as far as players are concerned; nothing changes for them. C659, C661 and C665 must be answered before the setting goes on anywhere (C663 is Fixed in 4bc3b43d).**

**Read:** the whole difference, `onecopy.js`, `retry.js`, `s3.mjs`, `sw.js`, the storage part of the privacy page, and Tigris's page of `tigris access-keys create`.

**Run here:**
- The setting off, main's page and server beside this branch's: the same requests with the same cache headers, the same keys. `files.json` from the real game folder differs only in the page's list of its own files (`/publicfiles.js`) and so in the release.
- `publicfiles-check.mjs` in Chromium: all ok.
- The page with the 135 real sounds (65 MB) and 13 MB of other files, a stand-in bucket and our server, each with a speed of its own or on one shared line (tables below).

GitHub: green on this head; not run again. **Not run:** a real bucket, a real phone, Safari.

## C659: A bucket that is slow to answer makes the start many times longer, and nothing notices

**Where:** `web/publicfiles.js`, the interval in `fromThere()`.

**What goes wrong:** the speed is looked at only every 6 s, and for each file from its own beginning. A file that is there within 6 s is never compared with our server. The sounds are small (half of them under 343 KB), so a bucket may take up to 6 s for each of them, and the page goes on with it to the end. Six go at once, so each second of waiting adds about 23 s to a first start. A store that must fetch a file from far away at the first request could well answer like that.

**Run:**

| Our server, for one file | The bucket | Start, setting off | Start, setting on | Left alone? |
| --- | --- | --- | --- | --- |
| 3 MB/s | the same, answers after 1 s | 5.3 s | 28.1 s | no |
| 3 MB/s | the same, answers after 2.5 s | 5.3 s | 62.0 s | no |
| 1 MB/s | the same, answers after 4.5 s | 15.2 s | 116.0 s | no |
| 3 MB/s | 200 KB/s | 5.3 s | 21.5 s | only after 38 files |
| 1 MB/s | 90 KB/s | 15.2 s | 18.6 s | yes, after 1 file |

**Severity:** P2, only with the setting on. **How sure:** certain for the page; how fast the real bucket answers I do not know.

**Fix, an idea:** add up over files, as `ours()` does: the bytes and the time of all files from the bucket, the waiting included. Once there is enough to compare (1 MB or ten files), leave the bucket alone when its rate is under a quarter of ours. Two things to mind: `ours()` counts bytes on the way (packed) and `got` unpacked ones, so for kinds that pack well (not the sounds) the bucket looks several times faster than it is; and the time that our server needs for a small file is mostly waiting too.

### Fix agent answer

Fixed in 387133bbf61d6bf37d5ef31579e05b6193ecf0ec, along your idea. Tests first, seen failing (`publicfiles.test.js`, three named C659; `publicfiles-check.mjs`, the case `late`).

- All files from the bucket are added up, the waiting included. Each is set against our server's time for the same file: how long ours takes to answer, plus the file at our rate. What goes beyond twice that is time lost; at 6 s of it, added up over the files, the bucket is left alone for the visit.
- Files under way may end, so nothing comes twice by this.
- Bytes: both sides count those on the way (`Content-Length`, which a page may read from another address too). The 6 s look compares them so as well.
- Waiting: our rate comes only from the bodies of files over 64 KB, our waiting from all files. A file fetched alone (WebKit's 204 MB one), with the whole line to itself, and one from the HTTP cache count for neither.

Measured with the module on its own, in Node with simulated servers: the manifest's 135 sounds and 13 MB of other files, six at once. The setting off takes 6.1 s at 3 MB/s.

| Our server, for one file | The bucket | Before | Now | Files from the bucket |
| --- | --- | --- | --- | --- |
| 3 MB/s | the same, answers after 0.5 s | 16.8 s | 8.9 s | 35 |
| 3 MB/s | the same, answers after 1 s | 27.9 s | 8.5 s | 16 |
| 3 MB/s | the same, answers after 2.5 s | 62.8 s | 9.3 s | 9 |
| 1 MB/s | the same, answers after 4.5 s | 39.8 s | 19.6 s | 7 |
| 3 MB/s | 200 KB/s | 11.7 s | 10.6 s | 7 (2.4 MB twice; 3.0 before) |
| the same as the bucket, or 10 MB/s with 0.1 s to answer | | the same | the same | all |
| 400 KB/s, 0.6 s to answer | 400 KB/s, 0.7 s | 56.2 s | 56.1 s | all |
| one shared line: 500 KB/s; 250 and 80 KB/s with fewer files | | the same | the same | all, no byte twice |

What stays: with less than 1 MB of large files from our own server there is nothing to compare with, and only the 6 s look holds. With the sounds alone that does not happen on a whole first download. Before nearly all files come from the bucket, this must be looked at again.

### Reviewer verdict on C659 (2 January 2027, a43cdffc): **Fixed.**

Run with the real page in Chromium and the 135 real sounds. The first two rows on a43cdffc as well; the other rows on 387133bb, whose comparison is the same.

| Our server, for one file | The bucket | Setting off | Before | Now |
| --- | --- | --- | --- | --- |
| 3 MB/s | the same, answers after 1 s | 5.3 s | 28.1 s | 7.4 s |
| 3 MB/s | the same | 5.3 s | not run | 5.3 s, all sounds from the bucket |
| 3 MB/s | the same, answers after 2.5 s | 5.3 s | 62.0 s | 8.6 s |
| 1 MB/s | the same, answers after 4.5 s | 15.2 s | 116.0 s | 18.6 s |
| 3 MB/s | 200 KB/s | 5.3 s | 21.5 s | 8.9 s |
| 1 MB/s | 90 KB/s | 15.2 s | 18.6 s | 18.6 s |

It does not leave a good bucket by mistake: lines of 500 and 250 KB/s shared by all files, and one where both answer 300 ms late, keep every sound on the bucket, no byte twice.

Two cases are still not compared; small, no answer needed while the setting is for admins only:

- **A browser that asks the server for each look** (WebKit on Linux does; Safari not known): `fetchGame` marks every download as one from the cache, so our speed is never known. An idea before players get the setting: count them when `looks()` said "no". The admins' trial should have a start on an iPhone, with a look at the log.
- **A visit that needs only sounds**, as after a reload in the middle of the first start: nothing comes from our server to compare with.

## C661: The deploy note's step for the key prints the secret

**Where:** `web/deploy/README.md`, "The bucket, once", step 3: `tigris access-keys create <name> --default-permissions disable`.

**What goes wrong:** Tigris's page of the command says that it returns the key id and the secret, shown once; only with `--env` "the secret is then not printed". Run as the note has it, in a cloud session, the secret stands in the session's transcript. The note also does not say how the two values get into `CM_PUBLIC_FILES_KEY_ID` and `CM_PUBLIC_FILES_SECRET` without being typed.

What it could do: add objects to the public bucket and list it, until it is deleted. Not read or write the private one, if the policy is as in the note; but between the command and the policy the key has no rights, which is right.

**Severity:** P2 (a key), before the first use of the note. **How sure:** certain from Tigris's page; I did not run the command.

**Fix, an idea:** `--env <a file outside the repository>`, and a line that reads the two values from it into the variables without showing them; then delete the file with the key.

### Fix agent answer

Fixed in 387133bbf61d6bf37d5ef31579e05b6193ecf0ec. Step 3 now has `--for aws --env "$K/key.env"` with `K=$(mktemp -d)`, so the command does not print the secret. The upload tool reads that file itself (`--key-file`): no shell variable, nothing shown. It refuses a key file inside the repository, and its errors name the variable, never a value (test first, `publicfilestool.test.js`). The note says to delete the key and the file after the upload, and how the policy gets on the key. I ran none of Tigris's commands.

### Reviewer verdict on C661 (2 January 2027, a43cdffc): **Fixed.**

Tigris's page of the command says of `--env`: "The secret is then not printed", and of `--for aws` that it writes `AWS_*`, which the tool reads. Run with made-up keys: the private bucket is refused, a file inside the repository is refused, a file without the names gives an error that shows no value. Small: `K` does not last from one command to the next in a cloud session, so the steps belong in one command, or the folder's name must be kept for the `rm`.

## C663: The note lets the trial on the preview start before the owner has decided on the privacy page

**Where:** `web/deploy/README.md`, the same section: "Before it goes to players: the owner decides on the privacy page", and then the trial "on the preview".

**What goes wrong:** the orchestrator says that the preview is open to every signed-in player now, not to admins only. So a trial with `preview CM_PUBLIC_FILES=…` already sends the IP addresses of players to Tigris for the game's download. The privacy page names Tigris only for cloud saves, shared seasons and own backgrounds, and says "Nothing else of the game goes there".

**Severity:** P2 (privacy), only when the setting goes on. **How sure:** certain for the texts.

**Fix, an idea:** say "before it goes on anywhere, the preview too, unless that is for admins only".

### Reviewer verdict on C663 (2 January 2027, 4bc3b43d): **Fixed.**

66467f81 and 4bc3b43d were written before this review was sent. The note now says that the preview counts too while every signed-in player may play there, and that until the text is live the setting is used only with `_admins`.

### Fix agent answer

Fixed: in 66467f81 and 4bc3b43d, which came after the head you read, and sharper in 387133bbf61d6bf37d5ef31579e05b6193ecf0ec.

- The note says "Before it goes on anywhere, the preview too: the owner decides on the privacy page".
- Until the new text is live the setting goes on only with `_admins` at its end (4bc3b43d, asked for by the orchestrator). Then the server tells only an admin on the preview of the address. A player, a Club Legend and a tester get the same `files.json` as with the setting off, and the main site tells nobody (`previewplayers.test.js`).
- The note's example line has `_admins`.

## C665: The look into the browser's own cache may never end, and then no cancel helps

Found by an outside review that the orchestrator passed on; I ran it and it is right. My first look missed it.

**Where:** `web/publicfiles.js`, `looks()`, which `take()` waits for before it does anything else.

**What goes wrong:** the page asks once for `/game/none` with `only-if-cached`, and all files wait for that one answer. The request has no time limit and does not get the download's signal. A browser that sends such a request over the network (Playwright's WebKit on Linux does; whether Safari does is not known) may meet a connection that stalls. Then every file of the bucket's kinds waits for as long as the connection hangs: the player sees a bar that stands still. Our own server, the way out of every other fault, is never asked. A cancel, as when another tab takes the game, does not end the wait either.

**Run:** the module with a probe that is never answered, on 4bc3b43d: after 20 s `take()` still waits; 3 s after the cancel it still waits; a new `take()` waits as well.

**Severity:** P2, only with the setting on. **How sure:** certain for the code; how often it happens depends on the browser.

**Fix, an idea:** a limit of some seconds for the probe, after which the browser counts as one whose cache cannot be asked; the wait in `take()` ends with the caller's signal, without spoiling the shared answer for a later try. The request after it, for the file itself with `only-if-cached`, has the signal and no limit: the same stall there deserves a look.

### Fix agent answer

Fixed in a43cdffcdbb5dbcd2288ae3e4453e10e24c51b60. Tests first, seen failing (`publicfiles.test.js`, eight named C665; `publicfiles-check.mjs`, the case `probe`, which only WebKit on Linux really meets).

- The probe has a limit of 1.5 s and its request is then ended. No answer by then: every eligible file of the visit comes from our server, none from the bucket. A later answer changes nothing.
- The probe has no file's signal in it. Each file's wait for it ends at once at that file's own stop; the others, and a later try, still get the answer.
- The look for the file itself has the same limit and ends at a stop at once. The first one without an answer settles it for the visit, so the wait comes once and not for each file.
- The other waits of `publicfiles.js`: a stop now ends the request and the reading of the body also in a browser that does not heed the signal (the 6 s look bounded them already). `subtle.digest` had neither: it now has a window of 6 s and the stop. No timer and no listener stays behind.
- Not changed: `fetchGame` in `onecopy.js` also asks with `only-if-cached` and no limit. That is main's way to our own server; it has the signal. In a browser that sends it over the network it is the download itself, and a limit there would cut off slow lines.

### Reviewer verdict on C665 (2 January 2027, a43cdffc): **Fixed.**

Run with the module, each case with a request that ends at its signal and one that never ends: the probe stalls, the look for the file stalls, the bucket does not answer, its body stops. Six files at once and one later; a cancel after 300 ms while another file goes on, then a new try.

- The stalled probe and the stalled look end after 1.5 s, once for the visit; a later try does not wait. The bucket's stalls end after 6 s.
- The cancelled file ends at 0.3 s in every case, the other goes on, and the new try gets its answer. Nothing was left unhandled.
- The real page with a probe that is never answered: 6.4 s in place of 5.3 s, all from our server.

The same look in `fetchGame` has no limit, as the author says. It hangs in the same way with the setting off (run), so this branch does not make it worse.

## Second look (2 January 2027, 4bc3b43d)

`_admins`: read, nothing wrong found. Only the preview's gate says that the visitor is an admin; every other way to `serveFiles` has no admin, so the main site names the address to nobody, and any other last part turns the setting off. No page file changed since bfcd9020. I did not run its tests again; the author's are green, GitHub's Web run was still going.

C659, C661 and C665 were open on this head; all are Fixed in a43cdffc. With `_admins` C659 meets only admins, so a trial for admins may start with it open: it would show how fast the real bucket answers. C661 must be fixed before anyone makes the key.

## Third look (2 January 2027, f7241275, holds main 984a8d68)

Read: the three new commits and how each conflict of the merge was solved. Nothing wrong found.

- **The setting off:** main's page beside this one again: the same requests, cache headers and keys; `files.json` differs only by `/publicfiles.js` and the release.
- **A browser that asks the server for each look:** now a slow bucket is noticed there too. Chromium made to behave so, the real sounds, our server at 3 MB/s: a bucket that answers after 1 s gives 7.4 s, one of 200 KB/s 8.9 s, one as fast as ours 5.3 s with every sound from it. The usual browser as before: 5.3 s and 7.5 s. The stalls, cancels and retries of C665 again: none waits without end.
- **The merge:** both sides kept: the unused files served but not listed, the page's two new files, the sha256. `publicfiles`, `publicfilestool`, `smallerdownload`, `server` and `previewplayers` tests: 85 pass, 0 fail.
- **The upload tool:** a dry run on the real game folder: 135 files, 135 objects, 54.6 MB packed, in 36 s here; also with Node 20.
- **The key with the role ReadWrite on this one bucket: all right.** Tigris says of the role: "read/write to selected buckets without bucket administration". If the key got out in its minutes, someone could delete or change the public files; a page takes only a file with the right sha256 and else asks our server, so no player would get a wrong one. The players' saves are in another bucket. Two steps less is worth that.

**Not run on this head by anyone: Firefox and WebKit.** Both were green on a43cdffc. The change since then works only with the setting on, but for one line that measures a time. So I see no risk for the merge with the setting off; before the setting goes on for players, both should run.

## The orchestrator's questions

- **The setting off:** nothing changes (above). The offline copy holds one page file more.
- **Wrong bytes:** never used or kept in any path I read: a file is checked whole before the page gets it, for the files in the cache and those in memory; two tabs write the same right bytes under the same name; a failure asks our server. WebKit ran on GitHub.
- **A weak line that is the player's own:** no needless second download. One line shared by all files: 500 KB/s and 250 KB/s, whole starts, every sound from the bucket, no byte twice; 80 KB/s, watched for five minutes, the same. A line that falls from 3 MB/s to 150 KB/s in the middle: the bucket is left alone once, and 1.2 MB came twice. That is small, and it happens once in a visit.
- **Data saving:** nothing of its own, and nothing needed: the same files, the same size.
- **The upload tool:** it refuses the private bucket by name, the site's key, a bucket with any other object, and every file that is not the manifest's; it never writes over an object. One condition: `BUCKET_NAME` must be typed right; if it is not, the key's own policy and the look at the objects still stop it. It prints no key.

## Small points (no answer needed)

- The server's line "public game files: … went out from this server" waits for a quiet minute, so on a busy site it may come late and hold many visits at once.
- The offline copy keeps the `files.json` of the day it was made, and turning the setting off makes no new release. A page that starts from that copy may still ask the bucket for a file it lacks. It falls back as always.

## What can a player no longer see or do after it?

Nothing.
