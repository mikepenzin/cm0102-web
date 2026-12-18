# Contract Back: the squad status again (option `contract_back`)

The player who asked for Contract Back (Matthew) showed in a screen recording (18 December 2026) what he wants: from
the news item "Offer contract to <player>" he opens Offer Contract, and the screen says "<player> has no interest in
negotiating terms as a squad rotation player." The squad status he chose first is locked: he can only go Back or
Cancel, never pick first team and offer again. The orchestrator's task: with the same option on, Offer Contract again
(from the news item and from the Action menu) lets the manager choose the squad status again, then negotiate as usual.
Option off: exactly the original. Builds on `docs/specs/2026-12-18-contract-back.md`. Branch `claude/contract-back-status`.

## The PC patch

fairedinkum's AllowInstantSquadStatusBiddingReset, in Nick's CM0102Patcher (`MiscPatches.zip`, `fairedinkum
Patches/AllowInstantSquadStatusBiddingReset.patch`, read 18 December 2026; on the 3.9.68 exe), is two bytes:

    000DD265: 74 EB      file offset 0xdd265 = 0x4dd265: je 0x4dd2c9 becomes jmp (the talks record is not read)
    000DDA31: 74 EB      file offset 0xdda31 = 0x4dda31: je 0x4dda57 becomes jmp (Set Role At Club locks nothing)

(.text starts at file offset 0x1000 for 0x401000.) Its note: the original "makes you wait around 2 weeks before it
resets itself"; with the patch, a player not interested in one status can at once be offered another. It acts in every
contract talk of the human. Nothing of it is copied here (no licence): the change below is written from the code.

## What the original does

Read in `cm0102.exe` 3.9.68 (SHA-256 0c78e7da…ff86).

**The talks record.** `CONTRACT_MANAGER` ([0xae1050]) keeps one record per player, manager and club: +0x28 the array,
+0x2c the count, 0x15 bytes each. `add_talks_record` 0x4c9f60 (staff, manager, club, status) writes the player's id
(+0, 0x4ca11e), the club's id (+4, 0x4ca135), the manager's id (+8, 0x4ca191), today's date (+0xc, 0x4ca154 copies
[0xae2c90] with 0x417c10) and the squad status (+0x14, 0x4ca179). When a record for the three is already there
(the search at 0x4c9fb5) it returns at once (0x4c9fbf → 0x4ca1ab): **the first status of the talks is kept** until the
record is taken out (`0x4ca1c0`, called at 0x7ab43c and 0x8ca741, where a deal ends; the patch's note speaks of about
two weeks).
Its one caller is the Set button of Set Role At Club, the handler 0x4ddf20 (action 2 at 0x4de0be; the call at
0x4de14a), which then opens the Offer Contract screen with the status set (0x4de1f0 or, with a transfer offer,
0x4de5d0; 0x4de188..0x4de1ca).

**The lock.** `contract_screens_offer_contract_to_staff` 0x4dd0f0 (staff, TRANSFER_OFFER** or 0, open, force) is the
way in from every Offer Contract (the news item, the Action menu's item 0xc at 0x889077, the other callers at
0x4dca26, 0x4e5825, 0x88908b, 0x889226). It reads the record with `find_talks_record` 0x4ca2a0 (call 0x4dd258, into
edi and [esp+0x24]). With one (`je 0x4dd2c9` at 0x4dd265 not taken):

- its status goes into [esp+0x18] (0x4dd26c); on the day the status was set (the date equal to today, 0x4a7f20 at
  0x4dd282, which compares day and year) and with fewer than two of the 0x4cb990 counts (0x4dd28b), the Offer Contract
  screen opens at once with that status (0x4dd2a1..0x4dd2c8, or 0x4dd3bb). No Set Role At Club.
- on a later day, Set Role At Club opens with the record (screen slot 5, 0x4dd682) and its status (slots 1 and 6,
  0x4dd609..0x4dd61e). Its builder 0x4dd6c0 draws every other status as plain text, not a choice, when there is a record
  and a status (0x4dda2b..0x4dda52: `je 0x4dda57` at 0x4dda31, the other statuses go to 0x4dda1e, 0x804100 at
  0x4ddb7a).

So a player with no interest in the status chosen first can only be offered that status again: Matthew's screen. The
refusal itself is the Offer Contract screen's (builder 0x4deac0, state 1 at 0x4df4ee → 0x4e06e0 at 0x4dfe24; the text by
the status at 0x4e0ff9..0x4e11a8, "has no interest in negotiating terms as a squad rotation player" 0x9b075c at
0x4e10a5). The lock does not depend on the answer: it holds for the first status whatever he said.

## The change

`tools/recomp/contract_back.py`, two instructions; `src/recomp_rt/win/contract_back.c`, two functions.

