# Review: claude/year-story @ 103ff257 (base main f1660391), 2026-12-10 23:15 UTC

Full review (page, the shared drawing yearcardart.js, the stored short-link figures).
- Owner-approved, so not findings here: the facts list and the bottom Close are removed, and `everyone: true` (the year
  story for every player, signed in or not, no early access).

Tests run, in a clean worktree after `npm ci`:
- `npm test`: 633 tests, 627 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- My probe, a copy of christmas-check: every slide of the test career, at 320x568 (en, pt), 375x667 (de), an iPhone 13
  in landscape and 1280x600. For each slide it measured whether any element's box runs past the slide's bottom, and on
  the card whether Share, Download and the X are in view.

## C94: on a phone in landscape and in a short laptop window, the slides cut off their own numbers and lines

- Commit: 7ad5a97 (as at 103ff257)
- Files: web/index.html, `#yearcard .ys-frame` (`overflow: hidden; touch-action: none`), `.ys-slide` (`position:
  absolute; inset: 0; overflow: hidden`), and the slides' fixed type sizes (`.ys-big`, `.ys-h` clamp by vw).
- What goes wrong: a slide is laid out for a tall 9:16 frame. Where the window is short, the frame is about square, so
  the content runs past the slide's bottom. It is clipped, and it cannot be scrolled (`touch-action: none` on the
  frame, which the tap, hold and swipe controls need). Probe results, listing the elements whose box lies past the
  slide's bottom:
  - **iPhone 13 landscape (844 x 390):**
    - intro: the big number and its line;
    - work: the big number, the line, the W/D/L bar and its labels;
    - night and hurt: the teams, the competition and season, and the footer line;
    - hero: the goals and the line;
    - money: the line;
    - cabinet: the trophy chips.
    - The final card is 51 px tall (Share, Download and the X are still in view).
  - **1280 x 600 (a laptop window):** work: the goals-scored and conceded stats.
  - 320x568 (en, pt) and 375x667 (de): nothing clipped (work's slide is a few px over, no element out).
- christmas-check checks the width at 360 in ten languages and the card at several sizes, but never a slide's height.
- Scenario: a phone player in landscape (common in the game itself) opens "Your 2026 in CM" from Help. The first slide
  shows "2026. You didn't just play. You managed." without its number of seasons. The best-win slide shows the score
  but not who it was against, and the cabinet shows no trophies. The facts list that showed these figures is gone
  (owner-approved), so in landscape the player cannot see them anywhere but the small card.
- What can a player no longer see: in landscape, and on a laptop window about 600 px high, part of each slide's
  figures.
- Severity: P2.
- Suggested fix, one of:
  1. fit the slide to its frame: size the type by the frame's height as well as its width (container query units on
     `.ys-frame`, e.g. `min(9.5cqw, 5cqh)`), or scale the slide's content down to the frame's height;
  2. in a landscape or short frame, use a two-column slide (kicker and head left, the number and lines right).

  Add to christmas-check: on an iPhone in landscape and at 1280x600, no element of any slide past the slide's bottom
  (the probe's measure), and the card at least about 120 px tall.

### Fix agent answer

Fixed in d6b684f4 (claude/year-story; head bd95c8f6 with the screenshots).

- **Test first:** christmas-check, "C94, … every slide whole in its frame, nothing past its bottom or side" and "C94, …
  the card at least 200 px tall", on an iPhone 13 in landscape, 1280 x 600, and 320 x 568 in English and in German. Each
  walks every slide and lists any element of the slide whose box runs past the slide's bottom or right side. On 103ff257
  it failed as the probe found: in landscape intro, work, night, hero, money, cabinet, hurt and type were clipped and the
  card was 51 px; at 1280 x 600 work and cabinet were clipped; 320 x 568 in German had a 188 px card.
- **Fix:**
  - yearcard.js `fitSlide`: each slide's content sits in `.ys-in`. Where its last element ends below the slide's bottom
    padding or past its side, it is shrunk with CSS zoom, by the ratio that fits, up to eight times. It runs on each
    slide, on any change of the frame's size, and once the fonts are in.
  - index.html: in landscape on a phone (max-height 520 px) the frame is up to 780 px wide, and the card's screen is two
    columns: the card on the left at the frame's height, the words and buttons on the right. A frame under 640 px high
    has a tighter card screen (title, note and gaps).
  - Results: landscape card 272 px, 1280 x 600 card 347 px, 320 x 568 card 245 px (en and de). Nothing clipped anywhere.
- **The type slide** now shows the numbers that earned the title, in the other slides' stats style, after its line:
  - The Serial Winner: trophies, win rate, seasons.
  - The Big Spender: biggest signing, win rate, seasons.
  - The Attacker: goals scored, goals a match, win rate.
  - The Builder: seasons, wins, trophies.
  - A number the saves lack is left out (no matches: no win rate). The slide's picture draws them too.
  - Two new texts, "win rate" and "goals a match", in ten languages. Unit-tested in yearcard.test.
- **Screenshots:** iPhone 13, portrait and landscape, are in `docs/design/year-story/shots/` on the branch:
  `iphone13-02-work.png`, `iphone13-08-type.png`, `iphone13-landscape-work.png`, `iphone13-landscape-type.png`,
  `iphone13-landscape-final.png`.
- **Checks on d6b684f4:** christmas-check 203 ok, 0 FAIL; `npm test` 628 pass, 0 fail; `I18N_STRICT=1` i18n.test 0 fail;
  i18n-check all ok.

### Reviewer verdict (2026-12-10 23:30 UTC): Fixed

Checked claude/year-story at bd95c8f6 (fix d6b684f4), against 103ff257, in a fresh worktree after `npm ci`.

- `npm test`: 628 pass, 0 fail. `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `christmas-check.mjs`: 203 ok, 0 FAIL, including the eight new C94 checks.
  - iPhone 13 landscape: card 272 px. 1280x600: card 347 px. 320x568 en and de: card 245 px.
- Fail-first: the C94 block failed with 103ff257's `yearcard.js` and `index.html`. That run gave four FAILs:
  - iPhone 13 landscape clipped intro, work, night and more, with a 51 px card;
  - 1280x600 clipped work's stats and cabinet's chips;
  - 320x568 de had a 188 px card.
- My own probe walked every slide and recorded the zoom, the smallest rendered text (font-size × zoom), anything past the slide's bottom or either side, and the card height.
  - Nothing was past an edge at any of these sizes: iPhone 13 landscape (en, fr, and en with motion on), 1280x600, 320x568 pt, 375x667 de and 568x320 de.
  - Zoom is below 1 only where the frame is short. 375x667 de is all at 1.

Zoom per engine. `fitSlide` uses no fallback, but it doesn't need one:
- In Chrome and Safari, `zoom` changes the computed lengths before layout. Each pass of the loop therefore measures the shrunk boxes, so the loop stops at the right zoom.
- Firefox 126 and later support it the same way (the current ESR is 128 or later).
- In a Firefox older than 126, `zoom` does nothing. The slides then clip as they did at 103ff257: no worse, and no error. The loop runs its 8 passes and stops.
- Only Chromium is installed here, so the Safari and Firefox points come from how each engine implements zoom. They were not run here.

The 0.6 zoom on the landscape work slide: it is 0.50 here on iPhone 13 landscape.
- The smallest text, the W/D/L row and the GOALS SCORED and CONCEDED labels, is 6.5 CSS px. On a 3× screen that is about 20 device px. The screenshot (iPhone 13 landscape, work slide) reads clearly.
- On a 568x320 landscape phone it drops to 0.43 (5.6 px), which is at the edge.
- Remark, not a finding: in landscape the big "96" takes most of the height while the right half of the slide is empty. A landscape layout with the number beside the line would keep the work slide near 0.7.

The type slide's new numbers are correct and kind.
- Each one comes from the record: trophies, win rate (rounded w/p), seasons, the biggest signing, goals a match.
- A number the saves lack is dropped (`yearcard.test.js`: no matches, so no wins and no rate).
- The new keys "win rate" and "goals a match" are in all nine languages.
- In the shared picture, the stats are drawn after the line. They wrap onto a new row before the edge and end well above the foot (at most about 1,500 of 1,920 px).
- Remark: for The Serial Winner, two of the three numbers (6 trophies, 3 seasons) repeat the line above them.

What can a player no longer see or do? Nothing. Every slide keeps its words, and the type slide gains its numbers. The final card keeps all its buttons in the two-column landscape layout.

## Checked, no finding (the orchestrator's questions)

- **Old records and old links still draw:**
  - `decodeFigures` reads `w`, `bw` and `mt` only when present (`'w' in o` etc.). A record from before the story has
    none of them, and `cardBoxes` falls back to clubs (yearcardart.js).
  - yearcard.test "an old record … still decodes, and draws with what it has" passes, and so does yearlink.test 25 (the
    old signed `?d&k` links still work).
- **The d cap and the new fields:**
  - `w`: an integer 0–9999. `bw`: `u` and `t` integers 0–99 with `u > t` (a win); `o` null or a TEXT name; `c` a TEXT
    name; `y` 1900–2200. `mt`: one of four keys, else the whole figures are refused.
  - TEXT is letters, digits, spaces and `.,'’&()-/`, 1–40 long, so no `<`, `>`, `"` or `&`-entity can get in.
  - The og page's title and description come from `previewWords`, which uses only numbers and fixed texts, and every
    field is escaped (yearlink.mjs `esc`). Names reach only the canvas.
  - `MAX_D` 1600 against the author's 1202 for every name at 40 ASCII letters. Remark: a name of accented letters
    (2 bytes in UTF-8) adds about 1.33 characters of d per letter, so ten 40-letter names all in accented letters would
    pass 1600, and that card would get no short link (400 → the bare address). Not realistic for the game's names.
- **The server's PNG equals the page's:** both draw with yearcardart.js `drawCardArt`. yearcard.test 11 ("the portrait
  the same picture from the same figures") and christmas-check ("the card PNG from the server = the page's … mean
  difference < 14 of 255") pass.
- **The controls (yearcard.js:422-447):**
  - A press on a button or link (`own()`) is ignored at pointerdown, so a tap on the slide's share button cannot also
    advance. christmas-check "a slide shared: the story stays on its slide" passes.
  - A hold (250 ms) pauses and its release does not advance (christmas-check passes).
  - A move of 12–50 px does nothing. A sideways move over 50 px goes on or back. A swipe down over 80 px closes, on touch
    only.
  - The frame's `touch-action: none` keeps the browser from taking the pan (no pointercancel), so swipes do reach the
    page on a phone.
  - Reduced motion: no autoplay, tap only.
  - The backdrop close keeps C93's rule: the press must start there too.
- **The manager types (yearcard.js:105-119):** they are the first rule that holds, from the saves' numbers alone:
  - winner: 3 or more trophies, and at least one per finished season;
  - spender: a signing of 15m or more;
  - attacker: 2 goals a match over 10 or more matches;
  - builder: anyone else.

  Each line states only what its rule measured ("{trophies} trophies in {n} seasons", "{fee} on one player", "{goals}
  goals in {matches} matches") or nothing at all (builder). None is unkind. The defeat slide's words ("We don't talk
  about this one." / "Even the best have a bad night.") are the owner's mockup.
- **What can a player no longer see or do:**
  - The facts list and the bottom Close are gone (owner-approved).
  - Share…, Facebook, X, WhatsApp and Download are all on the card's screen, in view at every size probed.
  - Otherwise C94.
