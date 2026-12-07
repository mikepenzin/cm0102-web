# Review: claude/sync-tab-release (2026-12-07 16:55 UTC)

Branch claude/sync-tab-release, head aadd7ebd97ae493fbd5ea1199e230bc021f11738: one commit on main 68f4dcb. Main is now
9a905c6e, which is not merged in yet. I read the diff and the code it relies on: account.js createCloudSync (call, up,
down, once, run, remove), direct.js upDirect and downDirect, cloud.mjs (the 409 check, stampOf, the direct presign),
loader.js (tabGame, drawPaused), saves.js (Delete, Remove from the cloud), sw.js, and server.mjs files.json.

Answers to the orchestrator's questions:

(a) Paths where an old-engine tab could still move a save after a promote: none found.
- Every save-moving call of the sync goes through `call`, which adds x-cm-game and pauses on 409 reload:
  - the list (GET /api/saves);
  - up() through the server (PUT);
  - remove() (DELETE).
- The direct ways go through `call` as well:
  - upDirect: ?direct=put and ?direct=done (direct.js:24, :37);
  - downDirect: ?direct=get (direct.js:53).
- The store's own PUT and GET use absolute URLs, so `own` is false and no header is added. They only follow a link
  that the server just signed after its check.
- A promote that falls between the signed PUT and ?direct=done leaves the upload in incoming/, with no commit. The done
  call gets 409, and nothing replaces the save.
- A promote that falls between ?direct=get and the store GET reads the version the old server listed. If-Match pins
  it, and a newer upload of the same name gives 412.
- The server checks before any work (cloud.mjs, after hasCloud). It answers 409 to every /api/saves call of a
  Cloud-Saves account except:
  - ?file=1, the player's own download to a file on the device: no user folder involved;
  - POST ?unsent, a note with no save bytes.
  The kept-saves list and Download of an account without Cloud Saves (account.js:737, :764) read without the header
  and are let through by `(!readOnly || hasCloud)`. Those also go to a file, not the user folder.
- The race between files.json and the engine: the engine URL comes from files.json's version (loader.js engineUrl),
  and sw.js keeps an engine "under its version". So a tab cannot hold a new files.json with an old engine. If files.json
  comes from the kept copy, the engine is the old one too, and the server of the new release answers 409. If the
  engine fetch lands after a promote, the tab's release (old) differs from the server's, and it pauses: safe either way.
- Note, not a finding: during a rolling deploy, a tab of the new release whose call reaches a machine still on the old
  release also gets 409. It pauses until a reload, and the message names the old release as "another version". That
  is transient and safe.

(b) Nothing local is lost, and the saves go up after the reload:
- While paused, `once` returns at once. An up() that meets the 409 throws the paused error (err.again false), which
  ends that sync before keep() changes anything for that save.
- The user folder and the vault are untouched. After the reload, planSync sees the local saves that are not in the
  cloud and sends them, stamped with the new tab's release. That is right on the main site after a promote, since the
  new engine loads the old saves.
- syncrelease.test.js covers a refusal mid-upload: the sync pauses and the save stays.
- But see C41: Delete and Remove from the cloud of a save that is in the cloud are refused while paused.

(c) PAGES_BEFORE_RELEASE_HEADER = '0.8.1' as a constant: acceptable. It records a fact, the release live when pages
began sending the header, which an environment variable should not be able to change later. It holds only if this
branch is deployed to main while main runs 0.8.1, and before any promote. Suggest one line in web/deploy/README.md's
promote steps: "--promote only after main serves x-cm-game (this branch deployed)". Optionally promote-guard.sh could
check that main's /files.json has `game`. Preview tabs opened before the deploy will get one needless reload, which is
harmless.

(d) Tactics: no need to gate them while the .tct format is the same across releases. The pause exists because a save
of the new engine must not reach the old one, and a tactic file is not engine-specific. If a release ever changes the
tactic format, gate /api/tactics the same way (and data sets, if the database format changes).

(e) Losses beyond cloud sync while paused: C41 (deleting or removing a save that is in the cloud). Play, save, load,
Download and Upload are unaffected.

(f) The four new texts (the paused message, Reload, the reload question, "Reload to sync") are in all nine tables.
I18N_STRICT i18n-check: all ok (13 ok). The paused error itself is not translated (C41).

Tests on aadd7ebd, in a separate worktree:
- web/ npm test: 397 pass, 0 fail (with syncrelease.test.js).
- i18n-check (I18N_STRICT=1): all ok (13 ok).
- cloud-check: all ok (119 ok).

## C41: while paused, a save that is in the cloud cannot be deleted or removed from the cloud, and the refusal is in English

- Commit: aadd7ebd.
- Files:
  - web/account.js:220, `PAUSED = 'cloud sync paused until the page is reloaded'`;
  - web/account.js remove(), now through `call`, which throws PAUSED;
  - web/saves.js:611, Delete: `if (inCloud) await cloud().remove(f.name)` before `FS.unlink`;
  - web/saves.js:593, Remove from the cloud.
- What goes wrong: a Delete of a save in the cloud awaits cloud().remove first. While paused, that throws, so the local
  file is not deleted either. The player gets "{name} was not deleted: cloud sync paused until the page is reloaded".
  Remove from the cloud fails the same way. The reason is errText(err), the English message used as a key, and it is
  in none of the nine tables. So a German player reads "… wurde nicht gelöscht: cloud sync paused until the page is
  reloaded".
- Failure scenario: a tab stays open across the promote. The player tidies Saved games and presses Delete on an old
  save that is in the cloud. It stays, with a half-English refusal. Deleting a save is something the player could do
  before and cannot now, beyond the cloud sync the pause was meant to stop.
- Severity: P3 (a loss and an untranslated text; no data lost).
- Suggested fix, either of:
  - While paused, refuse with a translated text that says why and offers Reload, for example "{name} is in the cloud:
    reload the page to delete it there too", and test it in syncrelease or cloud-check.
  - Delete here at once, and record the removal (state.saves[name] = { removed: true, … }, as remove() writes) so that
    the reload's first sync deletes the cloud copy. That needs care: the cloud copy is the new release's view, and the
    reload's plan must not bring it back down.
  At least, put PAUSED (or a key of its own) in the tables.