- 0x4dd265 `je 0x4dd2c9` becomes: no record, or `rt_contract_back_status(staff, [esp+0x248])` says the talks are open,
  then edi and [esp+0x24] are 0 and the code goes on at 0x4dd2c9 as when there is no record. Set Role At Club then
  opens with every status the original allows (the board's limits for the fee stay, 0x4dd46e..0x4dd5f7), the status it
  thinks best chosen. One place does what the patch's two bytes do: with no record, the builder's test at 0x4dda31 has
  nothing to lock either.
- After the Set button's 0x4c9f60 (at 0x4de151, `mov ecx, 0xb74450`): `rt_contract_back_status_set(staff, offer,
  status)` writes the status just set, and today's date, into the record, under the same test. Without it the record
  keeps the refused status, and the original's lock that follows an offer (the same day, or Set Role At Club with one
  status on a later day) would be on the wrong status.

The test of `rt_contract_back_status` / `_set`: the option on and **no contract offer of the human's club waiting for
the player's answer** (the offer that
`pending_offer` finds, as `rt_contract_back` does, in neither state 1 nor 4, the original's test at 0x4dff53..0x4dff6d).
So:

- After a refusal (no offer was made): Set Role At Club, any status, then the offer as usual.
- While an offer waits for his answer (Contract Back's first part): the original's lock stays, on the status offered,
  and Offer Contract opens the screen with the offer filled in as before. Nothing of Contract Back changes.
- Option off: the hooks return at once, before any read; the game is the original's.
- Every contract talk, as the patch: a player being bought and a free agent alike. Your own player's new contract never
  goes through Set Role At Club (0x4dd30e..0x4dd3cd opens the Offer Contract screen at his status; seen with Vieira,
  start.sav, on and off alike), so nothing changes there.

Where it differs from the patch, and why: the patch lifts the lock also while an offer waits for the answer, which would
put Set Role At Club before Contract Back's revision of a pending offer (the first part, `2026-12-18-contract-back.md`)
and drop the offer's status; here the original's lock stays then. And because the original never updates the record,
the status set is written into it (above).

The answer, the wage and the board: the original's. The new status gets the Offer Contract screen of that status (its
wage limit: £90,000 a week for first team against £55,000 for squad rotation in the test below), the demand and the
answer rules of any offer. The AI does not use these screens.

## Text

- settings.txt (`options.c`): a sentence on the status added to `contract_back`'s comment.
- The options box (Transfers / Game tab): the note "Change an offer, or a squad / status he turned down".
- The page: the row's description and the features line widened, in the ten languages (`web/settings.js`,
  `web/features.js`, `web/i18n-*.js`). Same key `contract-back`, same early access.

## Checks

- `tests/smoke/contract_back_status_run.py` (start.sav; Pauleta of Bordeaux, Approach To Buy £100M, accepted 16.7.01):
  the news item's Offer Contract, squad rotation, Set, Back; the news item's Offer Contract again, Back; his Action
  menu's Offer Contract. Off: both times the Offer Contract screen at once, squad rotation kept, no log line. On: both
  times Set Role At Club ("squad status open again", twice); first team, Set ("squad status set 2"), Offer, Yes; his
  Action menu logs the offer pending (one offer). On main's build the two on-checks fail (0 opened, nothing set).
- The same check, a free agent: David Smith (no club, 16), Approach To Sign, decent young player, Set, Cancel;
  Approach To Sign again. Off: the Offer Contract screen at once (£275 a week, the status kept). On: Set Role At Club
  ("squad status open again"); hot prospect, Set ("set 5"): the Offer Contract screen of that status (£650 asked,
  £12,500 allowed). On main's build the on-check fails.
- The same check, your own player's new contract: Vieira, Offer New Contract, Back, again: the Offer Contract screen
  both times, on and off, nothing logged. The original never shows Set Role At Club there, so the owner's "renewals too"
  (18 December) needs nothing more: there is no lock to lift.
- No player of start.sav found in a short search (Rivaldo, Shevchenko, Hasselbaink, Nedved, Crespo, Trezeguet,
  Batistuta, Kluivert reject the move; Viduka refuses for Leeds, not for the status; Mike Duff, Kanouté, Pauleta accept
  squad rotation) gives the status refusal itself, so the check uses the lock that follows it, the same code (the record
  at 0x4dd258 does not depend on the answer).
- `tests/smoke/contract_back_run.py` (the first part) unchanged.
- Same save: `contract-on`, `contract-off`, `off`, `locks` and `--ref-build` main, start.sav and a new game.
- `tests/options`: the new sentence of the comment.

## A real run (option on)

Linux build, start.sav, `CONTRACT_BACK_KEEP=<folder> python3 tests/smoke/contract_back_status_run.py`:

1. Off (the original): Offer Contract again, the screen at once at squad rotation: ![](2026-12-18-contract-back-status/2-off-again.png)
2. On, from the news item: Set Role At Club: ![](2026-12-18-contract-back-status/3-on-again.png)
3. On, from the Action menu: ![](2026-12-18-contract-back-status/4-on-again-action-menu.png)
4. First team: the Offer Contract screen of that status (£90,000 allowed): ![](2026-12-18-contract-back-status/5-on-first-team.png)
5. After Offer, Yes: his Action menu keeps Offer Contract (the offer pending): ![](2026-12-18-contract-back-status/6-on-offer-pending.png)

Nothing a player has today goes: the option is off by default; on, it adds a choice where the original had none.
