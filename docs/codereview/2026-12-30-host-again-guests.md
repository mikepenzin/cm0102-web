# Review: claude/host-again-guests @ 30c273a2, then 7c950b24, 2758c016 and 6262fcf9

30 December 2026, by the second reviewer. Base: main b84ac7ec. One commit, the page only.

**Verdict on 6262fcf9: ready to merge once its CI is green; C394 and C395 are Fixed, no other finding (last sections).** On the first commit it was: the change is right; not ready until the two small findings below (C394, C395) are answered. No crash, no
save and no payment is touched. The exception to C170 holds: apart from the return within 5 minutes, I found no way for
an unlisted hosting to keep a code that was in Open games.

**Read:** the whole difference of `web/online.js` and `web/onlineui.js`, the relay's take-back and join
(`web/online.mjs`), `web/reloadpause.js`, the restart paths of `web/loader.js`, `src/recomp_rt/win/net_lobby.c`, C170 in
`2026-12-16-online-button-open-games.md`, and the original's Restart Game (addresses below).

## The question asked: can an unlisted hosting keep a once-listed code outside a reload within 5 minutes?

| Way | Result | How known |
| --- | --- | --- |
| Reload, then hosted again within 5 minutes | keeps the code (the purpose) | run |
| A second reload, 200 seconds after leaving | keeps it again: each return uses up the mark, each reload sets a new one | run |
| The hosting closed in the page, then hosted at once | new code, and the host is told | run |
| The game's own Restart Game, then hosted again | new code | read: `restart_game` 0x68dbc0 calls 0x5cc7d0, that calls `free_game_data` 0x82ff40, whose first call (0x82ff46) is `end_network_session` 0x7ff5f0, which destroys the Network object (0x77a890, sends the BYE). The hosting is closed before the page loads again, so the page's advice "host again for a new code" works |
| Host again of another career while hosting | new code: `online.stop()` without the reload mark (onlineui.js:513) | read |
| The page closed (not reloaded), opened again within 5 minutes | keeps it | the author says so: `pagehide` cannot tell the two apart |
| The update button, or the restart after Backgrounds | keeps it: these load the page again with no clean-up by the game | read; right, the friends should come back |
| "Not now" in the Resume box, then the career hosted by hand within 5 minutes | keeps it: `online-resume-no` clears the Resume note, not the mark | read, not run |

The old listing does not come back with the kept code: 0 games in Open games while the host was away and 0 after the
return (run).

## C394: For 5 minutes My games says the code will change, and it does not

- **Where:** web/onlineui.js:557. The line is shown whenever `g.listed`; line 539 (`hostAgainCode`) knows of the 5 minutes, this
  one does not.
- **What goes wrong:** within the 5 minutes after leaving, the row of a career that was listed says "This code was in Open
  games. Host it unlisted and it gets a new code." That is now untrue. A host who wants a private game reads it, hosts
  again unlisted, and keeps the public code. Once Host again is pressed the same row says both things.
- **Seen:** the page of online-check.mjs with a listed career whose `left` is now, Host again pressed with no walk. The row
  read: "This code was in Open games. Host it unlisted and it gets a new code." and, below it, "Your friends' link and code
  stay the same: they open it and type their manager passwords."
- **Severity:** P3. The line over the link after hosting does tell the truth.
- **How sure:** sure, by run.
- **Fix:** show the line only when `online.hostAgainCode(g.key, false)` is `'new'`. No new text is needed.

### Fix agent answer

Fixed as you say (web/onlineui.js, `hostedRow`). The check in online-check.mjs ("C394") failed first: within the 5 minutes the row says
only that the code stays; after them, that it changes.

### Reviewer verdict (30 December 2026, 2758c016): **Fixed**

`online-check.mjs` with the new C394 check, run here: ok. Within the 5 minutes the row says only that the code stays, after them that it changes.

## C395: After the return the public code lets in more strangers than while the game was listed

- **Where:** web/online.js `mayKeep`, with the relay's `atLimit` (web/online.mjs:297, 395, 603), which counts only while the
  game has a listing.
