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
