# Resume gave the game a new code, and the friends waited on the old one (30 December 2026)

**Fault.** A new network game has no managers yet, so it is listed in Open games by default. After the host's page reloads, the
restored career has its managers, so it is not listed by default (`listDefault`, web/onlineui.js). By rule C170 an unlisted hosting of a
code that was once listed gets a new code. So Resume opened the game under another code: the friends' pages waited on the old one, which
the relay held for 5 minutes, and neither side was told. The page had promised that the friends join again.

**Played** with the real game (the engine of the live site, a local relay that gives list passes, a host and two friends with manager passwords):

| Side | Before | After |
|---|---|---|
| Host, Resume about 1 to 80 s after the reload | "Your game is open online: the Online button has the invite link.", under a new code | the same code, not listed; the window says who may still know it |
| Friends who wait | "The host's page reloaded or closed. The game waits up to 5 minutes for them."; at 5 minutes "The host is back." (untrue) and the game's "The connection to the host was lost. Your club is on holiday. …" | "The host is back: joining the game again…", then Manager Status, with nothing pressed |
| A friend opens the old link after the 5 minutes | the game's "This network game is no longer in the list. Click Refresh and try again." | the same box, and the page's "This link opens no game now. Ask your friend to open the game again, or to send you the new link." |
| A friend opens the new link | Manager Status | the same |

**Not a fault.** The online save asked at Manager Status is not taken there: the game takes it at the next human turn (net_session.c).

**A reload at Manager Status** ended the game for everyone at once: the page held a game only after an online save of its own, and none can
come at Manager Status. No wait, no Resume, no word to the friends. A host who sees only Restart and Exit there may well reload again.
The page now remembers the career it restored (`restored`, web/reloadpause.js) and holds that game too; Resume opens the newest of the same
saves. A career restored by hand on the game's own screens is not known to the page: there a reload before the first online save still ends it.

**Fix.** web/online.js `mayKeep`: a host back within the relay's hold keeps the code. After that, or once the hosting was closed, C170 is as
before, and the host is told that the link changed (`newLink`). "The host is back." is said only while the friend's link lives;
when the relay ends the wait (close 4000) the friend reads "The host did not come back in time. If they open the game again, its link
may be a new one: ask them for it." The host's own tick or untick of Open games lasts over the reload too: before, an unticked game with
one manager was listed again by default. A game that was listed only by default comes back unlisted when it has several managers.

The runs that came before this one missed it: their site gave no list pass, so no game was ever listed.
**The limit on people from Open games** (C395). It ended with the listing, so an unticked game, and one back from a reload with its code,
let in everyone who still had the list's link, up to 16. The relay now keeps the host's number as long as the game has the code
(`openMax`, web/online.mjs). The page alone cannot do it: the relay counts. Whoever types the code by hand counts as a friend, as before.
Until the relay is deployed, a game back from a reload lets them in, where main gave it a new code. A relay restart forgets the number.

Not run: Firefox and Safari, a real phone, a friend on the PC game, the public relay.
