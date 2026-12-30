# F171: the season's names after a change of the game's language (`claude/season-names-language`)

## Head `46cd0ce8` (25 December 2026), against `d310bf56`: READY, no finding

A load in another language, or the player's own choice, wrote the names of the data again ("English Premier Division", "Yugoslavia"). Now each competition goes through the names of its seasons again, and the nations and their sides after it.

**Read.** The wrap of 0x5339a0 does its work only when [0x9b5984] has changed, and once for the nested call (English first, then the language). The replay runs only the two steps that write names (`season_kind_comps.after`, `season_kind_names.after`); with no hook season it gives no news. When the name that the competition had does not come back, the record is put back whole before the season before and the one after are tried. No undeclared call (the web compiler refuses them).

**Run** (the branch's own `language_switch_run.py`, with careers that the author did not make). Each chain ends in English and is compared with the same career that stayed in English: the long and short name of every competition, nation and national side.

| Start, rules, leagues | First save | Chain | Result |
|---|---|---|---|
| 2005, on: England, France, Holland, Russia | after 400 days, past the season change | English, German, Spanish, English | same names |
| 2008, on: England, Greece, Holland, Belgium | after 338 days | English, Swedish, English | same names |
| 2010, on: England, Belgium, Greece, Croatia | after 315 days | English, Italian, English | same names |
| 2012, on: England, Holland, Brazil, Italy | after 325 days | English, French, English | same names |
| 2012, on: Spain, England | **day 172 of 2013, while Spain's season change waits for the Segunda's play-off** (update day 170) | English, German (still waiting), English (the change came on day 177) | same names |
| 2014, **off**: England, Spain, Germany | after 400 days | English, Dutch, English | same names |
| 2023 (its own data), on: England, Germany, Spain | after 335 days | English, Portuguese, English | same names |

The fifth is the case that the author had not tried: a change of language while a change of season waits.

**With C465** (`f53db773` merged into my own copy, thrown away after): 2025 with its own data, English, German, French, English: the nations of the set have their German names after the first load, their French ones after the second ("Komoren", "Comores"), and the English ones at the end. The two branches meet in faults.tsv only: keep both rows.

**What a player can no longer see or do:** nothing. New careers of 2024 in German and Portuguese show the short name "UEFA Nations League" where it was that of the Asian record; the author says so too.

Not run: every league at once over a season change, a language change in a career whose names an older version had lost (the author ran one).
