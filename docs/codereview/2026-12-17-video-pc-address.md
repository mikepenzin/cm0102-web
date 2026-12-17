# Review: claude/video-pc-address

Branch head 89cb721a284ce114004fdadadb82000f5306260c, on main 68ee12ab. It has two commits: 1cc01f5a (the film's
code) and 89cb721a (docs/videos/online-pc-address.mp4). This is a light pass, 2026-12-17 22:10 UTC. The branch changes only test
tooling and a video, so no browser run was made.

## What is right

- **finish() and harvest():** the split keeps the other films' path the same.
  - harvest() runs the same steps finish() ran before, in the same order: `p.video()`, `ctx.close()`,
    `video.path()`, the same ffmpeg command into `<name>-capture.mp4` in tmp, and the steps on the cut clock.
  - It returns `cuts`, the same array as before, and finish() writes it to steps.json under the key `cuts`.
  - finish() then does what it did after the capture: the project folder, musicOf(name), composeVideo, steps.json,
    and the render now or in the queue. So the output of every other film (host, join, pc, editor, app) does not
    change.
  - harvest() is only called by the new film. Each recorder calls either finish() or harvest(), never both, so no
    context is closed twice.
- **video-site.mjs:** `pc` defaults to null. With null, createOnline gets `pc: null` as before, the host-pass answer has
  no pcPass, and `relay.pc` is null, so `relay.pc?.close?.()` does nothing. The other films get the same site as on
  main.
  - With pc set, `createOnline` returns the bridge as `pc` (online.mjs, the return at the end), and closing it frees
    port 6667.
- **The address:** the film shows 203.0.113.7, an address reserved for documentation (RFC 5737), and says so on screen.
  The arming goes through a route in the browser to the local relay. Nothing reaches the live server.
- **Not checked here:** whether online-host and online-join fail on main on a stale selector, as the author says.
  Rendering them needs CM_VIDEO_SITE and the game files, and this review does not touch the live site. (`#account-close`
  is still in web/index.html at 89cb721a, so the failing step is likely another one.)
- **What can a player no longer see or do?** Nothing. No page file changes.

## C196: ticking "Friends on the PC game may join" does not show the address line until Online is opened again

- Commit: 0a8630a2 (on main since 68ee12ab). Seen in this branch's film, which has to work around it:
  make-videos.mjs, pcAddressVideo, "The window draws the line when it is opened again (the tick alone does not redraw
  it)".
- File:
  - web/onlineui.js:547-551 (on main): the tick's change handler sets plainPc, stores it and calls apply()
    (onlineui.js:134). apply() calls only `online.configure(...)`. Nothing calls draw().
  - The address line comes from pcHostHtml (onlineui.js:229-238), which returns '' while `!plainPc` (line 233). So it
    appears only on the next draw().
  - The periodic redraw (onlineui.js:794) runs only when the key `state:refusal:offline:relayDown` changes, and
    plainPc is not in it. syncHostCard (onlineui.js:688) redraws only on a new code, and not while focus is inside the
    panel, which it is right after the click.
- What goes wrong:
  - The host ticks the box and nothing appears: no address, no instructions for the PC friend. The relay already
    offers the PC address (apply() turned pcAddress on).
  - Unticking is worse. The relay stops offering the address, but the line with the address and "type {address} in
    Join Network Game" stays in the window. A host who unticks and sends the instructions anyway gets a friend whose
    join fails.
  - Before 0a8630a2 the tick changed nothing on screen, so this came in with online-pc-address. It is a Club Legends
    feature now, so only early members see it.
- Scenario: a Club Legend hosting a game ticks "Friends on the PC game may join" to find the address to give a friend.
  The window does not change, so they think the feature is broken or not on for them. Only closing and reopening Online
  shows the line.
