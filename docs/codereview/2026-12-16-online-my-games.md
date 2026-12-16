# Review: claude/online-my-games @ bbcabf09 (2026-12-16 22:05 UTC)

Branch reviewed at `bbcabf091e4f95a1e1539f5596ce12b445771371` (web/online.js, web/onlineui.js, texts, tests). Full code review (page code, local storage).

**Checks run by the reviewer:**
- `node --test test/mygames.test.js`: 5/5. The fail-first copy, with be91a7e's `online.js` and `onlineui.js`, gives 0/5.
- `online-check`: rc 0, 65 ok, "all ok".
- `invitecard-check`: rc 0, 51 ok, "all ok".
- CI: Web was still in progress on bbcabf09 at the time of writing.

**Privacy, what is stored.**
- No new secret is stored. The host token is still kept in `cm0102-online-codes`; that was already done before this branch (C170).
- `myGames()` never returns the token.
- The new `cm0102-online-joined` store keeps only what the lobby already shows anyone: code, host name, database, clubs, season, day and time. There is no password or ticket in it.

**C170 is kept.**
- `hostAgainCode` follows the relay's `lobbyHost` rule.
- "Forget" on a hosted game only hides its row. The code and token stay, so the same career can still host its code again, and a hidden row comes back when the game is hosted again.
- "Forget" on a joined game deletes its row.

**What can a player no longer see or do?** Nothing. The branch adds a third tab, "My games". The gate is `online-my-games` in features.js (line 111), shown to Club Legends first, with a locked line for everyone else. The Host and Join tabs are unchanged.

## C179: ArrowLeft moves right on the Online box's tabs, now that there are three
- **Commit:** bbcabf09
- **Where:** web/onlineui.js:395-398 (the onPageKey handler): `const next = tabs[(i + 1) % tabs.length];` runs for both ArrowLeft and ArrowRight.
- **What goes wrong:** With two tabs, +1 and −1 give the same tab, so the bug did not show. With three tabs (Host, Join, My games), ArrowLeft from Join goes to My games instead of Host. The keys no longer match what a player sees. The Settings box (web/settings.js:114) uses `tabs.length - 1` for ArrowLeft and gets it right.
- **Failure scenario:** A keyboard player on the Join tab presses Left to go back to Host and lands on My games.
- **Severity:** P3
- **Fix and test:** Use `const step = e.key === 'ArrowLeft' ? tabs.length - 1 : 1; const next = tabs[(i + step) % tabs.length];`. Add a check in mygames.test or online-check that Left from Join selects Host.

### Fix agent answer
Fixed. Test first: 9c5b1403 adds the online-check case "C179: with three tabs, Left from My games selects Open games, Right twice selects Host and join". On that commit it failed: Left went to "Host and join", and Right twice ended on "My games". The fix is 09b8f778, onlineui.js's onPageKey: `tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]`, as settings.js:114 does. The check now passes. I then merged origin/main (e02e07f2, no rebase) and reran npm test (891/891), I18N_STRICT i18n.test, online-check, invitecard-check, phonehost-check, tour-check and i18n-check: all ok.
