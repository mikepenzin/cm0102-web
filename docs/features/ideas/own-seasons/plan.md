# Could the site make its own seasons? A plan

31 December 2026. A plan only: nothing is built, nobody was written to, no account was opened, nothing was bought.

## For the owner: one page

**The answer: try one league first. Do not promise a season of our own yet, and if one ever comes, give it to everyone at once.**

**Can it be done?** Probably. The tools to write players and clubs into the game's database exist, and the game already
knows the rules of 2026/27. The hard parts are three:

1. **The facts.** Who plays where today is free to read, but no free source has all of it, and most paid ones do not
   let us give their data to players. Free sources look good enough for one league, with checking by hand.
2. **The numbers.** The game needs to know how good each player is. No source gives that. We would work it out from the
   league, age, matches and goals, and people who know the league would correct it.
3. **The rest of the world.** One league made by us still has the players of 2001 around it. A whole world of today's
   players is far more work. Clubs we do not reach would get made-up players.

**What would players gain?** Less than it sounds. The October 2026 community database is already on the site, free for
everyone. Ours would start behind it. Its gain is that it would be ours to fix, and to update when we choose.

**The trial:** the Scottish Premiership. It has 12 clubs, the same number as in 2001, and all 12 are known to the game.
At the end you get a private game to play, a list of every player with where each fact came from, and one page that says
whether the league plays like the real one. If it fails the tests below, we stop.

**Money.** Free sources cost nothing. One paid source, at 9 dollars a month, is worth a look. A lawyer's price is not
known. The real cost is people's time to check players, twice a year, for as long as the season is offered.

**The risk.** The 2001 database that we would start from is not ours. Today's players and clubs also have rights in
their names, and football games have been taken to court over that. A free season does not remove these risks. Charging
for one, even two weeks early, makes our position look worse. A lawyer should answer that before anything is public.

**Your decisions** (my advice in bold):

| | Question | My advice |
|---|---|---|
| 1 | Do we do it, only try it, or leave it? | **Only try it: one league, private** |
| 2 | Which league? | **Scotland.** England is what most people would want, but it is bigger and riskier |
| 3 | If a season of ours ever comes out, who gets it first? | **Everyone at once. Club Legends pay for features** |
| 4 | The site still tells Club Legends they get "new seasons" early. Keep saying it? | **No. Take it out until there is a season to give, and email paying members first** |
| 5 | Do we pay a lawyer to answer the questions in part 6, before anything is public? | **Yes, if the trial passes. Without it, nothing goes public** |

**One more question, for now, not later: this page is public.** The project's repository can be read by anyone, so part 6, the
questions for a lawyer, can be read too. May it stay there? If not, it moves to a private place, but the old copy
stays in the repository's history, and others may already have copied it.

---

## How sure each statement is

- **Checked**: I ran it, counted it, or read the source's own page on 31 December 2026.
- **Read**: it is in this project's notes or code, or in an article; I did not test it.
- **Guess**: my judgement, with no measurement behind it.

I had no game files here, so no game was run for this plan.

## What we already have

- **We would not start from nothing** (read). The Bosman Edition made three season databases with the tools in
  `tools/seasons/own_db` (2002/03, 2004/05, 2006/07), which this repository carries. They match people, move them between
  clubs, remove duplicates, check squads and fill staff places.
  They took their *facts* from other games' discs (Football Manager 2005 and 2007, an Xbox game) and, for two of them,
  their *ratings* from community databases (`docs/specs/2026-10-17-own-db-2004-05-spec.md`). **We may reuse the tools, not
  those facts or ratings**: the owner's bounds rule them out. The code in this repository is GPL-3.0; only that version is used, nothing from 0.9.0.
- **The page can write databases** (read): `web/dataset.js` changes and adds players and clubs, `web/clubgen.js` makes
  squads of made-up players that fit a league.
- **The rules of 2026/27 are in** (read): `docs/research/rules-0.6.0/` has a row for each league, with sources.
- **Community databases on the live site** (checked, `GET /api/library`): 26, the newest "October 2026 Data Update" for
  2026/27 (18 MB). They stay as they are, open to everyone, and nothing from them goes into ours, not even as a comparison.

