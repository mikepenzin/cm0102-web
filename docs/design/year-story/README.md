# The year story ("Your 2026 in CM")

The owner's approved mockups (10 December 2026): `story.html` / `story-mockup.png` (the slides) and `final.html` /
`final-mockup.png` (the last slide: the card and its share buttons). The code: `web/yearcard.js` (the summary, the
slides, the controls), `web/yearcardart.js` (the card and a slide as pictures, the page's and the server's), the server's
short link `web/yearlink.mjs`. web/README.md, "Christmas 2026", has the whole.

## The manager type

From the numbers alone (`yearcard.js` `managerType`, tested in `web/test/yearcard.test.js`), the first rule that holds:

| Type | Rule |
|---|---|
| The Serial Winner (`winner`) | 3 trophies or more, and at least one for each finished season |
| The Big Spender (`spender`) | a signing of £15m or more (`BIG_SPENDER_FEE`) |
| The Attacker (`attacker`) | 2 goals a match or more, over 10 matches at least |
| The Builder (`builder`) | anyone else with a finished season |

No finished season: no type (the story has no type slide, the card no type line). The key goes in the short link's
figures (`mt`); the server draws the type's name in the card's language.
