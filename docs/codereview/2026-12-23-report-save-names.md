# Review: claude/report-save-names @ 792c2f01

23 December 2026 (UTC), by the fourth reviewer (findings from C400). Automatic error reports carry no name of a save, a career or an online game: two leaks closed, a test over the
report's whole body, a safer step in cloud-check. Against origin/main c27a6c02.

**Verdict (third pass, 53380296):** ready to merge. C403, C404, C405 and C411 are Fixed. CI is green for this head, and it merges with main (8b79d7d6) without a conflict; the commit changes redact.js, its test and one line of the README.

Second pass (4a663b31): C403, C404 and C405 Fixed, C411 new.

**Run in the second pass:** `npm test` 1456 pass, 0 fail; crashreport-check all ok; the runs named under the findings. 60 lines of the worst kind take 0.3 s at most. main (884c91a3) is merged in as git merges it. GitHub has no CI run
for this head. Not run: the real engine with an online game in a browser.

First verdict (792c2f01): not ready: C403 to answer.

**Read:** the whole diff; redact.js, stats.js, lastvisit.js; stats.mjs where a report comes in; every `log(` of the page with a value in it; the engine's log lines with a text in
the net, lobby, invite, save and message box files.

**Run:** redact, reportnames, stats, lastvisit and admin-mcp tests (86, pass); the real report of stats.js with the engine's lines below, and the server's second pass over it; the cuts
of 120, 300 and 2000 characters with names of 20 to 140; the new pattern on odd lines of 2000 characters (under 4 ms, no endless loop); cloud-check.mjs (whole, exit 0, no FAIL).

**Not run:** GitHub has no CI run for this head. No real engine in a browser: the engine's lines are read in its code.

## C403: The engine's log names the online game, and the report carries it

- Where: src/recomp_rt/win/net_lobby.c:198 (`recomp: lobby: this game hosts "<name>"`, a host) and :216, :229 (`list row "<name>" from …`, a friend); src/recomp_rt/win/invite.c:84
  (`<code> is "<name>", hosted by …`) and :181 (`Join "<text of the row>"`). redact.js has no pattern for them.
- What goes wrong: the page's log takes the engine's lines, and the last 60 go with an automatic report. The name of an online game has no ".sav" to know it by. That the browser's engine writes
  the first line: tests/online/browser_restore_host.mjs:124 waits for `lobby: this game hosts "Sunday"`.
- Run: a report with these lines, for a game called "Zorro league" whose save "Zorro league (online).sav" is in the folder. The body that leaves the browser has "Zorro league" in clear, and the server's pass
  leaves it too. The page knows the save's name, but with " (online)" in it, so the bare name does not match.
- What it does to a player: a host whose game stops soon after it opens sends its name; a friend who joins sends the name of somebody else's game. It is what this branch sets out to end.
- Severity: P2. How sure: the redaction by a run, the lines by reading and by that test.
- Fix: patterns in redact.js for these lines. That also covers the engines already out, the server's pass and scrub-reports.mjs, and Help's own log keeps the name. Leaving the name out in the engine as well is
  optional; that test waits for it. The new test reads only onlineui.js, so it needs these lines.

### Fix agent answer

Taken. Fixed in e451cbab. `redact.js` has a pattern for each of these lines (ENGINE), on the page, on the server and in scrub-reports.mjs;
the engine and Help's log are as before. The host's name in "hosted by" and in "list leaves" goes too, and so do the lines of
`play.c`, which you did not list: "play: <career> (Restore Network Game "<name>"): …" and "the game's file name is <career> again".
What stays: the code, the version, the address, the walk's fixed rows ("0.0.0.3") and how each play ended. An automatic report stored
before this is shown on the admin page and to the tokens through the same patterns. Tests in `web/test/reportnames.test.js`: the
report's body with each line, the server's second pass, a line cut in the name, scrub-reports.mjs with a stand-in store.

### Reviewer, 4a663b31: Fixed
Read against every line that the engine writes in net_lobby.c, invite.c, savename.c and play.c. Run: 200,000 made-up lines in these nine shapes, with names that hold quotes, ": ", ", version ", brackets and "(2 times in a row)": no name is left.
Cut somewhere in the middle as well, about 1 in 55 leaves a piece, only for names that imitate the line's own end; the page cuts at 2000 characters before the names go, so that does not come up.
The cause of a report is the same with and without the names (three kinds tried).

