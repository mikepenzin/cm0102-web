# Review: claude/hub-start-scroll @ f8ffcbe4

23 December 2026 (UTC), by the second reviewer. Squad Hub's start screen scrolls: with many saves the databases under them were out of reach.

**Verdict:** ready to merge. No finding.

**Read:** the diff (the styles in index.html, the new part of editor-check.mjs) and the start's drawing in editor.js. It merges with claude/phone-hub-titles 81fda2af without a conflict.

**Run** (Chromium, the stand-in site, main's styles beside the branch's):
- 30 saves and 6 databases, none at all, 1 and 0, 3 and 3, 4 and 4, 0 and 30, 200 and 40, and 30 long names in German; each at nine window sizes from 320x480 to 1280x800, and as low as 1180x260. On the branch every heading, text, file and button can be scrolled into view, nothing lies over another, nothing scrolls sideways. On main
  the start runs out of the window from 3 and 3 at 390x664 on.
- The same with the rules that use `:has` taken out, as Firefox before 121 does: all still in reach; the start then scrolls as one.
- The keyboard: Tab through all 43 stops of the start at 1280x800 and 750x340; each comes into view.
- How it looks with touch, upright, at 390x664: two saves and most of a third, two databases and most of a third, so one sees that there is more.
- editor-check.mjs: 112 ok. Every job is green on GitHub for this head.

**Not run:** a real iPhone or Safari. The owner's own phone is the proof here.

## Small points (no answer needed)

- Where a list happens to end exactly between two rows, nothing shows that it goes on, as iPhones hide the scrollbar: 30 saves and 2 databases at 390x844 in English show five whole rows. That can happen in any list that scrolls.
- Upright with two long lists, New data set and Open Databases are below the edge until one scrolls the start.

## What can a player no longer see or do after it?

Nothing. On a phone held sideways saves and databases now stand side by side; upright a list of four or more files scrolls on its own.
