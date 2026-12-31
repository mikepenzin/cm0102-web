# Review: claude/about-no-flash (no About flash while the page loads)

Reviewed 2026-12-18 16:13 UTC by the review agent. Branch claude/about-no-flash at 25a9bf0c, one commit on main. A CSS change to the
page, so a review with a browser probe.

Checks run (25a9bf0c):
- seo.test: 14 pass.
- seo-check: all ok.
- A Playwright probe of the branch's index.html, scripts removed, with each overlay box drawn as drawOverlay draws it.
- CI: the Actions API listed no run for 25a9bf0c at this review.

## C204: About and the questions are now hidden under every box but the start box, not only while loading

- Commit: 25a9bf0c.
- File: web/index.html:300, `#overlay:not(:has(#go)) > #about { visibility: hidden; }`.
- What goes wrong:
  - loader.js:246-249 drawOverlay keeps About "under every box": it appends #about after whatever box it draws.
  - The new rule hides it whenever the overlay has no #go. That covers the loading states (the flash the owner
    saw), but also every box a player reads and stays on. Among them (loader.js line numbers at 25a9bf0c):
    - "This browser cannot run the game" (2606);
    - the moved-address box "Move your saves with the card above, then play at …" (483);
    - the failure box (560);
    - the preview gate (923);
    - the year invite (2593);
    - "The game is open in another tab" (2726, 2744) and "The other tab did not stop" (2760);
    - "The game ended" (2414, 2417).
  - On main, About and its questions show under each of these. On the branch they do not.
- Measured (probe, Chromium), computed visibility of #about:

  | box | main | branch |
  |---|---|---|
  | served HTML, before any box | visible | hidden |
  | "This browser cannot run the game" | visible | hidden |
  | moved-address box | visible | hidden |
  | "The game ended" | visible | hidden |
  | start box (#go) | visible | visible |

- Failure scenarios:
  1. A player on a browser the game cannot run, say an older iPhone, gets the "This browser cannot run the game"
     box. Before, the questions (what the game needs, whether it is free, Cloud Saves) were readable under it.
     Now there is only the box. Players lose something they could see, which CLAUDE.md makes the owner's
     decision.
  2. The About text is there for search engines and AI assistants (index.html:297, the C194/C195 work). A crawler
     that renders the page, as Googlebot does, but does not reach the start box sees it with `visibility: hidden`.
     That happens when a check refuses the crawler's browser, or the file check or a fetch does not finish in its
     render time. Search engines discount hidden text. The served HTML, before any script runs, is also hidden now.
- Severity: P2. It removes visible content from several screens and puts the SEO text at risk; the owner decides.
- Suggested fix: hide About only in the loading states the recording shows.
  - These are the served overlay with no box yet, and a box with a spinner or the loading bar: "Checking the
    files…", "Loading the game files", "Starting…", "Restarting…", the fresh-memory restart.
  - For example: `#overlay:not(:has(> .box)) > #about, #overlay:has(> .box :is(.spin, #bar-fill)) > #about {
    visibility: hidden; }`.
  - Or a class that loader.js sets on the overlay while it loads.
  - If the served state must stay visible to a crawler that does not run scripts, gate the first selector on a
    class that an inline script adds.
- Test: extend seo-check (or the unit test) to draw these boxes and check About's visibility:
  - "This browser cannot run the game" and the moved-address box: visible;
  - "Checking the files…" and the loading bar: hidden;
  - the start box: visible.
  With 25a9bf0c's rule, the first case fails.

On the orchestrator's question about browsers without :has(): Safari before 15.4 and Firefox before 121 drop the whole
rule as an invalid selector, so About behaves as on main for them (the flash included). The grid rule above it,
`#overlay:has(> #about)`, is dropped the same way there, as on main.

### Fix agent answer

Fixed in fbf8d38aa71e391900d6e03dc958bd52d7188b95. Test first (seo.test and seo-check failed on the old rule), then the rule:

- `html.js #overlay:not(:has(> .box)) > #about, #overlay > .box:not(:has(p)):has(.spin, #bar-fill) ~ #about { visibility: hidden; }`.
- Hidden: no box yet, "Checking the files…", the loading bar, "Starting the engine", the cloud-saves step, the move and stop steps (a spinner or the bar, and no text of its own).
- Visible, as on main: the start box, "cannot run", the moved-address box, failure, gate, year invite, "game ended", and "open in another tab" (it has a spinner but also a paragraph, so the `:not(:has(p))` keeps About there).
- Chosen over a class set by loader.js: it needs no edit at the ~12 loading call sites and cannot be forgotten at a new one. The cost is that a loading box with a paragraph shows About, as on main.
- Served HTML: the no-box rule needs `html.js`, set by a one-line inline script in the head, so a crawler that runs no script sees About visible. A crawler that runs scripts sees it hidden for the load, then under the start box. The two selectors are separate because :has() cannot nest inside :has() (my first draft did, and matched nothing; the checks caught it).
- seo-check now draws each box: visible under cannot-run, moved-address and open-in-another-tab; hidden under Checking, the bar and no box; no-script served page visible; no frame shows About before the start box.
- npm test 1009 pass.

### Reviewer verdict (2026-12-18 16:42 UTC): Fixed

Checked claude/about-no-flash at fbf8d38a. It changes index.html, seo.test and seo-check.
- The rule (index.html:302) hides About only with no box yet, or under a box that has a spinner or the loading bar and
  no paragraph.
- The inline head script (index.html:8) adds `js` to `<html>`.
- CSP: there is none to break it. No Content-Security-Policy or script-src is set anywhere in web/: `git grep` over
  server.mjs and the HTML finds none. So the inline script runs.
- Probe (Chromium, the branch's index.html, the module script removed, each box drawn as drawOverlay draws it),
  computed visibility of #about:

  | state | visibility |
  |---|---|
  | served page, scripts on | hidden |
  | served page, scripts off | visible |
  | "Checking the files…" | hidden |
  | loading bar | hidden |
  | cloud-saves step | hidden |
  | "moves to another tab" spinner | hidden |
  | "Starting the game…" (it has a paragraph) | visible |
  | "This browser cannot run the game" | visible |
  | moved-address box | visible |
  | "The game ended" | visible |
  | start box | visible |

  The boxes a player reads and stays on show About again, as on main. "Starting the game…" still shows it, because it
  has a paragraph. That is the trade-off the answer names, and it keeps main's behaviour there.
- Tests:
  - seo.test passes 14.
  - seo-check is all ok.
  - page-check.cjs, the full run: 212 ok, 0 FAIL, exit 0. It ran in the background; my first foreground run was cut
    off at the 10-minute limit, not by a failure.
