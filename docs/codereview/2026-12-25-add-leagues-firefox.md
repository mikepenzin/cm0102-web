# Review: claude/add-leagues-firefox @ e7fc4f9e (Add leagues opens in Firefox on a computer, from 115)

- 25 December 2026 (UTC). Page only, on main 73301afa.
- **Verdict after the second look (47002dff, 25 December): no finding, ready to merge for the preview once CI on e7fc4f9e is green.** That run was started by hand (`web.yml` starts by itself only on main and on pull requests), so 47002dff has none of its own; it needs none, as only a document differs. The new commit changes one line of `docs/live-readiness.md`, the first small point below.
- **Who decided on Firefox:** the orchestrator, not the owner (its message of 25 December, 10:59 UTC). It says that there is no explicit yes of the owner to Firefox, that it decides under the owner's standing instruction of 22 December (scope, and what goes on the preview), that this goes to the preview only, and that the owner is asked before the main site gets it with the big version, Firefox named. I have not seen that instruction myself.
- Verdict on e7fc4f9e: **no finding. Ready to merge once CI on it is green (the Firefox 115 case of `oldbrowsers-check` above all) and the owner has said yes to Firefox.** The line that goes said "Firefox waits for the owner's word (the orchestrator, 24 December 2026)"; the handoff does not say that the word was given.
- Read: the whole difference, the ten languages, what the work needs of a browser (the engine's worker, the merge's module worker), and the reasons it gives when it stops.
- Run on this head: `addleagues-check`, all ok; 66 unit tests of the parts touched, all pass; my own list below. CI: three of ten jobs green, seven still running.
- Not run: Firefox itself (there is none here), so the times, the memory and the equal saves are the author's own runs. Nobody has tried Windows, a Mac or a computer with little memory.

## Looked at

- **Who gets it:** Firefox 115 on Windows 7 (whose address says `rv:109.0`), 162 on Linux and one on a Windows computer with a touch screen: yes. 102, an iPad that asks for the desktop site, no user agent: no.
- **When it goes wrong:** Firefox's own words for no memory ("out of memory", "allocation size overflow") and no connection ("NetworkError when attempting to fetch resource") get the right sentence. The save's checks are the same as in Chrome, and nothing is stored before them.
- **`oldbrowsers-check`:** its Firefox 115 now makes the choice and starts the merge's module worker, as Chrome 109 does. It does not run the engine there.

## Small points (no answer needed)

- `docs/live-readiness.md`, the row Add leagues, still says "Chrome and Edge on a computer".
- Firefox on an Android phone that asks for the desktop site calls itself a Linux computer, and now gets the work beside the open game. Chrome there does already. If the phone closes the tab, nothing is stored.

## What can a player no longer see or do after it?

Nothing. Firefox from 115 gets the choice in place of the line; the line stays for the others and names the version.
