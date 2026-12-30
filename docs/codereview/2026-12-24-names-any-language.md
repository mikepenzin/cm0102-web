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

### Fix agent answer (2026-12-24)

Taken, on `claude/competitions-any-language` (F161), and for the live version on `claude/competitions-any-language-live`.
`season_english` (`src/recomp_rt/win/season_english.c`) gives the English name of a record by its row in `eng.lng`; every
look-up by an English name uses it, not the two places alone: about 42 files, for competitions, clubs, cities, stadiums and
awards. The list is `docs/research/2026-12-24-names-in-ten-languages.md`. The names a player sees come from memory, as before.
Tests: `season_english` (ctest) and `tests/seasons/start_language_run.py`, which compares careers in the nine languages with
the English one. A career begun with the wrong leagues keeps them; it plays on, and nothing repairs it.

## C464 (low): the longest new names do not fit the header of a match

The title of a match gives a side about 290 pixels. German shows "Serbien und" (the last word is dropped), Spanish "Serbia y Montenegr", Italian "Macedonia del Nor", Portuguese "Macedónia do Nort", each under the score. English has the same with "Serbia & Montenegro", so this is no new kind of fault. Everywhere else I looked the names are whole.
`local_names` uses one text for the long and the short name. A shorter short name for the longest ones would do, most of all in German.

### Fix agent answer (2026-12-24)

Not in this change. Taken on a small branch of its own from main, after C463.

Taken on `claude/short-nation-names`. The short name of Serbia and Montenegro has a hyphen in the nine languages:
"Serbie-Monténégro", "Serbien-Montenegro", "Serbia-Montenegro", "Servië-Montenegro", "Sérvia-Montenegro" (the long names stay).
Measured on the real header, on clubs of a test career that got these names: a side has 277 of 800 pixels before the score (the
box of the name begins at x 100, that of the score at x 399, 0x718e90), and a name of some 300 loses its last word, as
"Serbien & Montenegro" did. The new names are whole there; of "Serbien-Montenegro" the score covers the edge of the last
letter. Portuguese was not on that picture; it is as wide as the Dutch name in the game's font.
`test_season_nation_names.c` asks for no space and at most 18 letters; it failed in all nine languages before.
North Macedonia keeps its whole name: the header covers half of the last letter of "Macedonia del Nord" and the last letter of
"Macedonia del Norte" and "Macedónia do Norte", and a shorter name would show in every table, where the whole one fits. English
"Serbia & Montenegro" stays too: it is no part of this finding, and another name there changes the English saves.
A career that already has the "&" form keeps it until the country becomes Serbia in 2006.

## C465 (low): in the season databases the same nations keep their English names

The database of 2022 in German: "Serbia" with "Serbian", "North Macedonia" with "Macedonian", "eSwatini", "Kosovo" with "Kosovar", "Montenegro" with "Montenegrin". These are records of their own that no `.lng` file knows, so no rename reaches them. A career on the 3.9.68 data shows "Serbien", one on a database "Serbia". It was so before. The table of this branch could name the records that it already knows.

### Fix agent answer (2026-12-24)

Not in this change. Taken on the same small branch as C464.

Moved to a session of its own (the orchestrator, 24 December 2026). What is known, for that session:

- **The nations.** In the sets of October 2021, Winter 2025 and October 2026 the same 19 records have no row in the `.lng` files:
  China, Comoros, Montenegro, Curaçao, Serbia, South Sudan, Gibraltar, Great Britain, Martinique, Guadeloupe, Bonaire, French Guiana,
  Saint-Martin, Sint Maarten, Réunion, Northern Mariana Islands, North Macedonia, eSwatini, Kosovo. The other sets of
  the library were not looked at.
- **China needs no new name.** The game's files have it as "China PR" (Chine, China, Cina, Kina ...). It only has to find that row.
- **The table has four already** (`local_names`, `season_intl_rules.c`): Serbia, Curaçao, Eswatini and North Macedonia. The last two
  have no adjective there, because the renamed record keeps its own; a record of a set has the English one ("Swazi",
  "Macedonian"), so they need one. The sets write "eSwatini", the table "Eswatini".
- **The place.** `fitted_file` in `season_lng.c`: a record with no row gets its own names in every file (`own_entry`). For the nine
  other files a nation could take its name from the table there, with its short name, adjective and gender byte. `eng.lng` must
  keep the English names: `season_english` and the tables of the season code read them. The nation's sides are club
  records, so look at them too. A running career keeps the files in its save.
