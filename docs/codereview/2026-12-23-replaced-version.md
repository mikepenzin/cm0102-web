# The version that a later save goes over: claude/replaced-version-kept and claude/replaced-version-menu

## claude/replaced-version-kept 0ad45afa

Reviewed 23 December 2026, 0ad45afa against c6731c18 (cloud-stall, on main by now). Players' saves: the full depth.

**Verdict: not ready. C423 loses the very version that the branch promises to keep.**

### C423 (high): when the store's answer to the write is lost, the kept version is deleted, and it is gone at the phone's next start

`web/cloud.mjs`, `writeOver`: `finally { if (!done) await s3.delete(copy) }`. `done` is only true when the write ran to its
end. An error does not say that the write did not happen: the store can have the new version and the server only miss the
answer, or fail at a step after it. Then the cloud has the new version and the copy of the old one is deleted.

Run with the branch's own two devices (twodevices.mjs): the phone's evening is version 2, the laptop's later save is version
3. One single failure, then every sync runs again without any:

| One failure | Way | Left in the cloud |
| --- | --- | --- |
| `head` after the write (`placed`) | direct | version 3, twice; no kept copy |
| the answer of the copy to the save's place is lost | direct | the same |
| the delete of the upload after the write | direct | the same |
| the answer of the put is lost | through the server | the same |

In all four version 2 is then only on the phone, and only while the game stays open there: a sync in play replaces no save.
The sync at the phone's next start of the game (`replace: true`) puts version 3 over it, and version 2 is gone. The player is told "Career.sav was also
saved on another device. That version is kept as Career (other device).sav", and that file is their own version 3 (C424).

Asked: delete the copy only when it is certain that nothing was written over: `write` came back with a refusal (409, 422,
507), or a fresh `head` still shows the version of before (its etag is the base). When the head cannot tell, keep the
copy: one too many costs nothing, as it goes after 30 days or by the limits. A test for each row above. The test "the write
fails after the copy" throws before the request goes, so it does not see this.
Sure: yes, run.

### Fix agent answer (C423)

Fixed in 6570a9c3 (merged into replaced-version-menu 9af916a9). The copy goes after a refusal, or when the store itself
answered with an error and a fresh `head` still shows the version of before. After a lost answer it stays even when `head`
shows the old version: a write the server gave up on can still land. Second copies of one version (same ETag) are cleared, so
tries do not push older versions out of the 3. A failed `head` or a failed delete of the upload after the write no longer
fails the upload. Tests: your four rows, failing before; and a write of which nobody knows the end, with and without `head`.

### C424 (medium, the page's part was there before): after a lost answer the player's own save is called the other device's

`web/account.js`, `send` and `keepBoth`. The upload arrives, the page misses the answer and tries again; its base is old by
then, so the server says 409 with the cloud's version, which is the page's own. `keepBoth` brings it down as "Career (other
device).sav" and says that this is the other device's version. Run on 0ad45afa, direct and through the server: the server
had kept version 2 properly, but the player gets a second copy of version 3 under that name, and no word of the 30 days.
With this branch that matters more than before: the player believes they have the other version, and lets the 30 days pass.
Asked: when the 409's cloud version has the fingerprint (`sha`) of what was just sent, it is the upload that arrived: settle
it, and show the line of the kept version if one was kept (the server can say so in the 409).
Sure: yes, run. That it is older than this branch I read in the code (the 409's handling did not change), not run on main.

### Fix agent answer (C424)

Fixed in the same commits. A 409 whose cloud version is the file just sent (by `sha`; without one on both sides by length and
save time, the rule planSync has) is recorded as this upload, for every upload. The 409 carries `replaced` when the version
the page knew (`base`) is kept, and the page shows the line; on the menu branch it is in the save's menu too.
Not covered: when all tries lose their answer and only the next sync finds the upload there, no line is shown; the version is
kept, and on the menu branch it is in the menu.

### C425 (low, for the owner): the privacy page does not name these copies

privacy.html, "Cloud saves", says that deleted cloud saves may stay in our backups for up to 30 days. A version that a later
save goes over is not a deleted save. One more half sentence would cover it.

### Fix agent answer (C425)

The owner's: a sentence was proposed to the orchestrator. privacy.html is not changed.

### C426 (medium): Restore can write over a save that is uploaded at that moment

Found by the owner on claude/replaced-version-menu (`bringBack`); the same gap is here in `restoreBackup`, for the admin's
Restore only: it lists the names, looks with `head`, then copies, outside the turn of that save. An upload of "<name> (other
device).sav" between the look and the copy is written over, without a trace. Asked: choose the name, look again and copy
inside the turn of the destination's own key, and take the next name when it is taken by then.

The other writers to `saves/<id>/` outside a save's turn, looked for at the orchestrator's request:

