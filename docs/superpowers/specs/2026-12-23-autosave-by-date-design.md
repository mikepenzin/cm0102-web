# Autosave by date: design

Half a page before any code. The idea: `docs/features/ideas/autosave-by-date/README.md`.

**In short:** the original already saves by date. What it lacks is a file of its own: it writes over the player's save. So the feature is one
option, "Auto Save keeps its own file", and not a second autosave.

## What the original does (read in the code of 3.9.68)

- Game Settings has the row Auto Save: Never, Every Week, Every Two Weeks, Every Month, Every Three Months, Every Six Months, and a
  year. The number of days, 7 to 365, is in the game options at +0xd (`0x5d83e0`), and the switch is the bit 0x2000 at +0x4.
- It is off by default: Reset writes the flags 0x212552a9 (`0x5d7bd3`), where that bit is clear.
- In the menu bar's handler (`0x7615d0`; the bit is tested at `0x7616ae`) the days since the last save (`0xdd70a0`) are compared with the
  number (`0x7617a3`). When they are reached, the game saves (`0x7617d8`, `save_game_data` `0x82e430`, flags 0x16) **under the name of the
  save in play** (options +0x113). A game with no save file yet (`0xdd7130` is 0, `0x7616e6`) opens the box "Auto Save Game" for a name first.

## What to build

An option `auto_save_own_file`, off by default: the Auto Save writes to "<name> (auto).sav" and leaves the player's save as it is. One such file
a career, replaced each time. Hosted online games have the pattern already: "<name> (online)" (`online_save_names`), and the question at
Exit Game kept as it was (`exit_ask_keep`, both in `leave_save.c`). That is needed here too: otherwise the game would not ask at Exit Game,
though the player's own save is old.

## How it lives with the rest

| | The rule |
| --- | --- |
| `save_backups` | No older copies of an "(auto)" file: it is itself a copy. The player's own saves keep their three when the option is on |
| The browser's storage | One more file as large as the save (27 to 690 MB). On an iPhone that is the price, so the row says "takes the room of one more save" |
| A full storage | The page's warning before a save fails counts it like any save. If the save fails, the player's own save is untouched |
| Cloud Saves | Stays on this device. Otherwise it takes one of the 30 places and goes up again at every autosave, on a phone perhaps over mobile data. The player can rename it, and then it goes up like any save |
| The 30 days of kept versions | Not touched: they are made only when a save in the cloud is written over |
| Saved games | An ordinary row. Delete of a career's save asks about its "(auto)" file too |

## Checks

Same-save with the option off (nothing differs) and on, with Auto Save every week. Not tried yet: the Auto Save in the browser with a save of
several hundred MB. Try that first, on an iPhone's memory limit, because each save there takes memory for a moment.

## To decide

1. This small option in place of the idea as written. I recommend it: a second autosave beside the game's own would confuse.
2. Whether the page should also tell players that Auto Save exists. It is off, deep in Game Settings, and it already protects from a closed tab.
   One line in Help costs nothing, takes nothing away, and can go out before the option.