- **What goes wrong:** a listed game lets in people from Open games only up to the number the host chose (2 players by
  default). After a return the game is unlisted with the same code, so that limit is gone: whoever still has the list's link
  gets in, up to the relay's 16. On main the new code kept them all out.
- **Seen:** a scratch test on the real relay with stand-in games. Four strangers used the list's link:

  | | Before | After |
  | --- | --- | --- |
  | this branch, reload and return | 1 of 4 got in | 4 of 4 |
  | main b84ac7ec, reload and return | 1 of 4 | 0 of 4 (new code) |
  | both, the host unticks the listing | 1 of 4 | 4 of 4 (as before this branch) |

- **Severity:** P3. A game password still stops them, the line over the link says "anyone who saw it can still join", and
  unticking does the same on main today.
- **How sure:** sure of the relay's answer, by run. Not run with the real game.
- **Fix:** none is needed in the code if this is meant. Then name it in the research doc and in the handoff's "what can a
  player no longer do", since the owner decided C170: a host who chose 2 players can get more after a reload. If it is not
  meant, the number has to outlive the listing on the relay, which is a change of the relay and a separate step.

### Fix agent answer

Fixed, on the relay (web/online.mjs): the host's number (`openMax`) now lasts as long as the game keeps its code, so also after the
return, and after an untick. A guest who came from the list comes back marked so (`via=open`) and takes the place again. The test "C395"
in opengamespage.test.js failed first, for the untick and for the reload. Two limits: it works only once the relay is deployed, and a
relay restart forgets the number. Someone who types the code by hand counts as a friend, as before (C169).

### Reviewer verdict (30 December 2026, 2758c016): **Fixed**

Run here on the branch's relay with stand-in games, the host's number being 2: after the return 1 of 4 strangers with the
list's link got in (it was 4 of 4), and 4 of 4 friends by code. When the guest left, the place was free for one more. After a
second return: 1 of 4 again. After the hosting was closed and opened with a new code, never listed: 3 of 3, so no old number
stays on it. It works only with the new relay (see the third commit below).

## Small points (no answer needed)

- The invite stays set after its game is gone, so each later load of the network list repeats "This link opens no game now…",
  also when the friend is by then looking for another game (by reading).
- `newLink` compares by the career's name and database, so a brand-new career with an old one's name is also told that its
  link changed (by reading).

## What can a player no longer see or do after it?

- Within 5 minutes of leaving the page, a host no longer gets a new private code just by coming back (the author names it).
  Closing the hosting, or Restart Game, still gives one.
- After such a return, the limit on strangers from Open games no longer holds (C395).
- "The host is back." no longer shows when the friend's wait has run out; it was untrue then.
- Nothing else found.

## Run here

- A scratch test on `opengamespage.test.js`'s helpers (not kept): the runs named above, on this branch, and the strangers'
  count also with main's `online.js`.
- `online-check.mjs`: 166 ok, all ok. Unit tests of online, opengames, reloadpause, invitenote and i18n: 167 pass, 0 fail.
- CI on 30c273a2 when I last looked: 10 checks green, 2 still running, none failed.
- Not run: the real game with this branch, Firefox, Safari, a phone, a PC friend, the public relay.

## Second commit, 7c950b24 (30 December 2026)

**Verdict: the added part is right, no new finding. C394 and C395 are still open on this head, so not ready yet.**

What it adds: the host's own tick or untick of Open games goes on over a reload, and a friend whose wait ran out is told to
ask for the link.

- Run, a scratch test on the real relay with stand-in games (not kept): a career of two managers ticked by hand comes back
  listed with the same code. Unticked, with one manager, it comes back unlisted, also after a second reload. After 301
  seconds the default decides again, as on main. The nickname and the number of players are not in the record; the page
  sets them from its own store (onlineui.js:363, by reading).
- `online-check.mjs`: all ok, 167 ok. A first run was cut off by my own time limit of 280 seconds, not by a fault. Unit
  tests of the same groups as above: 169 pass, 0 fail.
