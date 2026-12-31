# The timeline of a career

The owner's request (25 December 2026): the list of seasons in Season review "nicer as timeline (per manager) with main events and
ability to share the whole story as pdf file", "pdf and image file". Mockup: `docs/features/career-timeline/`.
Key: `career-timeline` (features.js), Club Legends first, not released until the admin page does it.

## Where it is

- **Season review**, in place of the plain list, once the key is open. Each season keeps its Review button and the way back to it; the
  manager is chosen as before. Without the key a player has today's list, unchanged, with the line of early access under it (no
  line while the key is not released). If the timeline's file does not come, the list stands.
- **Careers**, a career's tab Timeline between Seasons and Hall of fame. The two other tabs and Share stay as they were.
- One component for both (`web/app/src/timeline`), part of Season review's own files there and fetched at the tab's press in Careers (`@defer`, which in the
  review cost a frame, 70 ms on a slow phone): no second window, no new button on the bar.

**Order.** The page has the newest season first, as the list had: the window is opened for the season just finished, and its Review
button must be at hand. The PDF and the picture tell the story from its first season. The running season is on the page only.

## What it shows

A chapter per stay at a club: its name and years. A season is a stop on the line: year, place and league, the trophies as our own
drawings (`trophyart.js`), its main events, Review. A trophy that is the season's only one is drawn on the line, with its name in the words. Of more
than one, a computer shows each picture with its name; a phone shows the pictures, and a tap says the name. A champion's season is gold and large, one with
another trophy stands out, one with nothing but its place is small. Years without a finished season are a dashed gap that says so.

## The main events

`eventsOf` in `web/story.js`, tested in `web/test/story.test.js`. At most three a season, the most important first. Promoted and relegated come from the level each league has in the
game's own data (`web/leaguelevels.js`, made by `web/test/leaguelevels-make.mjs` from `docs/research/rules-0.6.0`), never from a word in its name; where a name has been
at two levels, nothing is said:

1. three trophies or more in the season
2. the first league title; the same league won two times or more one after another
3. the first continental trophy; the first cup (only when the cups of every season before are known)
4. promoted, relegated: the club's next season, a year later under the same manager, is in a league our drawings know to be higher or lower
5. a final lost
6. the best and the worst place in the league with the most seasons (four at least); the worst only from 13th down, so that a second place is never called the worst (how many clubs the league had is not known here)
7. the record signing and the record sale of the career, when every season's moves are certain
8. the most league goals of one player in a season, when no other season can hide as many
9. the biggest win of the career, when all its matches were seen
10. where there is room, the season's top scorer; without a certain one the player of the season, then the biggest signing

The fees are certain in a save whose players of that season are all still there, and then the record signing and sale are told. An older save often lacks some: then
no season is called the record. A career without any trophy has a line on top in place of the titles (`praiseOf`): a promotion, its best place in the league it
knows best, a final; two at most.

What is not certain is left out; nothing is guessed, and a player's own note is never read here (`fromDiary` takes no note).
The facts of a save are read a piece at a time after the places stand (`readFacts`), and kept while the window has that save.

## The files

Made in the browser at the press; nothing goes to our server and there is no link page. `storydraw.js` lays the PDF's pages out and
`storypicture.js` the picture, both as lists of drawing steps; `storypdf.js` writes the first, the canvas in `storyfile.js` paints the second.

- **PDF.** A4, a document of its own and not the window's list on paper (the owner, 25 December 2026: "it's ok as list in web itself but not as a shared
  image or pdf"). **A dark cover** with the picture's own blocks (`storyblocks.js`): name, years, clubs, what was won, the cabinet with every trophy once, the
  best of the career. **Then a card for each season**, two beside one another, six to eight on a full page, on light paper: the year, the place and league or
  Champions, the cups with their names, what stood out, the top scorer. The club is a band over its seasons, said again small on the next page. A card is
  never cut by a page's end; a year without a club is a line. A career whose cards fit under the cover (one to about three seasons) is one page. Of titles one after another
  only the last season of the run says how many; nothing else the timeline says is left out. No letter under 9 points. The text is text: it can be selected, copied and
  searched, in the right letters. The writer is ours, not a library: the few things we draw need little code, a library with fonts is
  several hundred kB, and it would still need the fonts.
- **Picture.** One PNG for a chat, dark (`storypicture.js`; the owner, 25 December 2026, of the first one, which was tall and had every word: "it's
  unreadable"). 1080 pixels wide, **never higher than 2160, no letter under 28**: a phone shows it about 390 wide, and it reads there without zooming.
  From the top: the name, the years, the clubs, what was won; the cabinet, each trophy once with its name and how often; a line for each season
  with its year, place and league, its cups as pictures only; three or four of the best of the career (`highlightsOf`: a run of titles once, with its
  years). What a season's own line had besides (top scorer, signings, finals) is in the PDF only.
- **A long career in the picture.** The first of these that fits with every season: one column with the league in each line; one column under a line
  with the league; two columns; two columns under a smaller cabinet, with a highlight less if need be. Else that, with the seasons that won most, one of each club before a
  second of any while there is room, the last season always, and the line "and N more seasons". Ten seasons with seven trophies each
  fit in one column, about thirty at one club in two. A season in two halves (Argentina) is one season in every count; in two columns its rows say 1/2 and 2/2.
- **How often, and seasons not known.** Every trophy of the cabinet has its ×n, cups as leagues (a player's wish, 30 December 2026): how often the career's seasons
  show it, as on the Careers screen. While some season's cups are not all known (in a save: a final that no match of the save places; in the diary: results not read,
  read before the season was over, or to be read again) and the cabinet counts cups, a line under it says "Not every season's cups are known", and the headline has the league titles alone. A league title or a second
  place is no cup to place: until that day it made its season "not known", so nearly every career that won something had cups without a number.
- **Letters.** Inter Regular and Bold (SIL Open Font License, `web/fonts/LICENSE-Inter.txt`), fetched at the first press only.
- **Share PDF** and **Share picture** are there only where the browser's own share sheet takes such files. When making the file took too long and the
  browser wants another press, the page says so and the next press shares the file already made.
- **Whose file.** A file goes out only while the career it was asked for shows, in the same language, for the same account, in an open window. Any
  change, there and back too, stops the making and forgets a file that waits for its second press. More facts read of the same career are no change.

## Privacy

Nothing of it is sent to us and nothing new is stored. The privacy page needs no change.
