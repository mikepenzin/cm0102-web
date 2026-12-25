# Review: claude/names-any-language (F158 Real new players, F159 the renamed nations)

- Commit: `7193b498` against `d133e29e`
- Reviewer: the third code reviewer, 24 December 2026
- **Verdict: right in what it does and ready to merge, with the preview first as for all game code. C464 to C466 are small and may follow. C463 is much bigger than this branch and older; it is the same fault for the names of competitions.**

## C463 (HIGH, on main too, not made here): in the nine other languages a new career gets neither the real clubs of its season nor many competitions

F156 to F159 are about nations. The names of **competitions** have the same fault. The tables name them in English, and the memory holds the player's language:
- `find_division` (`src/recomp_rt/win/season_clubs.c`, the club moves of a start season) compares with `div[t].at + COMP_NAME`;
- `season_comps_record` (`src/recomp_rt/win/season_comps.c`, 25 callers) compares with `season_change_data_name`, which is the name in memory when the record was not renamed.

Run: start 2024 with its database, every league, changing rules on, 80 days, the same build, English and German.

| | English | German |
|---|---|---|
| divisions with a list of clubs | 45 | 1 ("905 divisions not in it") |
| clubs moved | 497 | 25 |
| Serie A | 20 clubs | 18 |
| Brazil, first and second division | 20 and 20 | 28 and 28 |
| Argentina, first division | 30 | 20 |
| Japan's J1 | 20 | 16 |
| MLS | 29 | 12 |
| Sweden, Norway, first division | 16 and 16 | 14 and 14 |
| UEFA Nations League, Copa Sudamericana, Recopa, AFC Champions League Two, Serie C2/A, National League Cup, 11 state championships of Brazil | there | not there |

46 rows of the start report differ. Main `d20980c4` gives the same German numbers (1 division, 25 clubs, the same competitions missing). The German careers of 2018 and 2021 and a Danish one of 2025 have no UEFA Nations League either.
There is no box and no lost save. The player plays the wrong leagues, and a career begun so keeps them. Certain for German; the other eight languages have translated names for the same records in their `.lng` files, so the same follows (read, not run).
Suggestion: `season_lng_comp_english`, as for nations and clubs, used in both places, and a run that compares the start report of a language with the English one. That run finds every place at once.

## C464 (low): the longest new names do not fit the header of a match

The title of a match gives a side about 290 pixels. German shows "Serbien und" (the last word is dropped), Spanish "Serbia y Montenegr", Italian "Macedonia del Nor", Portuguese "Macedónia do Nort", each under the score. English has the same with "Serbia & Montenegro", so this is no new kind of fault. Everywhere else I looked the names are whole.
`local_names` uses one text for the long and the short name. A shorter short name for the longest ones would do, most of all in German.

## C465 (low): in the season databases the same nations keep their English names

The database of 2022 in German: "Serbia" with "Serbian", "North Macedonia" with "Macedonian", "eSwatini", "Kosovo" with "Kosovar", "Montenegro" with "Montenegrin". These are records of their own that no `.lng` file knows, so no rename reaches them. A career on the 3.9.68 data shows "Serbien", one on a database "Serbia". It was so before. The table of this branch could name the records that it already knows.

## C466 (low, waits behind C463): Serbia would be missing from the Nations League

`season_nl_table.c` says "Serbia" alone, where the other renamed nations have both names. On the 3.9.68 data the row is "Yugoslavia" in `eng.lng` and "Serbien" in memory, so `season_nl.c` nation_by_name finds neither in French, German, Danish, Dutch, Portuguese and Swedish. Today nobody sees it, because the Nations League itself is not made (C463). Read, not run.

## Run (native engine, own careers, changing rules on, stops at a wrong read)

| Career | Result |
|---|---|
| Spanish, 2001 start, and German, 2003 start, **made by the version before** | load and play on 330 and 430 days; the nation and its side take the new name at the next season, no box |
| Italian, 2005 start, 400 days, loaded, 20 days | "Serbia e Montenegro", from July 2006 "Serbia" |
| French, German, Italian, Portuguese, Spanish, 2018 start | the five renames each, on nation and side |
| German, 2021 start with its database, saved and loaded | the dead record Yugoslavia stays out |
| German, 2022 start with its database, Real new players on, all due | 161 joined in 25 days, 135 at their own club, none without a nation; saved and loaded |

**On screen** (search, squad, player, match, fixtures): Italian "Serbia", "Serbo (46 pres/10 gol)"; German "Serbien und Montenegro", "Serbisch"; Spanish "Serbia y Montenegro", "Serbio"; French, Portuguese and Italian North Macedonia, with the right article in "Dados da Macedónia do Norte". Codes, articles and word forms follow the way of the game's own `.lng` files.

What a player can no longer see or do: nothing. The author ran Real new players in ten languages; not repeated.

## Second look: `d6947eb5` (short names with "&")

One commit, `7193b498..d6947eb5`: the short name of Serbia and Montenegro has "&" in eight languages; the long name stays. **Ready to merge, the verdict above stands.**

Run: German and Portuguese, 2003 start, 75 days, no box; `season_nation_names` passes. On screen the lists say "Sérvia & Montenegro", the squad's title "Sérvia e Montenegro", the buttons below a match "Serbien & Montenegro Statistiken", nothing cut there.
**C464 stays open, low:** the header of a match still cuts it. Portuguese shows "Sérvia & Monteneg" with the score over the end, as English does. German, Danish and Swedish have one letter more, so the last word goes: "Serbien &". There a short name of at most 19 letters stays whole or nearly so ("Serbien & Monteneg.", or "Serbien/Montenegro", 18). The test allows 20.

