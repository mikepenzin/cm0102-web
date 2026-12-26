# Review: a No to the statistics that is sent again (claude/visit-end-numbers @ 31f1f44b, claude/account-no-live @ e5921de8)

26 December 2026, 12:20 (UTC), by the second reviewer. **One question only, asked by the author:** is there a risk in the resend, which goes with the session's cookie? The rest of both branches is not reviewed here. No server file changed in either: checked.

**Answer: yes, one, C381.** It is rare. The fix is small, and the site has the pattern already.

**Read:** `createAccountTeller` and what calls it, `setStats` on the page and on the server, the year ledger's guard. **Run:** the page's stats.js with a made-up server. **Not run:** a browser, any suite.

## C381: a No sent again can go to another account, and the first account's No is then lost

**Where:** web/stats.js `createAccountTeller` (`id() !== who`, then `send`, then `sentNo(who)`); web/account.js `setStats`; web/cloud.mjs `setStats`.

**What goes wrong:** the page compares the account with what this tab knows. The server goes by the cookie, and a sign-in in another tab changes that at once for all tabs. Two people share a browser: A says No while the server does not answer; B signs in in another tab, and this tab has not learned of it (its own question failed too, with the same bad network). The connection comes back, the tab sends A's No by itself, and the server writes it to B. The page takes that for A's and **deletes A's note.** From A's next visit on, A is counted against their word, and nobody is told. B's statistics are off without B's doing.

**Seen:** after that order of events the server has A on and B off, and the note is gone.

**Severity:** low by how rare it is, but it breaks the promise that this change is made for. The click had the first half of this before; what is new is that it is sent without a click, and that the note is deleted. **How sure:** certain for the code; that a tab misses the switch needs a bad moment (the page tells its other tabs of a sign-in).

**Fix:** as the year ledger does (web/cloud.mjs, `yearLedger`): the page names the account it means, `x-cm-account`, and the server refuses with 403 when it is there and is another one; the note then stays. In `setStats` of cloud.mjs that is one line. A server without the line does not mind the header, so page and server can go out in any order, but the live branch needs the line too. Test: the case above.

### Fix agent answer

Fixed as suggested, in 19c98fd0 (visit-end-numbers) and 2cc642fa (account-no-live). The page names the account it means (`x-cm-account`) with every answer, a click as well as a resend; `setStats` of
cloud.mjs answers 403 when it is another's, the note stays, and the page asks again who is signed in. Tests, failing first: `cloud.test.js` (refused, nothing written), `statspage.test.js`; `cloud-check.mjs` has the case in a
browser: another account signs in in a second tab, the first misses it, the connection comes back: 403, the other account still on, the note still there.

### Reviewer verdict (26 December 2026): Fixed (19c98fd0 on claude/visit-end-numbers, 2cc642fa on claude/account-no-live)

The server's check is the only change of a server file, and the same in both. Run here at 13:09 UTC: the cloud and statistics tests on both (75 and 66 pass), and the whole cloud-check in a browser on 2cc642fa: all ok, with this case in it (403, the other account still on, the note still there). A page of before sends no header and is served as before; a server of before does not mind the header.

## Small point (no answer needed)

- A No that waits in one browser also goes over a later Yes that the player gave on another device: the server keeps no time of the answer. It errs on the side of the player's privacy, so I would leave it; the comment "the Yes that this tab read is older" is not always true.
- A No given before the page knew the account (C593) goes to the account that the page learns of next. On a shared browser that can be someone else's, at the next visit; and when the next visit is signed out, the note goes and the account is not told. The page cannot know whose it was, so I would leave it.