- C394: unchanged, line 557 still says that an unlisted hosting gets a new code.
- C395: narrower now. A host who ticked the listing comes back listed, so the number holds. It remains for a game listed
  only by default that comes back with several managers, and for one the host unticked (as on main).
- Not run: the real game with this commit (the author did not either), Firefox, Safari, a phone.

Small points (no answer needed):
- Between the reload and the hosting, the Online window shows the listing ticked (the default), though a stored untick will
  make the hosting unlisted (run: `listingInfo()` gives `on: true` while idle). The window is right once the game is hosted.
- The relay also ends a friend's link with 4000 when the host is back but that friend's channel cannot go on
  (online.mjs:714, :757). The friend then reads that the host did not come back in time (by reading; rare).

## Third commit, 2758c016 (30 December 2026)

**Verdict: ready to merge once CI on this head is green. No new finding.**

The branch now changes the relay too (`web/online.mjs`, `openMax`), so for whoever deploys it:
- Until the relay is deployed, C395 is as first described: with the new page on the old relay, a game back from a reload lets in
  everyone with the list's link. A relay deploy ends every running online game (skill `online-play`), so its time is the
  orchestrator's to choose, and the relay before the page is the better order.
- The present live page works with the new relay: the relay's answers are the same, and `game_full` is one it knows (by reading).

What can a player no longer see or do after it, besides the points above: once the host unticks Open games, people who still
have the list's link get in only up to the host's number, not all of them as today. They read that the places from Open games
are taken and that a friend with the host's link can still join. Friends by link or code are not limited.

Run here: the scratch tests named under C395; `online-check.mjs` all ok (168 ok); the unit tests of online, opengames, reloadpause,
invitenote and i18n: 170 pass, 0 fail. CI when I last looked: still running, none failed. Not run: the real game with the
second and third commits (nor did the author), Firefox, Safari, a phone, a PC friend, the public relay.

## Fourth commit, 6262fcf9 (30 December 2026)

**Verdict: ready to merge once CI on this head is green. No new finding.** CI on 2758c016 ended green (14, and 1 skipped).

The page now also holds a game that is reloaded at Manager Status, for a career it restored itself (`restored`,
web/reloadpause.js).

**The question asked: can `restored` offer to resume a career other than the one being hosted?** Run on the real
`createReloadPause` with a stand-in for the hosting:

| Case | Resume offers |
| --- | --- |
| Restored, hosted, reloaded | that career |
| Another game name is hosted | nothing, the game ends as before |
| The hosting closed, then one of the same name opened | nothing |
| The online save names another career than the restored one | the one the online save names |
| Career A restored, never opened online, then career B restored and hosted | B |
| Career A restored but never opened online, then another game **of the same name** opened by hand in the same page | **A**, until the first online save |

So only the last case, and it is narrow. The walk also ends well when the saves' window closes after Ok, or when any game is
made meanwhile (src/recomp_rt/win/play.c:272, :311), so it does not prove that this save was opened. No save is
written or lost by it: the Resume box names the files, and the host can answer Not now. Small, no answer needed. If wanted: drop
`back` too when a hosting that never opened closes.

Small point (no answer needed): `back` is also dropped when the hosting is only registering again (after a relay restart), seen at
one tick of the page's clock (run). A reload at Manager Status after that ends the game as it does today.

What can a player no longer see or do after it: a host who closes the page for good at Manager Status, in a career the page
restored, no longer ends the game for the friends at once; they wait up to 5 minutes, as they do later in the game.

Run here: the cases above; `online-check.mjs` all ok (168 ok); unit tests of online, opengames, reloadpause, invitenote and i18n: 171 pass, 0
fail. By the author's report, played in the real game with a local relay: the return of a guest from the list and of a friend by
code, the refused stranger, the return at Manager Status, the wait running out, and the new code later. I did not repeat that.
Not run by anyone: Firefox, Safari, a real phone, a friend on the PC game, the public relay. CI on this head when I last looked: 10
running, 2 green.
