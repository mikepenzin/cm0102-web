# Review: claude/help-auto-save @ e9c5b21d

Date: 23 December 2026 (UTC). Light pass: one paragraph in Help and its nine translations.

**Verdict: ready to merge, no findings. One word in German is worth changing first (below).**

What the paragraph says, checked in the game (desktop build of the same game code):

| It says | Seen |
|---|---|
| Game Options, Game Settings, Auto Save | the menu and the row have these names |
| from Every Week to Every Year | the list: Never, Every Week, Every Two Weeks, Every Month, Every Three Months, Every Six Months, Every Year |
| off until you choose one | the row says Never in a new user folder |
| it saves over the save you play | Every Week, then a holiday of some weeks: the loaded save is written, another save in the folder is not touched |

- **Browser:** by reading. The Auto Save calls the same save function as the menu (0x7617d8, `save_game_data` 0x82e430) with the same folder, and the page stores each `.sav` whose size or time changes (`savesSignature`, `web/loader.js`). So the file is in Saved games like any other.
- **Languages:** the paragraph is in all nine tables. They keep the game's English names, as the other texts about the game's menus do, and add what Every Week and Every Year mean.
- **Phones:** Help at the width of an iPhone 13, ten languages: the paragraph wraps inside the window, four to six lines.

**Not run:** the Auto Save in the browser itself; the web checks. GitHub shows no CI run for this commit.

## Small points (no answer needed)

- **German:** "der Spielzeit" also means "of the season" in football. "im Spiel" says what is meant.
- A career that was never saved has no save to write over. There the game asks for a file name as soon as Auto Save is chosen ("Auto Save Game, Enter File Name", 0x7616e6), and saves over that file from then on. The paragraph does not say so, and the game's own question makes it clear.

## What can a player no longer see or do after it?

Nothing.
