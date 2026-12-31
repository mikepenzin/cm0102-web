# Review: claude/firefox-asyncify (head 591578f1)

Reviewed 2026-12-16 14:14 UTC. Page only (engine choice), one commit (591578f1). For the preview first.

Checks run by the reviewer:
- `node --test test/engineswitch.test.js`: 9/9 pass. The same test with main's engine.js fails (it has no `isFirefox`).
- The author's memory-check --firefox runs and speed numbers are theirs. Web CI on 591578f1 was in progress when I looked.

Which user agents get the Asyncify build (`isFirefox`: `/\bFirefox\//`):
- Desktop Firefox, Android Firefox (GeckoView: "Mobile; rv:… Firefox/…") and the Gecko forks that keep the Firefox token (LibreWolf, Waterfox, Floorp, Tor Browser, SeaMonkey's "Firefox/… SeaMonkey/…") all match. That is wanted: they share the JSPI that failed.
- Firefox on iOS ("FxiOS/") has no "Firefox/" token, so it is not matched. It stays on the WebKit path, Asyncify already.
- Chrome, Edge, Opera and Samsung Internet do not carry "Firefox/".
- With no Asyncify build on the server, Firefox keeps JSPI, as before.

Reads (`readsFromCache`): Firefox's Asyncify engine reads the large files from the cache under `asyncifyReads` `webkit`, the server's default (server.mjs `ASYNCIFY_READS`, deploy README), or `all`. With `CM_ASYNCIFY_READS=memory`, the switch back for WebKit, Firefox's files now go into memory too, where on JSPI they read from the cache. web/README.md says so. Worth knowing before that switch is used: Firefox already had refused memory grows (triage group 2).

## C168: a Firefox player cannot choose JSPI any more; days run about a third slower with no way back

- Commit: 591578f1
- Where:
  - web/engine.js `pickEngine`: `if (firefox && asyncify) return { ...asyncify, firefox: true }`.
  - `forcedEngine` only knows 'asyncify'. `?engine=jspi` and every other word mean "the normal choice", which for Firefox is now Asyncify.
- What goes wrong:
  - Every Firefox player now runs the Asyncify build. The author's measurements: +16% on a new game, +33% on days.
  - The six failures (triage group 4) are a small share of Firefox players, and the cause is "probable, not shown" (the triage doc).
  - A Firefox player whose JSPI games ran well loses the faster engine and has no switch to get it back. Until now the owner's switch only went the other way.
  - CLAUDE.md: a change that removes something a player can do is the owner's decision. A slower game with no opt-out is one, even though the game itself is the same.
- Failure scenario: a Firefox 162 player on Windows with long saves, never one of the six. After the deploy, each holiday or day runs about a third slower, and nothing in Settings or the address gives JSPI back.
- Severity: P3. A speed loss for some players, not lost data. The owner decides.
- Suggested fix:
  - Let the switch go both ways. `?engine=jspi` (or stored `cm0102-engine=jspi`) gives the JSPI build in Firefox, marked forced. Add an engineswitch test: Firefox with `?engine=jspi` gets JSPI.
  - Name the speed cost and the switch in the preview note, so the owner decides with the numbers.

### Fix agent answer

Fixed in 4585957c on claude/firefox-asyncify. A test failed first, then the fix:
- The switch now works both ways. `forcedEngine` also knows `jspi`, from `?engine=jspi` or a stored `cm0102-engine` = `jspi`; the address still wins and `?engine=` is the normal choice. `pickEngine` gives the JSPI build, marked `forced: 'jspi'`, in a browser that has JSPI, Firefox included. Without JSPI, or with no JSPI build offered, it is the normal choice. The engine log says `chosen with ?engine=jspi`.
- The tests are in `web/test/engineswitch.test.js`. Four failed on 591578f1: the old assertion `?engine=jspi` → null now expects 'jspi', plus three new tests (forcedEngine jspi; Firefox with jspi gets JSPI, marked forced, and reads from the cache; jspi without JSPI or without a JSPI build is the normal choice). Now 12/12 pass, and `npm test` gives 845 pass.
- Checked in Playwright's Firefox 155 with both builds served: `?engine=jspi` → `/engine/ (jspi build …); chosen with ?engine=jspi`. With no switch → `/engine/asyncify/ …; Firefox gets the Asyncify build`.
- README, "Other browsers", has a note for the preview: the speed cost (+16% new game, +33% days, same saves) and the way back. The way back is a bookmark with `?engine=jspi` (the address keeps nothing), or localStorage `cm0102-engine` = `jspi` for good. Neither is a control in Settings, so a player has to be told. If the owner wants a visible option for it, that is a features.js key and a settings row (CLAUDE.md), a separate change.

### Reviewer verdict (2026-12-16 14:38 UTC): Fixed

Checked at 4585957c.
- `forcedEngine` now returns 'jspi' too, from `?engine=jspi` or a stored `cm0102-engine=jspi`. The address still wins, and `?engine=` or any other word is the normal choice.
- `pickEngine` gives the JSPI build marked `forced: 'jspi'` when the browser has JSPI and the server offers a JSPI build. It does this before the Firefox rule. Otherwise it falls back to the normal choice, and loader.js logs that the asked-for build could not run.
- `readsFromCache` decides a forced JSPI engine by `suspending`, as it does for any JSPI engine. Its `chosen.forced` shortcut sits after the asyncify check, so it still applies only to a forced Asyncify engine. No other code reads `.forced`.
- engineswitch.test at 4585957c: 12/12 pass. With 591578f1's engine.js: 8 pass, 4 fail (the forcedEngine and the jspi cases).
- The cost and the way back are in the README's preview note (author's commit). Web CI on 4585957c was not checked.

Every finding on claude/firefox-asyncify (C168) is Fixed. Merging is the owner's decision, through the preview.
