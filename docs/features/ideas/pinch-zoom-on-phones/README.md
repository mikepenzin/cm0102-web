# Pinch to zoom the game on phones

Feature · The account and the app · size M (a week or two) · folder `pinch-zoom-on-phones`

## What it gives

Built (5 December 2026): `web/touch.js`, features.js `pinch-zoom`, web/README.md "On an iPad or another touch
device". What follows is the plan it was built from.

On a phone or tablet, two fingers moving apart zoom into the game's picture, moving together zoom out (back to the
whole screen at 1x). While zoomed, two fingers pan the picture; one finger still taps, drags and long-presses as
today, on the zoomed picture.

## Why

The game is 800 by 600 drawn onto a phone's width: text and small buttons are hard to read and hit. Pinch is what
every phone user tries first, and today it does nothing (zoom is off on purpose: web/README.md "Zoom stays off").

## What it builds on

- Touch input (`web/touch.js`): two fingers are the mouse wheel (a drag) and the right button (a short tap); Safari's
  own pinch is stopped (`gesturestart`).
- `user-scalable=no` in `web/index.html` (stays: the page itself must not zoom, only the game's picture).
- The canvas layout (`web/layout.js`), the touch ring and pings drawn over the canvas.

## How it would work

- Telling a pinch from a scroll: once two fingers are down (touch.js's `scroll` mode), compare how much the distance
  between them changes with how much their centre moves. The distance changing by more than a threshold (say 24 CSS
  px) first makes it a pinch for the rest of the gesture; the centre moving first keeps it a scroll, as today. A short
  two-finger tap stays the right click.
- Zoom: a CSS transform (scale and translate) on the canvas, about the pinch's centre, between 1x and 3x; the frame
  around it clips. Touches map to the game through the canvas's rectangle, which a transform changes too: check that
  every `send()` lands on the same game pixel at 2x (a test).
- Panning while zoomed: two fingers pan. The wheel then needs another way while zoomed: two fingers whose distance
  holds and whose centre moves scroll as now when the picture is at an edge, or a zoomed picture pans and the lists
  scroll with one finger on their scroll bar (decide with a try on a real phone).
- Back to 1x: pinch in below 1.1x snaps to 1x; a double tap with two fingers could reset too. The zoom is kept per
  visit, not saved.
- The on-screen keyboard and the typing row: zoom resets (or pans to the field) when the keyboard opens.

## Where to start

Read `web/touch.js` from `onStart` to `onEnd` (the `pending`, `scroll`, `drag` and `right` modes) and its tests
(the touch runs of `web/test/sdl-check.mjs` with the probe `web/test/sdlprobe.c`, which prints the button
and place the game gets, and `web/test/page-check.cjs`); then `web/layout.js` for how the canvas is sized. Try the transform by
hand in a phone emulation first: does SDL's mouse mapping follow the transformed rectangle?

## Checks

- Gesture runs in `sdl-check.mjs`: a pinch, a two-finger scroll, a two-finger tap, a pinch that starts as a scroll
  (stays a scroll); the probe shows where each click lands.
- A browser check with touch emulation: pinch to 2x, tap a button, the game gets the click on that button.
- Real phones: an iPhone (Safari) and an Android (Chrome), with the tactics board (drags) and a long list (scroll).
- Early access: its key in `web/features.js` (e.g. `pinch-zoom`), the gate in touch.js (no zoom until open).

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- How does the wheel work while zoomed? Try both ways on a phone and pick.
- Highest zoom: 2x or 3x?
- Tablets too, or phones only (a small screen)?
- A small "1x" button in the bar while zoomed, for players who do not find the pinch back?