**Something found on the way, worth its own small task.** The page offers seasons up to 2025/26 (`web/datasets.js:12`,
`LAST_SEASON = 2025`), and tells a player who takes the October 2026 database that 2025/26 is the game's latest season
(`web/setspanel.js:244`). The game code counts 26 seasons, up to 2026/27 (`src/recomp_rt/win/seasons_db.h:29`), and its call for the
page accepts them (`season_screen.c:1191`). Read, not run; the comment at `web/library.mjs:21` would change too. If the engine on the site agrees, the community's 2026/27
could start in its own year today. Our season would need this too.

## 1. Sources

All pages read on 31 December 2026, unless the table says otherwise.

| Source | Ship it in a public download? | Change it? | Credit? | Keep it after we stop paying? | Price |
|---|---|---|---|---|---|
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) | Yes: CC0 | Yes | No | Yes | Free |
| [Wikipedia](https://en.wikipedia.org/wiki/Wikipedia:Copyrights) | Text: yes, under the same licence. Single facts: see below | Yes, say so | Yes, for text | Yes | Free |
| [openfootball](https://openfootball.github.io/) | Yes: "dedicated to the public domain" | Yes | No | Yes | Free |
| [TheSportsDB](https://www.thesportsdb.com/docs_terms_of_use.php) | Seems so on a paid plan | Yes | No | **Unclear** | [$9 or $20 a month](https://www.thesportsdb.com/pricing) |
| [football-data.org](https://www.football-data.org/about) | Not said | Not said | Yes, fixed words | **No** | [Free, then €12 to €199 a month](https://www.football-data.org/pricing) |
| [Sportmonks](https://www.sportmonks.com/terms-of-service/) | **No**, without written consent | **No** | Not said | Not said; storing already needs consent | [€29, €99, €249 a month](https://www.sportmonks.com/football-api/plans-pricing/) |
| [API-Football](https://www.api-football.com/terms) | **Not read** | **Not read** | **Not read** | **Not read** | **Not read** |
| Transfermarkt | Ruled out by the owner | | | | |

### What each one says and has

**Wikidata** (page last edited 24 September 2026). "All structured data ... is released into the public domain under
Creative Commons Zero."
- Has: name, birth date, nationality, position, clubs with dates, some matches and goals.
- Missing: contracts mostly, and **today's squads**. I counted, for each league, the players born from 1986 whose spell at
  one of its clubs has no end date (checked, counts only, no player data kept):

  | League | Clubs found | Players "still there" | with nationality | with position | with a start date | started in 2026 | with matches |
  |---|---|---|---|---|---|---|---|
  | England, Premier League | 19 | 1,334 | 1,266 | 1,274 | 661 | 96 | 251 |
  | Scotland, Premiership | 13 | 549 | 528 | 530 | 320 | 22 | 20 |
  | Norway, Eliteserien | 16 | 726 | 702 | 587 | 399 | 19 | 15 |
  | Denmark, Superliga | 13 | 654 | 647 | 535 | 267 | 6 | 25 |

  That is 42 to 70 players "still there" per club, far more than a squad, and very few arrivals of 2026. So Wikidata is
  good for **who a player is** and bad for **where he plays now**. (The clubs are those Wikidata itself puts in the league, not exactly this season's.)
- Unclear: CC0 gives away the rights of the people who typed it in. It cannot give away a third party's right if somebody
  copied a protected database into Wikidata.

**Wikipedia** (copyright page last edited 5 October 2026; [Terms of Use](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use)
last edited 25 October 2026). Text is CC BY-SA 4.0: credit, say what changed, and pass changes on under the same licence.
- Facts are treated differently. The Terms of Use say contributors waive their database rights, and: "facts you contribute
  to the projects may be reused freely without attribution."
- Has: current squads, matches and goals this season, managers, grounds with capacity, final tables. I opened season pages of
  ten of the twelve Scottish Premiership clubs, and Arsenal's: each was edited on 30 or 31 December 2026 and has tables with players and
  numbers (checked). Falkirk and St Johnstone were **not** checked: Wikipedia refused more requests at that moment.
- Missing: birth dates are on each player's own page, positions are only keeper, defender, midfielder or forward, and
  contracts are patchy.
- Unclear: whether copying whole tables, club after club, is still "facts". Our way: write each fact into our own sheet with a link,
  never copy a page's text or layout, and credit Wikipedia anyway. The pages themselves name other sites
  as their source for matches and goals (Celtic's names Soccerbase).
- Reading must be slow: they refused me after a handful of quick requests.

**openfootball.** Fixtures, results and scorers; the page announces 2026/27 for England, Germany, Italy, Spain and France.
Useful for real tables and goals to compare with. I did not find squads, birth dates or contracts on that page, and could not
open its repositories from here.

**TheSportsDB** (terms last updated 14 December 2026). The best paid terms I found. Paying users "may use TheSportsDB API
and its data for any personal or commercial purpose, except reselling the API itself", may charge "through paid downloads,
subscriptions", may store data locally, and "Attribution ... is welcome but never required".
- Has: birth date, nationality, position and club (checked on one player with the public test key); its documentation lists contracts, former
  teams and player statistics (read).
- Not known: how complete it is for one league. Users write it, so mistakes are to be expected.
- Unclear: "You cannot use third-party content in the API unless you have the owner's permission or are legally permitted to do so". Stored data stays "subject to the same
  subscription plan", with nothing about after the plan ends.

**football-data.org** (terms from 1 June 2018, on the "About" page). Clause 9.1: after cancelling, the customer "is not
permitted to reference the football data (incl. ... player/squad data ...)" on their own site. A season that players have
downloaded cannot be taken back, so **it does not fit**. Squads are in the paid plans only.

**Sportmonks.** Article 6.2: "Reproduction, transfer, distribution, or storage of Sportmonks' services or data is prohibited
without prior written consent". Article 6.3: "only for personal and non-commercial purposes". **Not without a contract of
our own.** (A search engine still shows an older, softer text. The page today is the one quoted.) The free trial asks for a card.

**API-Football.** Its terms and price pages refuse automatic reading, and I did not go around that. **Nothing here says
what it allows.** To close this, the owner opens the terms in a browser and looks for the words store, redistribute and termination.
Until then it is not used.

**Transfermarkt.** No bulk copying (the owner). Its [robots file](https://www.transfermarkt.com/robots.txt) also names and turns away a long list of automated readers.

### What to use for the trial

1. Wikipedia's season pages for squads, matches and goals, by slow reading into our own sheet.
2. Wikidata for birth date, nationality and position, as the second source for the player.
3. The clubs' and the league's own sites for what the first two disagree on, looked up by hand (their terms are not read yet).
4. TheSportsDB for a month only if more than one in ten players still lacks a fact, and only if the owner agrees to the account.

## 2. From facts to the game's numbers

### What the game needs

All read, from `docs/research/2026-11-10-data-set-editor.md`, `2026-12-06-own-club-generated-players.md` ("the squad note"),
`2026-12-06-create-your-own-club.md` and `web/dataset.js`.

| For | Needed | Where it comes from |
|---|---|---|
| Player | names, birth date, nationality, second nationality, club | sources |
| | contract end | sources; if empty, the game gives 1 to 6 years itself |
| | positions and sides | Wikidata, then people |
| | current ability and potential (1 to 200) | our rules, then people |
| | about 40 attributes (0 to 20) | a shape by position; 0 lets the game choose |
| | hidden personality | **left to the game** |
| Club | name, short name, ground, capacity, colours | sources |
| | reputation, cash, status | our rules |
| | division and last season's place | sources |
| Staff | manager, coaches, scouts, physios | manager from sources; the rest made up or left to the game |

Two facts from the squad note make this lighter. **Ability sets the level**: for 18 attributes the data
gives only the player's shape, and the game works out the level from ability. And an attribute of 0 is filled in by the game from a similar
player. So the numbers that matter most are ability, potential and positions.

We should never write a real person's hidden character (temper, professionalism) as our opinion. The game
draws it at random when we leave it out.

### Our rules, version one

Every weight here is a **guess** until the back-test below has set it.

1. **The league gives the scale.** `docs/research/2026-12-06-own-club-leagues.tsv` has the spread for each league in the
   original data. Scotland's top league: average 102, lowest tenth 67, highest tenth 135. England's: 119, 70 and 157.
2. **Move the scale by the league's strength today**, from the UEFA country points already in
   `docs/research/2026-11-03-uefa-association-coefficients.tsv`. Five seasons to 2000/01 against five to 2025/26 (checked):
   Scotland 16th then and 18th now, so its scale stays; Denmark went from 21st to 13th, so it goes up.
3. **Rank the players inside the league** by a score: matches played over two seasons (about half of it), the club's place, the
   level of the league he played in before, and goals for his position. Then give the ranks the spread from step 1. A summer signing
   counts with his old league's strength.
4. **Age.** An established player over 30 is not marked down for one season with few matches. A player under 21 with few
   matches is marked as unsure, not as bad.
5. **Potential** from ability and age, by the ratio of the original data (`own-club-ca-pa-by-age.tsv`: ability is about 69 % of
   potential at 20, and 81 % at 26), then a small spread. Nobody gets a very high potential from the formula alone: a person decides that.
6. **Attributes**: the shape of a player of the same position and similar ability in the 2001 data (`clubgen.js` does this), with
   finishing raised or lowered by goals. Everything else 0.
7. **Long injuries, loans and keepers** go on a list for a person. Matches say little there.

**Corrections by people.** Three who know the league each get the same sheet: name, club, position, our ability as a place in the
club ("4th best of 27"), and "too high, right, too low, by how much, why". Two of three agreeing changes the number; otherwise it stays.
They judge from what they have seen, and do not copy another game's or website's ratings. What they write may be used by us: they agree to that in one sentence beforehand.

### How we know that the rules work: test them on 2001 first

The original database holds both the answer (its own ability numbers) and the question (careers with matches and goals per
season, read; how many players have them was not counted). So we can hide the answers, run our rules on the 2001 players, and compare. This costs no new data and tells us
early if the idea works at all. Half of the leagues set the weights, the other half are the test.

### How we know that a season plays well

Play the first season ten times from different starts, with no human manager involved, and set it beside **the original 2001
data played the same way**, because the match engine has habits of its own.

| Measure | Pass (guess, to be fixed before the first run) |
|---|---|
| Average place of each club against the real tables of the last two seasons | rank correlation 0.7 or more |
| Champions and relegated clubs | no club outside the real top four wins more than 2 of 10 |
| Goals per match | within 10 % of what the 2001 data gives in the same engine |
| Top scorer | from a real first team, between 15 and 35 league goals, in 8 of 10 |
| Transfer values | for 20 players with a publicly reported fee: rank correlation 0.6 or more, no value five times off after inflation |
| Five seasons on | no club bankrupt or with fewer than 16 players, the best clubs still near the top |
| Error boxes | none |

The tools are there (read): `tests/seasons/full_play_run.py` plays seasons with the match engine on. A
season with all nations took 2,184 seconds in the faster setting and 4,098 in the normal one, on a busy Mac
(`docs/research/2026-12-05-full-play.md`). Ten first seasons one after another are then about 6 to 11 hours of computer time.
Reading tables, goals and values out of the saves needs a small new script.

## 3. The game's limits

| Limit | What it means for us | How sure |
|---|---|---|
| Players in the database | No fixed maximum: tables are sized from their counts. 139,769 in the original; the site has handled 152,479. Above 150,000 iPhones need the editor opened on its own | Read |
| Clubs | 13,214 in the 3.9.68 data; no fixed maximum found. A new club is best put in the place of an old one | Read |
| Squad | 50 players at most. Fewer than 11 stops a match; the earlier tools insist on 16 | Read |
| Names | 50 letters, Western European letters only. é, ø, ñ and ß work. ł, ş, č and ğ do not, and neither does any other alphabet: we write Calhanoglu for Çalhanoğlu | Read (`nameBytes`) |
| New names | Must be added with no nation, or the game's own name lists for new young players break | Read |
| Dates | A database whose dates are 25 years early starts in 2026 with the right ages; the community's work this way | Read; for a mix of old and new players, inferred |

**What "changing rules" already covers** (read): club counts, promotion and play-offs, substitutes, foreign players, transfer
windows, the European cups with their league phase, and new names of leagues. Scotland 2026/27 is in: 12 clubs, a split after 33 matches, five
substitutes. It moves clubs between divisions, but does not make players.

**Leagues changed since 2001:** Norway's top league went from 14 clubs to 16, Sweden's from 14 to 16, while Scotland,
England and Denmark kept 12, 20 and 12. No league is added below the lowest one the original runs in a country (the Bosman Edition's rule).

**One detail that decides much:** a person of 2001 can be back in another job. Wikipedia's page of this season names
Martin O'Neill as Celtic's manager, as in 2001. The tool must update such a person, not make him twice.

**The rest of the world.** Three ways:

| Way | Result | Use |
|---|---|---|
| Leave it as 2001 | Today's Celtic can buy the stars of 2001 | The trial only |
| Made-up players in every club we do not cover | Consistent, but no known names abroad, and weak national teams | A first public season |
| Real players everywhere | What people expect of a season | Not realistic for us (guess): the community has built on its databases for many years |

## 4. The trial of one league

### Why Scotland

| | Scotland | England | Norway | Denmark |
|---|---|---|---|---|
| Clubs in 2001 and now | 12, 12 | 20, 20 | 14, 16 | 12, 12 |
| Players to do (about 30 a club, guess) | 360 | 600 | 480 | 360 |
| Current squads with matches and goals on English Wikipedia | 10 of 12 checked | 1 of 20 checked | not checked | not checked |
| Place among Europe's leagues, 2001 and now (UEFA points) | 16th, 18th | 3rd, 1st | 15th, 14th | 21st, 13th |
| How many would play it (guess) | some | most | few | few |
| Claims over names (guess) | lower | highest | lower | lower |

Scotland tests the method at the lowest cost: same size, the same English sources, a scale that need not move. All 12 clubs of
2026/27 have a record in the game's data under the same or a similar name (read, `sco-clubs.tsv`; to be confirmed for 3.9.68 in step 1).
Its weakness: two clubs far above the rest make the table easy to guess, so the test must look at places 3 to 12 too.
**England is the better choice if the question is "do players want this?" rather than "can we do this?".**

### Steps

Nothing of the trial is public: no player sheet and no database goes into this repository, only the tools and the results.

1. **An empty shell.** Copy the 3.9.68 data, empty the 12 clubs, fill them with made-up players, store dates 25 years early, start in
   2026/27 with changing rules on. Play one season. *Go on if:* no error box, right ages.
2. **Test the rules on 2001** (part 2). *Go on if:* our ranking agrees with the original's inside a league at 0.6 or more,
   on leagues not used to set the weights.
3. **The fact sheet.** One row per player: each fact, its link, its date. Twenty players drawn at random are checked by hand against the club's site.
   *Go on if:* 9 in 10 players have a name, birth date, nationality, club and position, and at most 1 of the 20 has an error.
4. **The builder.** Reads the sheet and writes the database with the page's own writer. It stops on a duplicate person, a squad
   below 16 or above 50, or a letter the game cannot show. The same sheet always gives the same database.
5. **Numbers**, then the three people's corrections.
6. **Ten seasons**, then five years on, against the table in part 2.
7. **The owner plays it.** The owner gets the database as a zip and uploads it in Saved games, Databases, as their own. **It must not
   go into the Library, not even on the preview:** the preview and the live site share one library, which has no entry for admins
   only (`web/deploy/README.md`, Preview), so every player on the live site would be offered it.

### What the owner sees at the end

- A database of their own to start a game with: "Scotland 2026/27, trial".
- The player sheet, with a source for every fact and a note for every number a person changed.
- One page of results against the pass marks, failures included, and the hours each step really took.

### When to stop

Stop, and say so, if any of these happens:

- step 1 cannot be made to start without changing the game's code in a way that touches other seasons;
- step 2 stays below 0.6 after two rounds of changing the weights;
- more than 1 in 10 players still lacks a basic fact after three sources;
- fewer than three people are found who will check the numbers;
- after two rounds of corrections, the ten seasons fail two or more measures of part 2;
- a lawyer says that the 2001 data may not be used as a base.

## 5. Work and money

| Work | Automatic | Needs a person |
|---|---|---|
| Collecting facts | reading, joining, listing what disagrees | settling what disagrees |
| Matching to the 2001 people and clubs | clear cases | same name, unknown birth date |
| Ability, potential, attributes | first version | stars, young players, injured players, keepers |
| Building and checks | all | nothing |
| Test seasons | playing and measuring | reading the result, and playing it |
| Release | upload | the owner's yes |

**Time, where there is a basis.** The Bosman Edition's 2004/05 and 2006/07 databases went from the decision on 17 October 2026 to a final
rebuild on 19 October, with **complete facts from one disc** and ratings that already existed. Ours lacks both, so that is a lower limit, not an
estimate. I give no time for the trial: step 3 and the corrections have not been measured. The trial must measure them.

**An update twice a year.** Summer: new squads, promoted clubs, all numbers again. January: moves only. In both, the tool prints a
list of changes and a person approves it before the build, as was done for 2002/03. For Scotland that list
is likely some hundred lines in summer (guess). For ten leagues it is thousands, and each league needs its own people. The work never ends: a season
that is not updated looks old within months, beside a community database that is.

**Running costs.** Sources: 0, or $9 a month for TheSportsDB. Storage: one more file of about 18 MB, like the community's 2026/27.
A lawyer: price not known. The reminders for summer and January would be set up in Zapier, by the owner's rule.

## 6. Rights and risks: questions for a lawyer

This is not legal advice. It says what I found and what to ask.

**What I found**

- **The 2001 data is not ours.** Press reports of the 2003 split say that Sports Interactive kept the player database and Eidos the name
  Championship Manager ([Game Developer](https://gamedeveloper.com/game-platforms/sports-interactive-splits-with-eidos),
  [Wikipedia](https://en.wikipedia.org/wiki/Championship_Manager); read as search results). Eidos made the game free in 2008. **No licence text came with
  it** (`docs/research/2026-10-15-data-set-inventory.md`), so nothing written says that it may be changed and passed on. Our site already lives with this question; a season
  of our own adds "we made a new product from it".
- **UK database right** covers a "substantial investment in obtaining, verifying or presenting" data
  ([regulation 13](https://www.legislation.gov.uk/uksi/1997/3032/regulation/13)). Repeatedly taking small parts can count as
  taking a large one ([regulation 16](https://www.legislation.gov.uk/uksi/1997/3032/regulation/16)). It lasts 15 years
  ([regulation 17](https://www.legislation.gov.uk/uksi/1997/3032/regulation/17)), so for data of 2001 and 2002 it may be over. Copyright lasts much longer. The
  EU has a similar right (I could not open the EU text here).
- **Facts that a league creates itself** may be less protected: the EU court refused such protection for fixture lists
  ([CMS on the cases](https://cms.law/en/gbr/legal-updates/football-fixture-lists-has-the-final-whistle-been-blown-for-database-copyright), read as a search
  result). Match statistics collected by a company are another matter: the holders, the Scottish leagues among them, went to court over live data
  ([CMS](https://cms.law/en/gbr/legal-updates/the-final-score-on-database-rights)).
- **Player names.** A Hamburg court stopped the sale of a FIFA game in Germany for using goalkeeper Oliver Kahn without his consent, although the maker had licences
  from the players' union and the league ([Pinsent Masons](https://www.pinsentmasons.com/out-law/news/football-game-banned-over-players-image-rights)).
- **Club names.** Manchester United sued over its name in Football Manager. It ended in 2021 with a settlement, no fault admitted, and the club renamed in the game
  ([RPC](https://www.rpclegal.com/thinking/ip/segas-battle-against-man-utd-in-football-manager-trade-mark-case-ends-in-settlement/), read as a search result).
- **Personal data.** Names and birth dates of living people, with our opinion of them, are personal data in the EU and the UK.
  Some of the players are under 18.

**Questions to ask**

1. Who owns the 2001/02 database today, and does the free release of 2008 let us change it and pass the result on? What if the owner writes to us?
2. Is any right left in the 2001 data itself: database right, or copyright in the ratings?
3. If we replace every person and rating in the leagues we cover, is it still their database?
4. May we read squads and matches from Wikipedia player by player into our own sheet? At what amount does it become a taking? Does it
   matter that Wikipedia took the numbers from another site?
5. May we use real players' names with ratings that are our opinion? Does it differ in Germany? Must we leave a player out when he asks?
6. May we use club and league names with no badge and a clear "not official"? Is it safer to change some?
7. What must we do under data protection law, above all for players under 18?
8. Does it change the answers if the season is free for all, early for paying members, or only for paying members?
9. Who is liable: the owner as a person? Would a company or an insurance help?
10. Do the same answers cover the community databases that we already host?

### Paid early access, or free for all?

| | Club Legends 14 days early | Free for all from the first day |
|---|---|---|
| How it looks to a rights holder | Real names and the old database help to sell a membership | A fan project; what is sold is Cloud Saves, the Scout and features we wrote |
| Damages, if it goes wrong (guess) | Easier to put a number on | Harder, but **not zero**: the site still earns money and the season draws people |
| Fairness | The community's newer data is free on the same page, and ours would be locked | Same rule for every database |
| People who help to correct | Unpaid work for something sold | Unpaid work for everyone |
| Income lost | None known: nobody has bought a season of ours, as there is none | The same |
| What Club Legends still get | Seasons and features | Features, which is what they get today |

Free for all is the better choice on every line but one: it takes a line out of what Club Legends are promised. That promise is live now:
the terms and the pricing page say "new seasons ... come to Club Legends first", with "We do not promise how many
there will be, or when" (`web/terms.html`, `web/pricing.html`). Since 30 December nothing stands behind the word "seasons". Being free
**lowers** the risk but does not remove it: rights in names and data do not depend on a price.

## 7. Recommendation

**Do the trial only. Do not commit to a season.**

For the trial:
- the first two steps cost no data and no money, and either can end the idea early;
- the tools, the rules of 2026/27 and the test runs exist;
- free sources with clear terms look good enough for one league.

Against a full season now:
- players already have a 2026/27 database, free, with the whole world in it;
- most paid sources do not allow what we need, or their terms could not be read;
- the ratings are untested, and the work comes back twice a year;
- the rights in the 2001 base are an open question that only a lawyer can narrow.

**After the trial**, go on only if it passes, the lawyer sees no stop sign, and enough people offer to look after each
league. Then England next, with made-up players in the clubs not covered.

**The owner's decisions**

1. *Do it, trial only, or not.* Advice: **trial only**, private, with the stop conditions above.
2. *Which league.* Advice: **Scotland**; England if demand matters more than cost.
3. *Who gets a season of ours first.* Advice: **everyone at once**; Club Legends pay for features.
4. *The words "new seasons" in what Club Legends are promised.* Advice: **take them out** of the terms, pricing, account and e-mails, in ten languages, until there is a season to give.
   It takes back something promised to paying members, so it is the owner's call.
   - **An email first.** Section 7 of the terms promises to tell subscribers by email before a change that affects what they pay for.
   - The same words are in the monthly draw: its card and window (`web/drawui.js`, `web/index.html`), its e-mails and its rules
     (`web/draw-rules.html`). The level's text on Buy Me a Coffee may have them too (not looked at).
   - The work was done once: `claude/no-early-seasons` and `claude/no-early-seasons-live` (27 December) changed the words in ten
     languages. The review says they were put on hold by the owner's decision that day, so this asks the owner to think again. They also
     stop any database from having an early day, which fits decision 3.
5. *A lawyer.* Advice: **yes, after a passed trial and before anything is public**, with the ten questions above.
