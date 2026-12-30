# Review: claude/contract-back (option contract_back)

Reviewed 2026-12-18 16:06 UTC by the review agent. Branch claude/contract-back at c35d545f (one commit on main cb3d4dbe). Game code, so
a full review.

**No findings.**

## The original's code, read for this review (cm0102.exe 3.9.68)

- 0x872165..0x872197, staff_screens_build_profile_screen. ebx = [esp+0x70] (the bid slot), `ecx = [ebx]`, `cmp byte
  [ecx+0x2c], 5` at 0x872173, `jne 0x87227e` at 0x872177. Then 0x87217d reloads ecx and edx before
  get_future_transfer 0x8cca10 (0x87218a).
  - The patched jump reads only ZF and ecx, and the code it falls through to uses no flag or register the hook could
    change. The future-transfer test still runs.
  - The bid slot comes after the call at 0x872160, which uses the current human's row (`movsx eax, word
    [0xb77c7a]`, 0x872139). That is the same row the hook reads.
- 0x4cc9e0 find_contract_offer: list = [this+0x34]; cursor +0xa = head +2 (0x4cc9ef); it compares item+0 with the staff
  id and item+4 with the club id (0x4cca06, 0x4cca0a).
  - 0x68d1b0 get_next returns [node] and moves on to [node+6].
  - contract_back.c's pending_offer walks the same nodes from the head and writes nothing, so the list cursor the
    game uses is left as it was.
- 0x4ded03..0x4ded0f: find_contract_offer is called with the staff id `[ebx]` and the club id `[esi]`. The CONTRACT_MANAGER
  pointer is at 0xae1050.
  - 0x4dec30..0x4dec47: club = [[0xb74c26 + row*0x300] + 0x39].
  - 0x4e52d8..0x4e52da: bid+0xc is compared with the staff id.
  - The hook reads all of these the same way (rd32 of the club record gives its id, as `[esi]` does).
- 0x4cd230 schedule_offer_decision:
  - It looks up the staff's type-3 date at 0x4cd2b1..0x4cd2b7 and takes it out by setting its staff to -1 at
    0x4cd2c8.
  - It adds one only if no other type-3 date for him is left (0x4cd2f5..0x4cd30c), 1 + random(5) days ahead
    (0x4cd30e..0x4cd324).
  - So a revision leaves one answer date per player, never two. This is the original's own behaviour at every
    offer.
- Withdraw paths: remove_contract_offer 0x4cca70 is called from the transfer manager's bid-ending functions, among them
  0x8bfcb0, 0x8bf680 and 0x8bfa30. The bid dialog's handler 0x8ef9f0 calls each of those three. So a Cancel through the
  bid dialog (0x4e044d, action 2) runs the same code that removes the contract offer.

## Points the orchestrator asked about

- **Option off reads nothing.** `rt_contract_back` is called only when the state is not 5 (`!cc_e(F) && …`) and returns 0
  at `options_bool(OPT_CONTRACT_BACK)` before any game memory is read. Off, the game is the original's.
- **No second offer entry.** The item opens 0x4dd0f0, the same screens as before, and Offer goes through
  add_contract_offer 0x4cc490, which updates the entry it finds for the same staff and club. The author's run shows
  "offers 1" after the revision.
- **No stale answer.**
  - Each revision replaces the answer date (above).
  - The item stays away once the offer is in state 1 or 4. That is the same test the original uses for its own
    Cancel button (0x4dff60).
  - It also stays away once a future transfer exists (0x87218a).
  - The Offer button still goes to the offer-changed screen when the bid has changed since (0x4e05fc).
- **Only the Action menu changes.** The news item's builder is not touched.
- **What a player can no longer see or do:** nothing. The option is off by default; on, it only adds a menu item.
  Withdraw Transfer Bid stays (the item is added before 0x87227e, and the jump target still adds Withdraw).

## Web side

- features.js has the key `contract-back`. settings.js has its Transfers row with `contract-back` as the fifth field,
  as CLAUDE.md asks of a new option. KEPT_OPTIONS and the fake engine list are updated, and the ten languages are added.
- The early lock is generic: the row's feature key reaches rt_web_option_lock, and options_screen.c:1001 leaves the row
  out. settings-check's lock case lists contract_back among the engine's options.

## Checks run here (c35d545f)

- options_test (cmake/ninja Release): ok.
- npm test: 999 pass, 0 fail.
- I18N_STRICT=1 i18n.test: 11 pass, 0 fail.
- settings-check: all ok.
- early-check: all ok.
- Not run here (no full game Data or prematch.sav): contract_back_run.py, same-save and --match. Those are the author's;
  their handoff reports PASS, with --match on a stand-in prematch.sav.
- CI: the Actions API listed no workflow run for c35d545f at this review.

## Non-blocking

- Opened from the Action menu in state 7, the Offer Contract screen for a transfer has Cancel, which opens the bid
  dialog (0x4e044d). The original never reached that dialog in state 7. Going by the code read above, it removes the
  contract offer with the bid, just as the menu's Withdraw Transfer Bid does. contract_back_run.py could press it once
  and check "offers 0" and no answer two days later.
- With the option on, each build of the profile of a player with a bid in state 7 logs "recomp: contract back: … (offer
  state, wage, offers)". It holds numbers only and no names, so it is fine for reports.
