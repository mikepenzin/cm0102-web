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