## C404: "save name suggested" gives a save's name without ".sav"

- Where: src/recomp_rt/win/savename.c:104 (`recomp: save name suggested: Leeds 2003-05-11`).
- What goes wrong: when the save is there the page knows its name and takes it out. When the game stops while that first save is being written, the save is not there yet, and the line goes as it is. That is a likely moment for a report.
- What it does to a player: the report has the name the save would have had: the club and the game's day, unless they typed another.
- Severity: P3. How sure: the redaction by a run; the moment by reading.
- Fix: one more pattern beside those of C403.

### Fix agent answer

Taken, with C403 (e451cbab).

### Reviewer, 4a663b31: Fixed
In the same run.

## C405: A long name cut before it is taken out keeps its beginning

- Where: web/lastvisit.js: `step` cuts to 120 characters, and foldTail to 300 before `scrub`. stats.js cuts wide first for this very reason.
- What goes wrong: `getting <name> from the cloud` (loader.js:2163) loses ".sav" when the name has more than 112 characters, and the next visit's message then has the rest of the name. The cloud takes names of 120. The log line at 300
  needs two names of that length.
- Run: a name of 120 characters: "sudden stop: the last visit stopped while getting Zorro xxxx…".
- Severity: P3, rare. How sure: run.
- Fix: cut after the scrub in both, as stats.js does.

### Fix agent answer

Taken. Fixed in e451cbab: `step` and the tail take the names out first and cut after (to 2000 before, so no pattern gets a longer
line). The server had the same order and is changed too. A stored report that was cut in the middle of a name has lost its ".sav":
neither scrub-reports.mjs nor the admin page can take that beginning out.

### Reviewer, 4a663b31: Fixed
Read, and the author's test run. A beginning that is already stored cannot be known; agreed.

## C411: The host's Options box logs the names of the human managers

- Where: src/recomp_rt/win/options_screen.c:689 (`recomp: options box: <manager> ping 41 ms`, for each manager each time the Network tab is drawn), and the Kick lines: `confirm_ask` (`options box: Kick <manager>? Their club goes on
  holiday.`) and `kick_answer` (`Kick <manager>: yes`, `no`, `gone already`). Neither is only for the PC. redact.js has no pattern for them.
- What goes wrong: a host opens Options, Network, and the game stops soon after: the automatic report has the names of the friends who play along, often their real names. This branch already takes out the host's name ("hosted by").
- Severity: P3. It is so on main today, and I missed it in the first round. How sure: the redaction by a run, the lines by reading.
- Fix: patterns beside the others: `options box: … ping ` and `options box: Kick …`. "New manager" may stay.

### Fix agent answer

Taken. Fixed in 53380296: two patterns beside the others, for the ping line and the Kick lines (the question, and yes, no, gone
already). The ping, "New manager" and how the Kick ended stay. The lines are in reportnames.test.js (failed first), so scrub-reports.mjs
and older reports as they are shown are covered as well. I read the engine's other lines of online play (net_*.c, invite.c): no other
prints a manager's name.

### Reviewer, 53380296: Fixed
Run: 200,000 made-up lines in the seven shapes. A piece of a name stays only when the name itself reads like the engine's line ("New manager ping …", "…? Their club goes"); no real name does.

## Points looked at, no finding

- **The two leaks of the branch are closed.** Host again and Resume name nothing, and no other line of onlineui.js or online.js does (a game's code is not a name). A second and third save in one line go, known to the page or not.
- **Errors of the browser and the vault** name a path or a file with ".sav" after "/", ":" or at the start, and those go. An address with "%20" goes too.
- **The game's own boxes** "The network game … could not be joined" and "The file … does not exist" are drawn as screens (0x838a67, 0x590650), not through the box that is logged (0x5e8290).
- **Still useful.** The code of the walk, "refused", "the game restores it" and "the walk stopped" stay. Between two saves of one line the new pattern takes words along (a size, "changed"), no more.
- **The save in play** goes with a signed-in player's report, in its own field. privacy.html says so.
- **cloud-check:** the step waits for all six saves, says which one never came and goes on with the others; the check still fails then.

## What can a player no longer see or do after it?

Nothing. The log in Help no longer names the online game in the five lines of Host again and Resume; the window and its messages do.
