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
