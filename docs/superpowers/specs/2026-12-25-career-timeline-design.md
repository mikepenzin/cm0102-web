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
6. the best and the worst place in the league with the most seasons (four at least)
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

Made in the browser at the press; nothing goes to our server and there is no link page. `storydraw.js` lays the story out once, as a list of
drawing steps; two painters draw it: `storypdf.js` and the canvas in `storyfile.js`.

- **PDF.** A4, light paper. The cover part is on the first page; a season is never cut by a page's end; the site's name and
  the page's number at the foot. The text is text: it can be selected, copied and searched, in the right letters. About 60 kB for eight seasons and
  75 kB for forty. The writer is ours, not a library: the few things we draw need little code, a library with
  fonts is several hundred kB, and it would still need the fonts.
- **Picture.** One PNG, dark, 1080 pixels wide. A canvas has a limit, and an iPhone's is 16.7 million pixels. So **it is always one picture with
  the whole career, never split or shortened; over 13 million pixels it is drawn smaller** (6 million beside a running game on an
  iPhone or iPad), and never higher than 16,000. Under 850 pixels across, the small letters get hard to read on a phone, so before that the quiet seasons
  give up their second line (the top scorer), which makes the picture shorter (`sheetOf`). Every season stays.
- **Letters.** Inter Regular and Bold (SIL Open Font License, `web/fonts/LICENSE-Inter.txt`), fetched at the first press only.
- **Share PDF** and **Share picture** are there only where the browser's own share sheet takes such files. When making the file took too long and the
  browser wants another press, the page says so and the next press shares the file already made.
- **Whose file.** A file goes out only while the career it was asked for shows, in the same language, for the same account, in an open window. Any
  change, there and back too, stops the making and forgets a file that waits for its second press. More facts read of the same career are no change.

## Privacy

Nothing of it is sent to us and nothing new is stored. The privacy page needs no change.