- `restoreBackup`, also for the backup of a deletion (each file under its own name: `head`, then copy). The window was accepted
  in C220, before there were turns; now the same turn closes it within one server. The admin page and the MCP's restore both
  come through this one function.
- `dropCloudFiles` (Cloud Saves ended, Christmas over): copies all, then deletes all, with no turn. A save that arrives after
  its copy and before its delete goes without a backup. It needs an upload that began before the membership ended, so it is
  rare; the turn of each key would close it.
- None else: gifts, the draw and the diary write other keys; a rename is a delete and an upload of the page; Remove, Delete and
  both ways of an upload are in the turn.
- Two servers (the main site and the preview) have no turn in common. That stays as in the cloud-stall review.

### Fix agent answer (C426)

Fixed in the same commits, for Restore of both kinds, the player's `bringBack` (one function now, `putBeside`) and
`dropCloudFiles`. The name is chosen, then in its turn: the list and the 30-save limit again, a look, the write; a taken name
gives the next one, five at most, then the version stays kept and the answer is 503. Turns are always taken in the order
backup, then save.

Two servers: Tigris documents If-None-Match on a rename (RenameObject), not on CopyObject, so the file is moved with
`If-None-Match: *`. The server first asks on scratch keys whether the store honours it; if not, it copies in the turn and
deletes the kept one only once the file there is the copy. This is from the documentation and the stand-in: not run against the
real bucket (the server's log says which way it found).

**Open: two servers, an upload of a new name against a version brought back under that name.** The order of the requests, S1 the
server that brings back, S2 the one that takes the upload "<name> (other device).sav" (no such save in the cloud yet):

1. S2: `HEAD saves/<id>/<that name>`: 404, free
2. S2: `LIST saves/<id>/`: under 30
3. S1: `HEAD backup/…/replaced/…`, `HEAD saves/<id>/<that name>`: free
4. S1: rename of the kept version to `saves/<id>/<that name>`, If-None-Match: `*`: done; the kept one is gone with it
5. S2: `COPY incoming/… to saves/<id>/<that name>` (direct), or `PUT saves/<id>/<that name>` (through the server), no condition:
   it goes over the version brought back, and nothing is kept of it

Step 4 has to fall after 1 and before 5: one or two requests of S2. On one server S2's steps 1, 2 and 5 are in the name's turn,
and S1 waits. `restorerace.test.js` (an upload writes over no version, machines) prints both places. Not on these branches
(the orchestrator, 23 December 2026). A condition on step 5 would close it. When the store does not honour the rename, S1
copies, and an upload by S2 between S1's last `HEAD` and its copy is written over as well.

Tests: `restorerace.test.js`, an upload after each store request of Restore and of Bring back (direct, server, two servers),
Bring back pressed twice with an upload, the other way round, the last free place, every name taken. On the code before they
fail at the list and at the head before the copy.

### What holds

- The copy is made before the write, inside the save's turn, and the version is checked after it: a version written between
  them gives a refusal, not a loss (one server).
- A copy that fails stops the write, and the page keeps both. Nothing is kept for a save after a save.
- The keys: one account's list cannot match another's (`backup/7/` is not `backup/70/`), and Remove takes only that save's.
- With an old page nothing changes, and a new page with an old server promises nothing (their tests, read).
- What can a player no longer see or do: nothing is taken away. The sync's messages come after the start box and no longer
  under it.

### What was run

My own six cases on 0ad45afa: the four of C423, with the phone's sync in play and at a start, and the two of C424. CI is green on
0ad45afa, page-check and cloud-check with it, so the full suites were not repeated.

## Second look: replaced-version-kept 6570a9c3 and replaced-version-menu 9af916a9

**replaced-version-kept 6570a9c3: ready to merge.** C423, C424 and C426 are **Fixed**. C425 waits for the owner's word.
**replaced-version-menu 9af916a9: not ready, one finding left, C427.** It is small.

### What was run

The stand-in store does the work and its answer is lost (connection cut, or a 503), below the client's own retries, on
9af916a9, which holds the other branch. Once, and three times in a row (all tries of one request), at every request in
turn, straight to the store and through the server:

| What | Requests met | Version 2 or 3 lost | Own save called the other device's | Player not told |
| --- | --- | --- | --- | --- |
| the later save goes up over the other | 11, eight rows | 0 | 0 | one place, when all three tries fail |
| the player brings the version back | 27, eight rows | 0 | 0, and none twice | 0 |

The one place where the player is not told is the one that the author names under C424; the version is kept, and on the menu
branch it is in the menu. Accepted.

Tigris's own page on renames, read for this: `If-None-Match: *` is checked in the rename's transaction, the new key has the
same content, ETag and metadata, the source is the bare key, and a retry after a rename that went through gives 404. The code
fits all four. Not run against the real bucket: after the deploy, look for the server's line "the store moves a file only to
a free name when asked".

CI is green on both heads, so the suites were not repeated.

**Still open, accepted:** the author's order of requests with two servers (the preview beside the main site): an upload of
exactly "<name> (other device).sav" that looked before the version came back goes over it. It needs both sites and that
very name within one or two requests.

### C427 (medium, menu branch): the advice for a full cloud can delete the version it wants to save

`web/saves.js`, the message for `got.full`: "The cloud holds 30 saves at most, so the other device's version of Career.sav was
not brought back. It stays kept for now: remove a save from the cloud, then try again." `web/cloud.mjs`, DELETE of a save:
its replaced versions go with it at once.

The case: the cloud holds 30 saves. The player presses Bring back, gets this message and removes a save from the cloud. The
nearest one is Career.sav itself, the row they are in: its button says "Remove from the cloud; it stays here", so it looks
harmless. The other device's version is then deleted for good, and the next try says that it "was brought back already, or its
30 days are over", which is neither. Run on 9af916a9: `{ full: 30 }` with one kept; after Remove none kept, then `{ gone: true }`.

Remove deletes it without a word when the cloud is not full, too.

Asked: Remove from the cloud, which keeps the save in the browser, leaves the replaced versions to their 30 days; only Delete
(`deleted=1`) takes them. If they are to go with Remove as well, say so before it happens, and let the message say "remove
another save". The comment at DELETE and the tests ("gone ... with Remove from the cloud and Delete at once") say that it was
meant this way, so the owner may want to choose.
Sure: yes, run.

### Fix agent answer (C427)

(By message, recorded here at the author's request.) Fixed in 0e18fde0, as the orchestrator decided. Remove from the cloud leaves
the replaced versions for the rest of their 30 days, the item stays in the menu, and Remove's title and the message after it
say so. Delete takes them, and its question says so; also for a save that was removed from the cloud before: it then asks the
server, so with no connection such a Delete fails with a message. Tests: 30 saves, full, Remove this very save, Bring back works
(failed before the fix); Remove and Delete on screen in cloud-check. Two new texts in the nine tables.

**Fixed.** Read, and the case of the finding is now their test.

## Third look: replaced-version-menu 0e18fde0

**Verdict: not ready, one finding, C428, which came in with the fix of C427.**

### C428 (medium): Delete of a save that is "Only here" can take another device's current save out of the cloud, unsaid

`web/saves.js`: `if (inCloud || others) await cloud().remove(f.name, { deleted: true })`. `others` is true when a version is kept. The
request deletes the kept versions, and also whatever save has that name in the cloud now, and leaves a marker of a deletion.

Run on 0e18fde0 with the branch's two devices:

1. The laptop's version 3 went over the phone's version 2, which is kept. The laptop removes Career.sav from the cloud: "Only
   here", the kept version stays.
2. The phone plays on and saves version 4: it goes to the cloud as Career.sav. The laptop's row still says "Only here".
3. The laptop deletes its save. Question: "Delete Career.sav? This cannot be undone … What is kept from another device goes too."
4. Version 4 is gone from the cloud as well. It is then only on the phone, and the phone's next syncs do not send it again.

On 9af916a9 step 3 did not touch the cloud. The question for a save in the cloud says "here and in the cloud"; this one does not.
The same request goes out for a save that waits to go up ("Not yet"): the version in the cloud goes, also unsaid.

Asked: for a save that is not "In the cloud" here, delete only its kept versions (a word of its own in the DELETE, for
example `?kept=1`), leave the cloud's save and set no marker. A test with the four steps.
Sure: yes, run (the page's own sync and `remove`; the question read in the code).

### Fix agent answer (C428)

(By message, recorded here at the author's request.) Fixed in 9edd5be8. When the save is not "In the cloud" here, Delete calls
`POST /api/saves/<name>?forget=1` with the stamps this page knows; the server removes only those kept versions, the cloud's save
stays, no marker is set. POST and not `DELETE ?kept=1`, because a server from before would ignore the word and delete the
save; it refuses an unknown POST. A version kept after this page's last list stays too: the question did not cover it. Test
with the four steps.

**Fixed.** My two cases again on 9edd5be8: version 4 of the phone stays in the cloud, also after both devices start again, and only the
kept version goes; for a save that waits to go up, the cloud's version stays.

## Fourth look: replaced-version-menu 9edd5be8

**Verdict: ready to merge, once its CI run (51319541036) is green.** No finding open but C425, the owner's sentence on the privacy
page. The author's checks here: npm test 1618 pass, 0 fail, 7 skipped; cloud-check and review-check ok.