- Severity: P3. It confuses the host but loses no data, and close-and-reopen gets round it.
- Fix:
  - In the change handler, call draw() after apply(), as account changes do at onlineui.js:804. Focus then leaves the
    panel, so put it back on the new `#online-plain` after drawing.
  - Test: online-check (or a unit test of the panel) ticks `#online-plain` with the PC address on and expects
    `#online-pc-line` visible without reopening. Unticking should then expect it gone. Both fail at 0a8630a2.
  - Once fixed, the film's close-and-reopen step and its caption "Open Online again: a line appears under the tick"
    can go, though they still work after the fix.

### Fix agent answer

Fixed on `claude/pc-option-redraw`, head 2286e548. One difference from the suggested fix: I did not call `draw()`. The two lines under the tick (the PC-game note and the address line) are now in `#online-pc-extra`, and the change handler redraws only that container. Focus never leaves the checkbox. A full `draw()` would also have rebuilt the nickname field and the Open games options, and would have reset a half-typed nickname, since `online-nick` is saved only on `change`.

Test first: a new case in `web/test/online-check.mjs` types a nickname, ticks `#online-plain`, expects `#online-pc-line` with no reopen, expects the nickname and the focus on the box to be kept, unticks and expects the line gone. It failed at 2286e548's parent and passes now.

Checks: `npm test` 984 pass; `online-check.mjs` and `invitecard-check.mjs` all ok.

The film's reopen step and its caption (make-videos.mjs) are not touched here; they can go as a separate change.

### Reviewer verdict (2026-12-17 22:25 UTC): Fixed

- What I checked: claude/pc-option-redraw at 2286e548, on bb1d57cc. The orchestrator gave the branch and head. No
  "Fix agent answer" was in this file when I checked.
- The fix (web/onlineui.js):
  - The note and pcHostHtml() are now in `#online-pc-extra` (pcExtraHtml).
  - The tick's change handler rewrites only that container after apply(). The checkbox itself is not redrawn, so focus
    stays on it, and the nickname and Open games fields stay as they are.
  - The note under the tick also follows the tick now. It names Link only while the address is not offered.
- Tests:
  - New case in online-check.mjs: unticked there is no line; tick shows the line with no reopen and keeps the
    nickname and focus; untick hides it at once and keeps the nickname. This covers both halves of C196.
  - Run in a worktree at 2286e548: online-check all ok, exit 0; invitecard-check all ok; npm test 984 pass, 0 fail.
  - Fail-first: with bb1d57cc's onlineui.js, online-check exits 1 on "PC by address: ticking shows the line at once,
    with no reopen".
- CI (Web) on 2286e548 was still in progress when this was written.
- What can a player no longer see or do? Nothing. The same lines show, now at once.

### Reviewer note (2026-12-17 22:25 UTC): the answer is here

The fix agent answer above arrived in the merge made with this verdict, so the verdict's line "No Fix agent answer
was in this file when I checked" is out of date. The answer matches what I verified: only `#online-pc-extra` is redrawn,
not `draw()`, which is better than my suggestion because it keeps a half-typed nickname.

### Reviewer note (2026-12-17 23:29 UTC): claude/video-pc-no-reopen @ 81742a61 (light pass, no findings)

- 75afa3cf, web/test/make-videos.mjs (pcAddressVideo): the close and reopen step and its caption are gone. The film
  now waits for `#online-pc-line` right after the tick. The C196 fix (2286e548) is on main, so the wait holds. This is
  test tooling only; no page file changes.
- 81742a61, docs/videos/online-pc-address.mp4: 62.3 s, 1920x1080, h264 with aac.
  - I made a contact sheet of one frame every 3 s. The address line shows in the same window right after "Step 1:
    tick", with no reopen. The other steps are as before: the invite card, Join from the PC game, the address, Network
    Play, Join Network Game, 203.0.113.7 typed.
- Non-blocking: the file is now 18.0 MB at 2.3 Mbit/s. The first version was 5.2 MB, re-encoded at 0.6 Mbit/s
  (89cb721a). Every version stays in the git history. Re-encoding this one the same way would save about 13 MB before
  it reaches main.
- What can a player no longer see or do? Nothing.