## Second look at C463 to C466

C463 and C466: **Fixed.** C464 and C465: **open, low**, on a branch of their own. The runs are in 2026-12-24-competitions-any-language.md.

## C464, `ae642eaf` (claude/short-nation-names)

**Fixed. Ready to merge.** The short name of Serbia and Montenegro has a hyphen and at most 18 letters in all nine languages; the test asks for both. Read: only the shown short name changes, every look-up goes by the English name, and nothing in the code or the tests looks for the "&" form in these languages. The author's runs were not repeated. North Macedonia may stay as it is: half a letter under the score is less than a cut name in every table.
What a player can no longer see or do: nothing.

### Second look at C465, `f53db773` (25 December 2026): the finding is Fixed; one new small one, C536

**Fixed.** With the database of December 2025, the 19 nations have their names in the language of the game, and so have their sides.

- German, England's leagues, 2025: made, saved, loaded, 330 days played past the season change, saved and loaded again. No box; no two nations with the same name; the 19 nations as in the table, and nothing else in the nations' data differs from main's career but their words.
- `held_beside`, which the author asked to look at hard: Yugoslavia stays the dead record beside "Serbien" at each of the three loads (a wrong answer would have been the box 5809).
- French, 2025: made, saved, loaded; the article byte of "Comores" and "Îles Mariannes du Nord" is that of the Seychelles (3). The list of North American nations looked at on screen.
- English, 2025, 120 days: the same save as main's, to the byte.
- No undeclared calls (the web compiler refuses them).

#### C536 (LOW, sure): in French two nations are now called "Guyane Française"

The game's own French file calls **Guyana** "Guyane Française", short "Guyane", people "Guyanais" (`fra.lng`, nation 82). The new row for French Guiana is "Guyane française", people "Guyanais". So a player from Guyana and one from French Guiana have the same nation and nationality on every screen that shows the long name; until now the second one was "French Guiana". In the list of nations the short names stand side by side: "Guyane" (which is Guyana) and "Guyane française".

The author's own test finds it when it gets the game's folder: `season_nation_names_test <Data folder>` prints "FAIL … fra.lng: nation 82 is Guyane française too". CI has no such folder, so it stayed green.

Idea: the game's name for Guyana is the wrong one. Give nation 82 "Guyana", "Guyanien" in French where the set has French Guiana, or give French Guiana a name that cannot be mistaken.

While testing this in French I found a fault that main has too, and that is much worse: C537, `2026-12-25-french-career-super-cup-box.md`. It is not of this branch.

**Verdict: READY**, C536 can come with it or after it. What a player can no longer see or do: nothing. Not run: the full same-save set, other databases, the seven other languages in a career (their names were checked by the author's test only).

### Third look at C465, `b9981e80` (`f53db773..b9981e80`; `76ae5404` adds docs only): C536 Fixed, READY for the merge once the owner has said yes to "Guyana"; one small new one, C538

**C536: Fixed.** French careers made with this head: of 2025 with its own data (made, saved, loaded) and of 2001 with the game's own data. Guyana is "Guyana", "Guyanien", article 2 ("le"); French Guiana is "Guyane", "Guyanais". No two nations share a long or a short name. The author's test passes with the game's own folder. No undeclared calls.

The long names' article bytes are now as the files have them: French Comores 3 as Seychelles, Soudan du Sud 2 as Soudan; German Komoren 4 as Seychellen, Südsudan 1 as Sudan; Italian Comore 7, Sud Sudan 1.

#### C538 (LOW, sure of the bytes): in German and Italian the short names lose their article byte

`season_intl_article` gives 0 for a short name in German and Italian, because "the byte of a short name is 255, which the loader makes 0". The loader does not: where the file has no short name of its own, the nation gets the **long** name's byte for the short name too. Read from the saves of new careers of 2025 (long byte, short byte):

| | the game's own nations | the set's nations on this branch |
|---|---|---|
| German | Seychellen 4,4; Philippinen 4,4; Sudan 1,1; Schweiz 2,2; Iran 1,1 | Komoren 4,**0**; Südsudan 1,**0**; Nördliche Marianen 4,**0** |
| Italian | Seychelles 7,7; Sudan 1,1; Svizzera 3,3; Filippine 7,7 | Comore 7,**0**; Sud Sudan 1,**0**; Kosovo 1,**0**; Montenegro 1,**0**; Guyana francese 3,**0**; Riunione 3,**0** |

Only a name with a short form of its own has 0 (German "Turks & Caicos" 4,0). So a German or Italian sentence with the short name can miss its article for these nations. I did not look for the sentences. Idea: the long name's byte for both, but 0 in these two languages where the row has its own `short_name`. `f53db773` had the rule nearly right, with the Seychelles' short byte.

**What a player can no longer see or do:** in French, Guyana's old name "Guyane Française"; the author lists it for the owner, and the merge waits for that.

### Fourth look at C465, `243dd376`: C538 **Fixed**, no open finding

The code since `b9981e80` is the one line of the rule (the rest is the merge of main). New German and Italian careers of 2025 with this head: Komoren 4,4, Südsudan 1,1, Comore 7,7, Kosovo 1,1 in Italian, Guyana francese 3,3; only "Marianne Settentr.", a short form of its own, has 7,0, as the game's own "Turks & Caicos" in German. READY; the merge waits for the owner's yes to "Guyana" in French.