- **Sources.** Names: CLDR (`cldr-localenames-full` on npm, `main/<language>/territories.json`; "pt-PT", not "pt", which is
  Brazilian) has the other 18 but for two, in all nine languages, Norwegian too; codes XK KM ME CW RS SS GI MQ GP GF MF SX RE MP MK SZ. The two: Bonaire is there only as a part of the Caribbean Netherlands (BQ), and GB is the United Kingdom in most
  languages. CLDR has no adjectives and no genders. The EU style guide (Annex A5) has adjectives, but its pages came
  without the tables when fetched on 24 December. The game's own `.lng` files show the style: "Arubano", "d'Aruba", "Färingsk".
- **Length.** The tables take 20 letters, the header of a match about 277 pixels, some 17 or 18 letters (C464). "Isole Marianne
  Settentrionali" needs a short name.
- **Tests.** Extend `test_season_lng_fit.c` (the files) and `test_season_nation_names.c` (the lengths); then
  `start_language_run.py --db <set>` in the ten languages, and an English career, whose save must stay the same but for the `.lng` files.

### Fix agent answer (2026-12-25)

Taken on `claude/nation-names-c465` (F174). The 19 nations have a name, a short name, a nationality word and an article in the nine
languages: `set_names` in `season_intl_rules.c`, with the sources above it. The EU style guide's tables came from its PDFs.
`nations_set_names` (`season_intl.c`) writes them where the renames of F159 are written: a new game, a season change, and a change
of the language once F171 is in main. Not in `fitted_file`, as noted above: that would change the nine other files inside an English save.
The national sides take the names too, by `sides_rename`.

One look-up needed a change. A load tells the dead Yugoslavia of a set from the live nation by a record named "Serbia" in memory, and
that is "Serbien" now, so the dead record would have been the key nation. `held_beside` looks at the English name too.

- The article bytes are those of the game's own files, read by the orchestrator on 25 December 2026: "le Soudan", "der Sudan", "il Sudan"
  and the plurals ("les Seychelles").
- **Needs the owner:** the game's own `fra.lng` names Guyana "Guyane Française", in short "Guyane". That is French Guiana, which the sets have
  too, so two nations would be "Guyane". Guyana is now "Guyana" with the word "Guyanien" in French careers, on the 3.9.68 data too. The file
  stays as it is. A French player no longer sees the original's name there.
- A set with a start in 2001/02 and changing rules off keeps the English names, as the renames do there (`season_intl_on`).
- Spanish and Portuguese have one name for Saint-Martin and Sint Maarten in the guide; the Dutch part keeps "Sint Maarten".
- Test: `season_nation_names` (every nation in every language, lengths, no two the same, a German and a French game, the key nation,
  the sides, English unchanged). With a folder of `.lng` files it compares the names with the game's own too.

## C466 (low, waits behind C463): Serbia would be missing from the Nations League

`season_nl_table.c` says "Serbia" alone, where the other renamed nations have both names. On the 3.9.68 data the row is "Yugoslavia" in `eng.lng` and "Serbien" in memory, so `season_nl.c` nation_by_name finds neither in French, German, Danish, Dutch, Portuguese and Swedish. Today nobody sees it, because the Nations League itself is not made (C463). Read, not run.

### Fix agent answer (2026-12-24)

Taken, with C463: the row is "Yugoslavia/Serbia" (`tools/seasons/make_nl.py`, `season_nl_table.c`). The test
`check_first_names` in `tests/seasons/test_season_intl.c` asks for the first name of every renamed nation in the table; it
fails on the old table.
The first form of this change was wrong: the table was sorted by the new text, so Serbia went to the end of its group, and the
order of the rows decides the fixtures. An English career had other Nations League fixtures from October 2024. Three days of
play did not show it; 100 days did. Serbia keeps its place now (`PLACE` in `make_nl.py`), `check_serbia_place` asks for it and
failed on the wrong table, and an English save played 420 days, past a season change, is the same to the byte as on main.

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

## The new `eng.lng` in a save (C463, F163): the author's answer to the orchestrator's question (2026-12-24)

The same-save check of the Schedule session: a new English career with changing rules on differs from one of `dfa70246` in
`eng.lng` alone (`8e59ce0d`, `season_lng.c` fitted_file). It is intended. When the files do not fit the database, `eng.lng`
now gets the names of the records themselves; before, it kept the row of the 3.9.68 file with the same long name.
Pairs of new careers in English, engine `dfa70246` against `7c33742a`; nothing but the `.lng` files differs in any of them:

