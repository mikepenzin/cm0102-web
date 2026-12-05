# More patches of the CM0102Patcher community that could be options

5 December 2026, asked by Mike after a player's request (AllJobsTogether, ChairmanAttributes): which other patches of
Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher: `MiscPatches.zip`, the main window's checkboxes) could come in
the way the earlier ones did (docs/research/2026-12-03-patch-options.md): an option, off by default, that changes what
a screen shows or how a screen is used, never a decision of the game. Nothing of the patcher is copied (no licence);
each candidate needs its own note that reads the game's code at the patch's offsets and cites the functions.

The names and one-line descriptions below are the patcher's (its .txt files); none is checked against the code yet.
Every patch of the zip and of the main window now has a feature folder in `docs/features/patcher/` (README.md there:
the list): what it does, how it would come in, and the addresses and functions it touches.

## Already in the Bosman Edition

- SeeAnyTeamsFinancesV2: `any_club_finances`. Human Manager Attributes: `manager_attributes`. Uncap20s:
  `uncapped_attributes`. FindAllPlayers: `full_player_search`. Coloured attributes: `attribute_colours`. Show hidden
  attributes: `hidden_attributes`. Show star players: star players (0.8.0, on by default).

## Asked for, done

- AllAvailableJobsInOnePlace (Misc; the player's "AllJobsTogether"): option `all_jobs_together`.
- ChairmanAttributes (not in the patcher's repository; a forum patch): option `chairman_attributes`.
- Both: docs/research/2026-12-04-jobs-and-chairman-options.md.
- DontRejectOffersV2 (Misc; "the board refusing deals", the first that changes the game): option
  `board_allows_any_fee`, Mike's yes on 5 December 2026. docs/research/2026-12-05-board-veto.md.

## Candidates: a screen only (the same kind)

| Patch (folder) | What it does | Note |
|---|---|---|
| CombineApps, CombineAppsLeagueOnly (hodgy) | Player History shows one number of appearances ("20") instead of "10(10)"; the second counts league games only | display only |
| DontAskAboutPlayerComparison (Misc) | no "are you sure" when a player is set for the comparison | one dialog less |
| GiveMoreOptionsInOfferDropDownV2 (Misc) | the transfer offer's drop-down has more amounts (0 to 175m) | the player still chooses the amount |
| MakeFutureLineProperlyTransparent (Misc) | a player's Future section: a line that names another person no longer sits on a dark block | display only |
| ScoreboardPatch (Misc) | another look for the match scoreboard | display only; check it with widescreen |
| JL_MakeAttributesShowAsStars (Misc) | attributes as 1 to 5 stars on the player screen | its author warns of possible crashes: test well |
| HideAttributesPlayerScreen (Misc) | "blind mode": no attributes on the player screen (still in search) | for players who want it harder |
| TapaniHighlightPlayersInSearch (Misc) | search results brighter for good players, greyer for poor ones | shows ability the game hides: the same exception as hidden attributes, Mike's call |
| Position in tactics view (main window) | a player's position shown in the tactics view | display only |
| Secret Attributes Tighter Spacing For Italian Language (Misc) | the hidden attributes column readable in Italian | a fix for `hidden_attributes`, not an option |
| Increase_Font_Size_By_1 (Misc) | every font one size bigger | likely clashes with the page's layout and widescreen: test first |

## Close, but they change what happens

- PauseOnMinorInjury: the match stops for every injury, not only the serious ones (the player then chooses; the
  match itself may not change, to be checked with the same-save runs).
- ShowPrivateBids / Hide non-public bids: which bids the player is told about.
- RemoveSecondNameRequirement: a new game's manager with a first name only.
- AttributeMaskingOffByDefault: attribute masking off at the start of a new game (it is a choice in the game anyway).

## Not this kind: they change the game's rules

Subs (9 and 5 and the like), foreign players and work permits, loans, retirements, regens and pregens, fitness and
training, transfer funds and signing-on fees, Don't reject offers, league and cup restructures (the Saturn and year
folders), and the fixes for other patched exes (Saturn, Tapani). These change the game's decisions: the Bosman
Edition's own rules work, not options of this kind.
