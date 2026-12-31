"""The texts of docs/features/patcher (tools/research/patcher_features.py). Our own words: nothing of the patcher's
descriptions is copied. A patch source is (folder of MiscPatches.zip, patch name) or ('main', main window patch)."""

M = 'Misc Patches'
H = 'hodgy Patches'
F = 'fairedinkum Patches'

CATEGORIES = {
    'done': 'Asked for by a player, done (off by default; Club Legends first)',
    'progress': 'Asked for by a player, in progress',
    'screen': 'A screen only (the kind of the earlier options)',
    'borderline': 'Close, but it changes what happens',
    'rules': "Changes the game's rules",
    'tech': 'Fixes of the Windows exe (likely not needed)',
}

ALREADY_IN = [
    ('SeeAnyTeamsFinancesV2', 'option `any_club_finances`'),
    ('Human Manager Attributes', 'option `manager_attributes`'),
    ('Uncap20s', 'option `uncapped_attributes`'),
    ('FindAllPlayers (and FindAllPlayersInvestigation, notes only)', 'option `full_player_search`'),
    ('Coloured attributes (main window `colouredattributes`)', 'option `attribute_colours`'),
    ('Show hidden attributes (main window `addadditionalcolumns`)', 'option `hidden_attributes`'),
    ('Show star players (main window `showstarplayers`)', 'star players, 0.8.0, on by default'),
]

# Patches a player asked for that sit inside a group's folder: (patch, folder, what it does). Shown first in the index.
ASKED = [
    ('No Complaining About Training New Positions', 'rules-fitness-and-training',
     'players no longer complain when trained in a new position (asked for 5 December 2026; the feature: '
     '[../ideas/no-complaints-new-position](../ideas/no-complaints-new-position/README.md))'),
    ('AllowInstantSquadStatusBiddingReset', 'rules-transfers-and-money',
     'in contract talks, a squad status offer (Squad Rotation, say) can be changed at once, without the wait '
     '(asked for 5 December 2026; the feature: [../ideas/squad-status-at-once](../ideas/squad-status-at-once/README.md))'),
]