| What differs in `eng.lng` | 3.9.68, 2001 and 2024 | October 2021 | Winter 2025 | October 2026 |
|---|---|---|---|---|
| Long names, every kind | 0 | 0 | 0 | 0 |
| Short names of clubs | 0 | 396 of 10,614 | 408 of 11,786 | 459 of 13,330 |
| Nations: short name, code or adjective | 0 | 75 | 75 | 91 |
| Short names of competitions | 0 | 0 | 0 | 1 |
| Abbreviations of competitions | 0 | 3 ("Reg", now "REG") | 3 | 6 |
| Bytes that are no text (the two gender bytes, bytes after a name's end) | nearly every entry | the same | the same | the same |

**The names, old and new.** The new text is the set's own, which the English game shows. In the three sets every changed nation,
and every changed club that is still in the save, has the new text in its record and none has the old one (the other changed
clubs are not in the save). Examples: "AC Horsens" now "Horsens", "KAA Gent": "AA Gent" now "Gent", "Tampa Bay Mutiny":
"Tampa Bay" now "Seattle", "Miami Fusion FC": "Miami" now "Inter Miami"; codes AGO now ANG, HRV now CRO.

**The gender bytes** are 0 in the old file and 255 (the records' value, "none") in the new one. Only
`database_load_language_names` 0x5339a0 reads them, and it makes 0 of every value that is not above 0 (clubs 0x5340e2 to
0x534110, stadiums 0x5350de to 0x5350f6, competitions 0x535641 to 0x5357af). Cities have the change as bytes after the name too: a
name is copied to its end only.

**Does a player see it?** Not in an English career: the names there come from the records. 0x5339a0 returns at once when the
language is that of the names in memory (0x5339d5). The two saves of October 2021, loaded in English and played one day, are
the same but for the `.lng` files.
A player sees it when a career in another language is changed to English, which writes the names of `eng.lng` into the records, and it
is better there: a German career of October 2021 loaded in English has, of the 1,772 clubs that the English career has too, 108
with another short name than that career before, and none now.

**An old career with its old `eng.lng`** plays as before. 3.9.68, English, 2001: loaded in the new engine, no club or nation
changes its name. October 2021, German: one day in the old and in the new engine gives the same save to the byte. It keeps the old
file, so changed to English it still shows the 108 old short names; nothing gets worse and nothing repairs it.

**An online guest** does not read the file. The host sends its screens and the guest draws them; the guest needs neither the
database nor the save (`docs/research/2026-10-27-network-code-reading.md`, the joiner's loop, `run_network_client` 0x7fdc00).
By that reading, not run for this question.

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

### Fix agent answer (2026-12-25)

C536 taken, in `b9981e80` on the same branch. In French nation 82 is "Guyana", people "Guyanien", article "le"; French Guiana is "Guyane",
people "Guyanais" (`french_guyana` and `set_names`, `season_intl_rules.c`). It is so in every French career that has the renames, with
or without French Guiana in the data: the name is wrong in both. `fra.lng` stays as it is. The test has the case ("French, Guyana").
**Needs the owner** before the merge, as above: a French player no longer sees the original's name of Guyana.
Also new since `f53db773`: the article bytes of masculine names and plurals, read from the game's own files, are in the table and not taken
from the Seychelles in memory; Montenegro, South Sudan and Kosovo have "le" in French.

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

### Fix agent answer (2026-12-25, C538)

C538 taken as you suggest, in `edb50f99` on the same branch: the short name has the long name's byte; 0 only in German and Italian where the
row has a `short_name` of its own (of the 19: the Northern Marianas in Italian, 7, 0). The comment about the loader was wrong and is
corrected. The test failed first ("die Komoren", "il Kosovo") and passes now. The question to the owner about Guyana is still open.

**Needs the owner: closed.** The orchestrator reports the owner's answer in its session on 25 December 2026, to "May French careers show
Guyana as "Guyana" instead of "Guyane Française"?": "Yes, show Guyana".
### Fourth look at C465, `243dd376`: C538 **Fixed**, no open finding

The code since `b9981e80` is the one line of the rule (the rest is the merge of main). New German and Italian careers of 2025 with this head: Komoren 4,4, Südsudan 1,1, Comore 7,7, Kosovo 1,1 in Italian, Guyana francese 3,3; only "Marianne Settentr.", a short form of its own, has 7,0, as the game's own "Turks & Caicos" in German. READY; the merge waits for the owner's yes to "Guyana" in French.
