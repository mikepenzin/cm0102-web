# Review: claude/stale-join-code (online play: an invite is used once)

Branch head 636b85bf542a48bccfd278d32226bb0a280dd05e (one commit). Full review, 2026-12-17 19:10 UTC.

The paths checked:
- **Memory reload at start** (refusedAtStart, then reloadOnce and location.reload): before the engine takes the invite,
  the reload finds it in the tab's note (sessionStorage, 10 minutes at most). If the reload comes before mountOnline
  has run, the address still has ?join. Either way the invite is kept.
- **Update hop** (hopNow and hopAddress): the hop goes to the other address, whose sessionStorage is separate. So
  hopAddress copies the cleaned query and adds the pending invite back (withInvite). On the way back, ?join is in the
  address and takeInvite writes the note again. The "fresh" mark is taken out at the module top, before mountOnline.
- **"Open in a new tab"** (fail-newtab): a noopener tab does not get this tab's sessionStorage, and withInvite passes the
  pending invite on.
- **restartTo joins**: Join, Open games (via=open) and the friend's rejoin after the host's reload-pause (takeRejoin)
  all load /?join=...(&via=open). takeInvite keeps open in the note. browser_reload_resume now looks for ?join= among
  the friend's navigations, since the address loses it at once.
- **Reload-pause Resume and Host again**: these are the host's paths and use their own notes (reloadpause.js,
  cm0102-host-again). The host's address no longer keeps an old ?join, which is the bug fixed.
- online.configure merges (Object.assign), so onInviteTaken stays when other settings are added.

Tests at 636b85bf:
- invitenote.test and onlinepage.test 33/33. npm test 941 pass, 0 fail.
- online-check all ok. With the merge-base's loader.js and online.js swapped in, it fails "an invite link: the address
  loses join and via ..." and "after the engine took it, a reload does not invite ...".
- Not run here: browser_two_pages, browser_reload_resume and browser_host_again. They are real-engine runs, which stay
  the author's (CLAUDE.md); the handoff says the author did not run them either.

What can a player no longer see or do? See C191.

## C191: a friend whose page reloads or restarts mid-game no longer goes back into the host's game (Needs the owner)

- Commit: 636b85bf
- File: web/online.js (takeLink, the onInviteTaken call) together with web/invitenote.js (inviteTaken) and web/loader.js
  (mountOnline, takeInvite; fail-newtab).
- What goes wrong: on main, ?join= stays in the friend's address for the whole session. So any reload or restart of the
  friend's page mid-game walked the engine back into the host's game. Now the note goes as soon as the engine takes the
  invite, and the address has none. After that:
  - a manual reload of the friend's page starts normally;
  - so does the out-of-memory box's "Start again" (loader.js, location.reload);
  - and "Open in a new tab" (pendingInvite is null by then).
  The friend lands at the start and has to find the link or code again. My games' "Join again" would help, but it is
  Club Legends first (MINE_KEY, locked for others).
  - The handoff flags the manual reload.
  - The two restarts the page makes by itself (Start again, a new tab) are the same loss, and the player did not choose
    them.
  - This is removing something players can do, so it is the owner's decision (CLAUDE.md, "Nothing players have is taken
    away by the way").
- Scenario: a friend in a host's game on a phone hits the engine's memory limit. The page offers "Start again" or "Open
  in a new tab", the friend takes it, and the page starts at the menu instead of rejoining. On main it rejoined.
- Severity: P2 until the owner decides. If the owner accepts the change, this is Accepted.
- Fix, if the owner wants both: keep the note while the friend is in that game, and clear it when the join ends. The
  join ends when the host leaves or the game is gone, when the join is refused ("Unable To Join"), or when the friend
  leaves. The stale ?join of an old game then never comes back, and a restart mid-game still rejoins. Test: online-check
  takes the invite, marks the join as running, reloads and gets the invite; it ends the join, reloads and gets none.

### Fix agent answer

Fixed, by the owner's decision (relayed by the orchestrator, 17 December 2026): "It's ok to load online if it was the
last one, but give ability to select not online and see if user hasn't continued to online then not to jump it
again." So a restart mid-game offers the way back; it does not walk back by itself as main did. Commits 9106b831
(the choice) and 3845d54b (the page's own restarts), tests first in each.

- After the engine's take, the tab's note follows the joined game while its relay link is live. `online.js joinedCode`
  reads it, and `invitenote.js joinWatcher` renews the note each second. With no sign of the game for 2 minutes, the
  note goes.
- **A reload**, and **Start again** in the same tab (`location.reload`): the next page shows a card, "Back to the online
  game (CODE)" or "Not now: my own games". There is no countdown, so a window that reopens while nobody looks stays on
  the player's own games. Back joins as the code does (asked first while a game runs). The note goes as the card is
  offered, so Not now, the × or anything else means no later load offers it.
- **Start again through the hop**, and **Open in a new tab**: neither page has this tab's sessionStorage. `hopAddress`
  and fail-newtab now add `?back=<code>` (and `via=open`) when the tab is in a live joined game (`wayBack`, `withBack`).
  The new page takes it out of its address and offers the same choice. It never adds `?join` after the take, so
  nothing walks.
- **Cleared:**
  - the join link ends (the host left, the game is over, the friend leaves for a save or the menu); a page that is
    leaving does not count as an end;
  - the lobby says the invited game is gone (`unknown_game`, new `onInviteGone`);
  - the 10-minute limit before the take, and the 2-minute live limit after it.
- **Tests:**
  - invitenote.test.js: the choice is offered once and never walks; it lasts only while the game is live; the game
    ending clears it; leaving keeps it; the game gone clears it; the hop and a new tab carry `back`, never `join`.
  - onlinepage.test.js (real local relay): `joinedCode` while live and after `linkClose`; `onInviteGone`.
  - online-check: after the take, a reload shows the choice and does not walk; Not now then a reload shows nothing; Back
    loads the invite; `?back=` shows the choice and leaves the address.
  - page-check's out-of-memory case: Open in a new tab opens this address with `back=K7M2Q9RT` and no `join`.
- **Texts:** the three in all ten languages. No feature key: it is a fix to joining, which is free for everyone.