FEATURES = [
    # ---------------------------------------------------------------- asked for, in progress
    dict(slug='all-jobs-in-one-place', category='done', title='All open jobs on one list',
         short='option `all_jobs_together`: Job Information lists the open and insecure jobs of every chosen nation '
               'on each nation\'s page, and on International with the national sides (asked for as "AllJobsTogether")',
         source='Patch AllAvailableJobsInOnePlace (by John Locke; champman0102.net viewtopic.php?p=77352).',
         patches=[(M, 'AllAvailableJobsInOnePlace')],
         what="""
Job Information (the manager's menu) lists the clubs whose manager's job is open or insecure, for one nation at a
time, and the national sides on International. With the patch every nation's page lists the clubs of every nation
chosen at the start, and International lists them as well as the national sides.
""",
         how="""
Done: the option `all_jobs_together`, off by default (Squads tab of the Options box; Settings, Patches on the page,
features.js `all-jobs-together`). The jump 0x6b1030 of Job Information's build 0x6b0b10 always jumps with it on
(src/recomp_rt/win/all_jobs.c, tools/recomp/all_jobs.py). Research, what the screen shows off and on, and the checks:
docs/research/2026-12-04-jobs-and-chairman-options.md.
""",
         questions="""
- None open. The list keeps the original's order (by job security) and pages above 100 rows, as the original.
"""),
    dict(slug='chairman-attributes', category='done', title="A chairman's attributes on his profile",
         short="option `chairman_attributes`: a chairman's Profile tab shows his seven chairman lines (a forum patch, "
               "not in the patcher's repository)",
         source='Not in the patcher: ChairmanAttributes of the CM0102 Starter Kit\'s Misc Patches (a forum patch). '
                'Its bytes were not reached; the change is read from the game\'s code.',
         patches=[],
         what="""
A chairman's Profile tab shows his Business Acumen, Discipline, Interference, Man Handling, Patience, Resources and
Ambition, each a number and words; the original draws them only with a developers' bit that no normal game sets.
Other non-players such as Managing Directors show nothing new. The Squad Hub of the page shows them too (Managers
tab, "As a chairman").
""",
         how="""
Done: the option `chairman_attributes`, off by default (Squads tab of the Options box; Settings, Patches on the page,
features.js `chairman-attributes`). The je 0x87b11c of the Profile tab 0x87a510 does not jump with it on
(src/recomp_rt/win/chairman_attributes.c, tools/recomp/chairman_attributes.py). Research, what the profile shows off
and on, and the checks: docs/research/2026-12-04-jobs-and-chairman-options.md.
""",
         questions="""
- The patch's own lines, if a player has them: compare them with the one jump the option changes.
"""),
    # ---------------------------------------------------------------- screen only
    dict(slug='combined-appearances', category='screen', title='Appearances as one number',
         short='Player History shows 20 appearances instead of 10(10); a second form counts league games only',
         source='Patches CombineApps and CombineAppsLeagueOnly (hodgy; champman0102.net viewtopic.php?p=9891).',
         patches=[(H, 'CombineApps'), (H, 'CombineAppsLeagueOnly')],
         what="""
A player's history shows appearances as starts(subs), e.g. "10(10)". The first patch shows one number, the sum
("20"). The second shows league appearances only, as the game keeps for old seasons; the full split stays in the
lower part of the screen.
""",
         how="""
An option with three values, say `history_appearances` = `split` (the original, the default), `total`, `league`.
Only the text of the Player History column changes.
""",
         questions="""
- One option with three values, or two switches? One option reads better in the Options box.
- Do other screens (club history, search columns) show the same split? The patch changes one place.
"""),
    dict(slug='no-comparison-question', category='screen', title='No question when a player is set for comparison',
         short='no "are you sure" when a player is set as the first or second player of a comparison',
         source='Patch DontAskAboutPlayerComparison.',
         patches=[(M, 'DontAskAboutPlayerComparison')],
         what="""
Setting a player as the first or second player of the comparison asks for a confirmation each time. The patch
skips the question and sets the player.
""",
         how="""
An option, off by default, say `compare_without_asking`. With it on, the confirmation box is answered yes without
being shown. Check first whether the Bosman Edition's own comparison screen (compare.c, compare_screen.c) already
changed this path.
""",
         questions="""
- The Bosman Edition already has its own comparison screen: is the question still there in it?
"""),
    dict(slug='more-offer-amounts', category='screen', title='More amounts in the transfer offer list',
         short="the transfer offer's drop-down has more amounts, up to 175m",
         source='Patches GiveMoreOptionsInOfferDropDownV2 (and the older GiveMoreOptionsInOfferDropDown).',
         patches=[(M, 'GiveMoreOptionsInOfferDropDownV2'), (M, 'GiveMoreOptionsInOfferDropDown')],
         what="""
The amount list of a transfer offer gets more steps, so a large amount is quick to pick. V2 goes from 0 up to 175m
(0, 100k, 500k, 1m, 5m, 15m, 30m, 50m, 75m, 100m, 125m, 150m, 175m); the first version stops at 75m.
""",
         how="""
An option, off by default, say `more_offer_amounts`. With it on, the drop-down lists the longer set of amounts. The
player still picks the amount; nothing about the offer's handling changes.
""",
         questions="""
- Which set (V2's)? Amounts in the game's currency setting (pounds, euros): check how the list's values are shown.
- The page's own offer screen (Squad Hub) has its own amounts: keep them as they are.
"""),
    dict(slug='future-line-transparent', category='screen', title="Clear background for a named line in Future",
         short="a player's Future section: a line naming another person no longer sits on a dark block",
         source='Patch MakeFutureLineProperlyTransparent (asked by dw82 on the forum).',
         patches=[(M, 'MakeFutureLineProperlyTransparent')],
         what="""
In a player's Future section, a line that names another player or staff member (a link) is drawn on a dark block,
unlike the other lines. The patch draws it on the clear background like the rest.
""",
         how="""
Likely not an option: a fix of how a line is drawn. Check whether the Bosman Edition already draws it well
(clickable names, `clickable_names`, changed how named lines draw). If the dark block is still there, fix it for
everyone; if Mike wants the original look kept, make it an option.
""",
         questions="""
- Is the dark block still there in the Bosman Edition (with clickable names on and off)? A picture of both.
"""),
    dict(slug='scoreboard-look', category='screen', title='Another look for the match scoreboard',
         short='another look for the scoreboard of the match screen',
         source='Patch ScoreboardPatch (credit Gio or Fiestita; a picture on the forum thread t=11661).',
         patches=[(M, 'ScoreboardPatch')],
         what="""
Changes how the scoreboard of the match screen looks (layout and colours of the score box).
""",
         how="""
An option, off by default, say `scoreboard_style`. The Bosman Edition draws the match screen at other sizes
(widescreen, the browser's picture fill): the scoreboard must be checked at each size.
""",
         questions="""
- Find the forum picture first: is the new look worth an option?
- Does it clash with the widescreen layout or the HD text (0.5.1)?
"""),
    dict(slug='attributes-as-stars', category='screen', title='Attributes as stars',
         short='attributes as 1 to 5 stars on the player screen instead of 1 to 20',
         source='Patch JL_MakeAttributesShowAsStars (John Locke; champman0102.co.uk thread t=68, p=336099).',
         patches=[(M, 'JL_MakeAttributesShowAsStars')],
         what="""
The player screen shows each attribute as 1 to 5 stars instead of the number 1 to 20 (a vaguer, scout-like view).
Its author says the contract screen works but could not promise no crash elsewhere.
""",
         how="""
An option, say `attribute_scheme` value or a new switch `attribute_stars`, off by default. Note the existing
`attribute_scheme` (the browser page's Help box sets it, columns.c): stars could be one more scheme of it. Every
screen that shows attributes needs a check (player, search, compare, training, Squad Hub stays numbers).
""",
         questions="""
- One more value of `attribute_scheme`, or its own option? Likely the first.
- Which screens show stars: player screen only (as the patch), or every screen with attributes?
- How are 1-20 mapped to 5 stars (1-4, 5-8, ...)? Read the patch's code for its mapping, then decide.
- Most of its bytes land at 0x40282d..0x402892, inside a mapped function of another file: likely the patch's own
  code written over code it thinks unused. Check that function is really dead in the Bosman Edition; our version
  would be new runtime code anyway.
"""),
    dict(slug='blind-mode', category='screen', title='Blind mode: no attributes on the player screen',
         short='"blind mode": the player screen shows no attributes (search and training still do)',
         source='Patch HideAttributesPlayerScreen68TapaniSaturn.',
         patches=[(M, 'HideAttributesPlayerScreen68TapaniSaturn')],
         what="""
For players who want it harder: the player screen hides every attribute. Search and training still show them (the
player is trusted not to look).
""",
         how="""
An option, off by default, say `blind_mode`. With `attribute_scheme` it could be a value too ("hidden"). Decide
whether the other screens (search, training, compare, Squad Hub) hide them as well; a blind mode that hides them
everywhere is more honest than the patch.
""",
         questions="""
- Player screen only, or every screen of the game? And the Squad Hub of the page?
- The patch is for 3.9.68 with Tapani and Saturn: check it against the clean 3.9.68 code.
"""),
    dict(slug='highlight-good-players', category='screen', title='Good players brighter in search results',
         short='search results: good players a little brighter, poor ones greyer',
         source="Patch TapaniHighlightPlayersInSearch (from Tapani's 2.21 patcher).",
         patches=[(M, 'TapaniHighlightPlayersInSearch')],
         what="""
The search results colour each player's name by how good he is: brighter for good players, greyer for poor ones.
A slight difference.
""",
         how="""
An option, off by default, say `search_highlight`. It shows ability the game hides (like `hidden_attributes`): the
same exception, Mike's call; its settings line says so.
""",
         questions="""
- Mike: is showing ability through a colour acceptable (as hidden attributes)?
- Which value sets the colour (current ability, reputation)? Read the code.
"""),
    dict(slug='position-in-tactics-view', category='screen', title="A player's position in the tactics view",
         short="the tactics view shows each player's position",
         source='Main window checkbox "Position in tactics view" (Patcher.cs, `positionintacticsview`).',
         patches=[('main', 'positionintacticsview')],
         what="""
The tactics view shows each player's position (e.g. "D C", "AM RC") next to his name.
""",
         how="""
An option, off by default, say `tactics_positions`. Check the tactics screen's columns first: the Bosman Edition
already changed positions on tactics (docs/research/2026-10-16-foreign-and-tactics-positions.md), and the browser
page shows the tactics screen at other sizes.
""",
         questions="""
- Does the Bosman Edition's tactics view already show positions somewhere (a column, a tooltip)?
- Room on the row at 800 by 600 and in widescreen.
"""),
    dict(slug='hidden-attributes-italian', category='screen', title='Hidden attributes column readable in Italian',
         short='the hidden attributes column with tighter spacing so its Italian names are not cut',
         source='Patch "Secret Attributes Tighter Spacing For Italian Language" and the main window form '
                '`addadditionalcolumns_italy`.',
         patches=[(M, 'Secret Attributes Tighter Spacing For Italian Language'), ('main', 'addadditionalcolumns_italy')],
         what="""
With the hidden attributes column on and the game in Italian, the attribute names are cut. The patch spaces the
column tighter so every name reads.
""",
         how="""
Not an option: a fix of `hidden_attributes` for long names. Check `hidden_attributes` in Italian (and German,
Dutch, French, Spanish: the other long ones) and fix the layout for every language.
""",
         questions="""
- Which languages cut names today? A picture of each with `hidden_attributes` on.
"""),
    dict(slug='bigger-fonts', category='screen', title='Every font one size bigger',
         short='every font of the game one size bigger',
         source='Patch Increase_Font_Size_By_1 (champman0102.net viewtopic.php?p=83113).',
         patches=[(M, 'Increase_Font_Size_By_1')],
         what="""
Every font of the game is one size bigger, for readability.
""",
         how="""
Likely an option of the display, off by default, say `bigger_text`. The Bosman Edition has its own text drawing
(HD text, 0.5.1; docs/specs/2026-10-13-text-and-fonts-spec.md) and the browser scales the picture: a bigger font may
not fit the original's boxes. Try it on every screen before deciding.
""",
         questions="""
- Is it needed with HD text and the browser's picture fill? Phones may want it most.
- Which screens cut text with it?
"""),
    dict(slug='page-down-key', category='screen', title='Page Down key (PageDownPatch)',
         short='a key patch; the patcher has no description of it',
         source='Patch PageDownPatch (no description file in the zip).',
         patches=[(M, 'PageDownPatch')],
         what="""
No description. From its name, likely Page Up and Page Down scroll a list a page at a time. Read the code at the
addresses below to find out.
""",
         how="""
If it is a key for scrolling lists: likely for everyone, not an option (the Bosman Edition already has `shortcuts`).
Check the keys the Bosman Edition already handles (keys.c) first.
""",
         questions="""
- What does it do? Read the code first.
"""),
    # ---------------------------------------------------------------- borderline
    dict(slug='pause-on-minor-injury', category='borderline', title='Stop the match for every injury',
         short='the match stops for a minor knock too, so you can bring on a substitute',
         source='Patch PauseOnMinorInjury.',
         patches=[(M, 'PauseOnMinorInjury')],
         what="""
The match stops for a substitution when one of your players is injured, but not for a minor knock. With the patch it
stops for every injury.
""",
         how="""
An option, off by default, say `pause_on_any_injury`. The stop is a screen; what the player does then (a
substitution) changes the match, as any substitution would. Prove with the same-save runs that the option on, with no
substitution made, gives the same match as off.
""",
         questions="""
- Does the stop itself change anything (a random draw at the stop)? The same-save and match runs tell.
"""),
    dict(slug='private-bids', category='borderline', title='Which bids you are told about',
         short='the original tells you of bids meant to be private; hide them (or keep them)',
         source='Main window checkbox "Hide non-public bids" (`hideprivatebids`) and patch ShowPrivateBids (its '
                'undo).',
         patches=[('main', 'hideprivatebids'), (M, 'ShowPrivateBids')],
         what="""
The original tells you about bids between other clubs that were meant to be private. The hide patch stops those news
items; the show patch puts back the original for patched exes.
""",
         how="""
An option, off by default (the original), say `hide_private_bids`. Only the news you get changes, but news items can
be part of the game's state (the news list in the save): the same-save runs decide whether it is an option or a rule.
""",
         questions="""
- Are the news items saved? If so, a save with it on differs from one with it off: then a new-game setting, not a
  switch.
"""),
    dict(slug='first-name-only', category='borderline', title='A new manager with a first name only',
         short='Start new game accepts a manager with no second name',
         source='Patch RemoveSecondNameRequirement.',
         patches=[(M, 'RemoveSecondNameRequirement')],
         what="""
When a new game starts, the manager's second name must not be empty. With the patch, a first name alone is accepted.
""",
         how="""
Likely for everyone, not an option. Check every screen that shows the manager's name with an empty second name
(news, Job Centre, history, the online games' lobby, Season review on the page) before allowing it.
""",
         questions="""
- Does any screen break or look odd with an empty second name?
"""),
    dict(slug='attribute-masking-off', category='borderline', title='Attribute masking off by default',
         short='attribute masking starts off in a new game (a choice in the game anyway)',
         source='Patch AttributeMaskingOffByDefault (no description file in the zip).',
         patches=[(M, 'AttributeMaskingOffByDefault')],
         what="""
Attribute masking (players you have not scouted show no attributes) is on when a new game starts. The patch starts
it off. It can be switched in the game anyway.
""",
         how="""
A default of a new game, say `attribute_masking` = on (the original) or off, read at Start new game. The game's own
choice still changes it during the game.
""",
         questions="""
- Is it worth a setting when the game has the choice? Maybe only if players ask.
"""),
    # ---------------------------------------------------------------- rules
    dict(slug='rules-substitutes', category='rules', title='Substitutes: bench and used',
         short='9 named and 5 used substitutes (for all, all but England, Brazil, Italy, England, French finals, '
               'Copa Libertadores); 7 subs',
         source='Misc patches on substitutes and the main window checkbox "7 subs" (`sevensubs`).',
         patches=[(M, '9and5SubsForEverything'), (M, '95SubsForAllApartFromEngland'), (M, 'BrazilSubsTo9'),
                  (M, 'CopaLibertadores9Subs'), (M, 'Coup de France and Trophee des Champions Finals 95 Subs'),
                  (M, 'English Subs to 9 Named 5 Used'), (M, 'Italy Subs to 9 Named 5 Used'), ('main', 'sevensubs')],
         what="""
Changes how many substitutes sit on the bench and how many can come on, for every competition or for some.
""",
         how="""
**Built** (22 December 2026): rule option `substitutes`. [How it works](../../../research/2026-12-22-patch-rules-substitutes.md).

The Bosman Edition already has this: the rules table's `bench` and `subs_used` columns, season by season. A
"modern subs" choice would be a new-game setting that takes, from a season on, the bench and subs of today (9 and 5)
for every competition, and it needs no patch: the rules table writes them.
""",
         questions="""
- Max: a "modern subs" setting, or keep the real rules per season (the table)?
"""),
    dict(slug='rules-foreign-players', category='rules', title='Foreign players and work permits',
         short='no foreign player limits (all, EU, MLS, Portugal, England, Basque clubs, Poland, Turkey), no work '
               'permits, no 3 non-EU limit',
         source='Misc patches on foreign players and work permits, and the main window checkbox "Remove 3 non-EU '
                'limit" (`remove3playerlimit`).',
         patches=[(M, 'NoForeignRestrictionsForAll'), (M, 'NoForeignRestrictionsForEU'), (M, 'NoWorkPermits'),
                  (M, 'No MLS Foreign Restrictions'), (M, 'Portugal_No_Restrictions'),
                  (M, 'RemoveBasqueRestrictions'), (M, 'RemoveEnglandForeignPlayerRestrictions'),
                  (M, 'Xeno Polish Foreign Restrictions Change'), (M, 'TurkishSubsForeignRestrictionsPatch'),
                  ('main', 'remove3playerlimit')],
         what="""
Removes or loosens the limits on foreign and non-EU players: in the match squad, when signing, and the work permit.
""",
         how="""
**Built** (22 December 2026): rule options `no_foreign_limits_in` (one nation, or the EU) and `basque_clubs_any_player`; everywhere: `no_foreign_limits`, there before. [How it works](../../../research/2026-12-22-patch-rules-small.md).

The match squad limit and the signing caps are rules of each nation (docs/research/2026-10-16-sweep-rulebooks.md:
the restriction record byte +5, TRANSFER_RULES +0x13 and +0x14; src/recomp_rt/win/foreign.c). Where the game decides
a work permit was not traced yet. A "no foreign limits" setting would be a new-game setting that writes those values.
""",
         questions="""
- Max: which of these make sense next to real rules per season (the Bosman ruling of 1995 is the edition's name)?
- Work permits: trace where the game decides them first.
"""),
    dict(slug='rules-loans', category='rules', title='Loans',
         short='more loans, no 4-month limit, loans may play in Europe, non-EU loans, no loan protection',
         source='Misc patches on loans.',
         patches=[(M, 'IncreaseLoans'), (M, 'LoansUpdate'), (M, 'Remove4MonthLoanLimit'),
                  (M, 'AllowLoansToPlayInEurope'), (M, 'AllowNonEULoans'), (M, 'RemoveEUOnlyLoanRestriction'),
                  (M, 'RemoveLoanProtection')],
         what="""
More loans per season (2 to 9 for England, Scotland, France, Ireland), loans of players over 18 longer than four
months, loaned players registered in Europe, non-EU players on loan, and loaned players that can be bought (a
Saturn rule undone).
""",
         how="""
**Built** (22 December 2026): rule option `loans_end_any_time`. [How it works](../../../research/2026-12-22-patch-rules-small.md).

Loan protection, the rule that `RemoveLoanProtection` takes out of a Saturn exe, is not in 3.9.68. **Built the other way
round** (30 December 2026): option `no_bids_on_loan`, code of our own. [How it works](../../../research/2026-12-30-no-bids-on-loan.md).

Loan rules are in each nation's TRANSFER_RULES (docs/research/2026-10-16-sweep-rulebooks.md). The Bosman Edition
also has its own loan code (loan_release.c). A setting per rule, chosen at Start new game, or rules table columns.
""",
         questions="""
- Max: which loan rules are wrong for the seasons the edition plays, and which are a player's wish?
"""),
    dict(slug='rules-retirements-and-ages', category='rules', title='Retirements and ages',
         short='no retirements, no retirement before 34, managers retire later, very young and old people allowed',
         source='Misc patches on retirements and ages.',
         patches=[(M, 'NoMoreRetirements'), (M, 'RetirePatchV4'), (M, 'raise_retirement_of_employed_managers'),
                  (M, 'raise_retirement_of_unemployed_managers'), (M, 'AllowYoungAndOld'),
                  (M, 'AllowVeryYoungPlayers')],
         what="""
Players never retire, or not before 34; managers (employed or not) retire later; the database may hold people
younger or older than the game's limits without the game changing their age.
""",
         how="""
New-game settings (retirement age floors), or a fix for the data editor's people (the age limits: the Library and
the page's data set editor would want them). Read where the game decides a retirement first.
""",
         questions="""
- Max: are retirements of 30-year-olds a bug of the original worth fixing for everyone?
"""),
    dict(slug='rules-regens', category='rules', title='Regens and pregens',
         short='more pregens, regens of high potential moved to good nations, Brazil regens with common names, the '
               'regen fixes, potential 200',
         source='Misc patches on regens and pregens, and the main window checkboxes "Regen fixes" (`regenfixes`), '
                '"New regen code" (`tapaninewregencode`), "Make your potential 200" (`makeyourpotential200`).',
         patches=[(M, 'AlwaysRegenToNewGoodCountry'), (M, 'IncreasePregensMultiplierTo1.30'),
                  (M, 'IncreasePregensMultiplierTo1.50'), (M, 'IncreasePregensMultiplierTo1.90'),
                  (M, 'UseCommonNamesForBrazilRegens'), (M, 'TurnOffTapaniRegens'), ('main', 'regenfixes'),
                  ('main', 'tapaninewregencode'), ('main', 'makeyourpotential200')],
         what="""
More made-up young players at the start (pregens); a regen of high potential gets a strong football nation; Brazil
regens get short (common) names; the regen fixes and Tapani's regen code; your own manager's potential set to 200.
""",
         how="""
**Built** (22 December 2026): `makeyourpotential200` as the rule option `manager_potential_200`. [How it works](../../../research/2026-12-22-patch-rules-small.md).

New-game settings (the pregen count is read at Start new game). The name fix for Brazil could be for everyone
(long names cut on screens). `makeyourpotential200` is a cheat for the player's own manager: Max's call.
""",
         questions="""
- Max: more pregens as a setting? The Brazil names for everyone?
"""),
    dict(slug='rules-fitness-and-training', category='rules', title='Fitness and training',
         short="other dates for the slack part of the year, or none; no complaints about training new positions",
         source='Misc patches on fitness and training.',
         patches=[(M, 'FitnessPatch'), (M, 'NicksFitnessPatchV3'), (M, 'No Complaining About Training New Positions')],
         what="""
Players have a slack part of the year and a training part; the first patch moves its dates, the second removes the
slack part (and keeps clubs outside the chosen leagues at normal fitness). The third stops players complaining
about training a new position.
""",
         how="""
**Built** (22 December 2026): covered by `fitness_fix`, there before. [How it works](../../../research/2026-12-22-patch-rules-small.md).

New-game settings, or fixes for everyone if Max finds the original wrong for the seasons the edition plays (e.g.
leagues whose seasons run in another part of the year).
""",
         questions="""
- Max: is the slack part a bug for leagues with summer seasons (Scandinavia, Americas)?
"""),
    dict(slug='rules-transfers-and-money', category='rules', title='Transfers, contracts and money',
         short="the board doesn't cancel offers, half signing-on fees, equal transfer funds per nation, season "
               'tickets in the first year, cash above 2 billion, youngsters and wages, January signings in the '
               'Champions League, squad status reset, unprotected contracts',
         source='Misc and fairedinkum patches on transfers and money, and the main window checkbox "Disable '
                'unprotected contracts" (`disableunprotectedcontracts`).',
         patches=[(M, 'DontRejectOffersV2'), (M, 'HalveSigningOnFees'), (M, 'NoTransferFundCountryBiasV2'),
                  (M, 'EnableSeasonTicketMoneyOnFirstYear'), (M, 'EnsureCashDoesNotResetToZero'),
                  (M, 'StopYoungstersAlwaysRejectingOffers'), (M, 'PlayersAlwaysAskForWageTheyWant'),
                  (M, 'AllowJanuaryTransfersInChampionsLeague'), (M, 'AllowFutureTransfersToBeFarOut'),
                  (F, 'AllowInstantSquadStatusBiddingReset'), ('main', 'disableunprotectedcontracts')],
         what="""
The board no longer cancels a transfer it finds unrealistic; players ask half the signing-on fee; every nation's
clubs get the same share of their balance as transfer funds; season ticket money comes in the first season too;
cash above about 2 billion no longer resets to zero; players under 18 no longer refuse every offer; players ask for
the wage they want; players signed in January may play in the Champions League; future transfers may be dated far
out; a squad status offer can be changed at once in contract talks; no unprotected contracts.
""",
         how="""
DontRejectOffersV2 is done (asked for by a player, December 2026): the option `board_allows_any_fee`, off by default
(Transfers tab of the Options box; Settings, Patches on the page, features.js `board-allows-any-fee`), as the patch:
TRANSFER_MANAGER::check_board_veto 0x8cdb80 returns 0 at 0x8cdc55 with it on (src/recomp_rt/win/board_veto.c,
tools/recomp/board_veto.py; docs/research/2026-12-05-board-veto.md, tests/smoke/board_veto_run.py).
Of the others, some are fixes of the original that Max may want for everyone (season ticket money in the first season,
the cash reset, which the Bosman Edition may already handle with its own money code). The rest are rules: new-game
settings.
""",
         questions="""
- Max: which are bugs (for everyone) and which are a player's wish (a setting)?
- Cash above 2 billion: does the Bosman Edition overflow there? A save with a rich club tells.
"""),
    dict(slug='rules-match-engine', category='rules', title='Match engine',
         short="goalkeepers' handling and reflexes, the creativity bug, marking and positioning clamps, restricted "
               'tactics',
         source='Misc patches on the match engine and the main window checkboxes "Restrict tactics" '
                '(`restricttactics`) and the super keepers fix (`fixsuperkeepers`).',
         patches=[(M, 'FixGoalieStatsV3'), (M, 'UnlockYourCreativity'), (M, 'MarkingAndPositionClampTo75'),
                  (M, 'MarkingAndPositionClampTo100'), ('main', 'restricttactics'), ('main', 'fixsuperkeepers')],
         what="""
Fixes of the match engine found by the community: reflexes used for creativity above some values (UnlockYour
Creativity), marking and positioning not clamped (two clamps, 75 or 100), handling and reflexes too linked for
goalkeepers, keepers too strong; and a limit on which tactics the player may use.
""",
         how="""
**Built** (22 December 2026): rule options `marking_limit` and `restricted_tactics`; 127 is `creativity_marking_fix`, there before. [How it works](../../../research/2026-12-22-patch-rules-small.md). `restricted_tactics` has a third value since 28 December 2026, `positions_only`: no With Ball and Without Ball positions for anyone, Load stays ([how](../../../research/2026-12-28-tactics-positions.md)).

Every one changes matches. A fix of a real bug of the original could be for everyone, but it changes every result:
Max's call for a release, with the match checks. Never a switch during a career.
""",
         questions="""
- Max: is the creativity bug (reflexes used for creativity) a fix the edition wants?
"""),
    dict(slug='rules-managers-and-board', category='rules', title='Managers, jobs and the FA',
         short='manage any team, more jobs abroad, shorter FA appeals',
         source='Main window checkboxes "Manage any team" (`manageanyteam`) and "Jobs abroad boost" '
                '(`jobsabroadboost`), and patch ReduceFAAppealTime.',
         patches=[('main', 'manageanyteam'), ('main', 'jobsabroadboost'), (M, 'ReduceFAAppealTime')],
         what="""
Start a game at any club (also ones the game does not offer), get offered jobs abroad more often, and an FA appeal
answered in two days or less.
""",
         how="""
Manage any team would be a Start new game choice. The jobs abroad boost and the appeal time are rules: new-game
settings.
""",
         questions="""
- Max: is "manage any team" wanted (clubs of leagues that are not chosen)?
"""),
    dict(slug='rules-squads-and-registration', category='rules', title='Squads and registration',
         short='clubs with a B team load 50 players, 30 players for European cups, bigger national squads',
         source='Misc patches on squads.',
         patches=[(M, 'BTeamsIncreaseTo50Players'), (M, 'Xeno Register 30 Players for Euro Comps'),
                  (M, 'Xeno National Squad Increase')],
         what="""
A club with a B team loads 48 players from the database where a club with a reserve team loads 50: the patch gives
it 50. European competitions allow 30 registered players; national squads get bigger.
""",
         how="""
**Built** (22 December 2026): rule options `european_squad_30` and `bigger_national_squads` (B teams of 50 players: `b_team_clubs_50`, there before). [How it works](../../../research/2026-12-22-patch-rules-squads.md).

The 48 for B teams may be a bug worth fixing for everyone (it changes which players a new game loads). The others
are rules of competitions: the rules table.
""",
         questions="""
- Max: the B team 48 as a bug fix for every new game?
"""),
    dict(slug='rules-competitions', category='rules', title='League and cup changes, renames',
         short='promotion, relegation, cup formats, nations moved to other confederations, renames, fixtures; '
               'the Saturn and year folders',
         source='Misc and fairedinkum patches on competitions, the Saturn and yearly folders of the zip, and the main '
                'window patches for English leagues, China, transfer windows and the euro.',
         patches=[(M, 'IncreasePromotionToDivision3To2Places'), (M, 'Tapani_Relegation_Patch'), (M, 'WalesPatch'),
                  (M, 'PolishFACupRemove2ndLegs'), (M, 'Australia to Asia V2'),
                  (M, 'Asia Cup add only reputable teams'), (M, 'World Cup first year add reputable teams'),
                  (M, 'Include SanMarino in Euro Qualifiers (Tapani)'),
                  (M, 'hodgy Replace Northern Ireland With Austria'),
                  (M, 'SwapNationalLeagueNorthForSouthernPremierOnSaturn'), (M, 'Saturn_v8_2019_PointsDeduction'),
                  (M, '[HIDDEN} 3.9.68 to Saturn 9 - FA Cup Changes'), (M, 'Yugoslavia_To_Serbia'),
                  (M, 'Northern Ireland and Interamerican Renaming Fix'), (F, 'EPLFixtureFixes'),
                  (F, 'SaturnPatchUpdateEuroBidsHostsFor2019'), (F, 'SaturnPatchUpdateWCHostsFor2019'),
                  ('main', 'chinapatch'), ('main', 'englishleaguenorthpatch'),
                  ('main', 'englishleaguenorthpatchrelegation'), ('main', 'englishleaguenorthawards'),
                  ('main', 'englishleaguesouthawards'), ('main', 'transferwindowpatch'), ('main', 'tapanieurofix'),
                  ('main', 'fixworldcuppre2000')],
         folders=['Saturn v1', 'Saturn v2', 'Saturn v3', 'Saturn v4', 'Saturn v5', 'Saturn v6', 'Saturn v7',
                  'Saturn v8', 'Saturn v9', '2020 Patches', '2021 Patches', '2022 Patches', '2023 Patches',
                  '2024 Patches', '2025 Patches', '2026 Patches'],
         what="""
Restructures of leagues and cups (promotion places, relegation where there was none, two-legged rounds, nations moved
between confederations, who is added to a World Cup or Asian Cup), renames (Yugoslavia to Serbia), fixture lists and
hosts, and the big yearly and Saturn sets that bring the game's competitions closer to a later season.
""",
         how="""
This is the Bosman Edition's own work: the rules table changes leagues and cups season by season (0.6.0 to 0.7.3),
with the skill `league-research` for each competition. These patches are a list of what the community wanted: a
source of ideas for the next leagues to research, never code to take.
""",
         questions="""
- Which of these does the rules table already cover? Compare with the table before researching one.
"""),
    # ---------------------------------------------------------------- technical
    dict(slug='exe-fixes', category='tech', title='Fixes of the Windows exe and of patched exes',
         short='admin rights, closing the window, CD checks, splash screen, stack size, network games, idle '
               'sensitivity, free space for Tapani and Saturn, crash protections, older versions (3.9.60, 3.9.65)',
         source='Misc patches for the exe, the Protection, 3.9.60 and 3.9.65 folders, and the main window patches for '
                'the exe.',
         patches=[(M, 'Android11Patch'), (M, 'CleanUpOnCloseWindow'), (M, 'FixNetworkGames'),
                  (M, 'MakeExeRequireAdmin'), (M, 'TurnOffForcedAdminRequirement'), (M, 'Stack Increase'),
                  (M, 'TapaniSpacePatch'), (M, 'SaturnSpacePatch'), (M, 'FixSaturnFrenchJokerWindowPatch'),
                  (M, 'GoldCupCrashFixV2'), (M, 'Possible Argentinian Aug 1st Points Issue'),
                  (M, 'Disable virtual_staff.cpp 195 error'), (M, 'match_eng_1225_error_turn_off'),
                  (M, 'IgnorePlayerHistoriesOnLoad'), (M, 'All Tested 2020 + Saturn Patches'),
                  ('main', 'idlesensitivity'), ('main', 'idlesensitivitytransferscreen'),
                  ('main', 'idlesensitivitytransferstatusscreen'), ('main', 'idlesensitivitydisciplinescreen'),
                  ('main', 'disablecdremove'), ('main', 'disablesplashscreen'), ('main', 'allowclosewindow'),
                  ('main', 'forceloadallplayers'), ('main', 'to1280x800'), ('main', 'tapanispacemaker'),
                  ('main', 'changegeneraldat'), ('main', 'changenamecolour'), ('main', 'changeregistrylocation'),
                  ('main', 'memorycheckfix'), ('main', 'removemutexcheck'), ('main', 'datecalcpatch'),
                  ('main', 'datecalcpatchjumps'), ('main', 'comphistory_datecalcpatch'),
                  ('main', 'addextraspaceheader'), ('main', 'bugfixes')],
         folders=['Protection Patches', '3.9.60 Patches', '3.9.65 Patches'],
         what="""
Changes to the Windows exe: run as admin or not, close the window cleanly, Android 11, network games, stack size,
CD and splash screen, registry location, another resolution, free space in the exe for the Tapani and Saturn
patches and fixes of their bugs, crash protections (null pointers, staff records, transfer offers, the World Cup),
idle sensitivity (the game's speed when no input comes), skip loading player histories, and the same for older
versions of the game.
""",
         how="""
See below. Two to look at: the crash protections of the Protection folder (do the same crashes happen in the clean
3.9.68 the Bosman Edition plays?), and IgnorePlayerHistoriesOnLoad (faster new games; but the histories are data the
game shows, so not for everyone: the page's "new game stuck at Player histories" work already looked at this step).
""",
         questions="""
- Protection patches: which crash of the clean 3.9.68 does each guard? A crash report of the page that matches one is
  the reason to look.
"""),
]
