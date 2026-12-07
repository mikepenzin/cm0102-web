# Review: claude/stale-offer-terms (66e92d9f)

Reviewed 2026-12-07 23:17 UTC against origin/main. One commit, game code: the original-faults group stale_terms, checked in the wrap of TRANSFER_MANAGER::handle_player_accepted_terms 0x8c2180 (season_loan_keepers.c).

No findings.

What I checked, in the disassembly of the original:
- **The search for the person.**
  - 0x8c2241..0x8c225f: the offer is [[tm] + 4*index]; a null offer returns at 0x8c2249. The person matches when [offer+0xc] equals [staff].
  - Otherwise 0x8c22d8..0x8c230b walk the list at [offer+4]: an empty list goes to 0x8c237f. The iterator 0x68d1b0 starts at [list+2], keeps its place in [list+0xa], gives [node] and moves to [node+6]. The person matches when [item] equals [staff].
  - rt_stale_terms walks the same way: node = [list+2], item = [node], next = [node+6], compare [item] with the id. It also mirrors the original's index checks (0x8c21a9, 0x8c21de).
- **The unset local.** A person in neither place, or an empty list (after its error log), reaches 0x8c23e2 with edi taken from the unset [esp+0x14] and [esp+0x1c] never written.
  - A transfer posts them at 0x8c2894 into 0x8d8e90.
  - The other branch, +0x1f == 1, also uses that edi, at 0x8c23f0 (0x53c590) and 0x8c241c.
  - So leaving out the whole call covers both branches.
- **The return.**
  - The original ends with `ret 0x14` (0x8c28b9), and the wrap's `cpu.esp += 4 + 0x14` matches.
  - The caller at 0x4cf413 ignores eax: it jumps to 0x4cf42d and clears bit 7 of the person's byte +0xb (0x4cf42d..0x4cf447) itself, as the commit says.
  - The wrap changes no callee-saved register.
- **The switch.** The group is gated by fixes_on_group(STALE_TERMS). It is listed in the usage text, original_faults.py and smoke_run's ORIGINAL_FAULT_GROUPS, so RECOMP_ORIGINAL_FAULTS=keep:stale_terms brings back the original.

Notes, not findings:
- The original clears byte +0x2e of the offer at the index (0x8c2259) before it searches; the left-out call does not. The offer is another person's deal, and the original goes on into unset locals after that write, so there is no defined behaviour to keep.
- `logged[id]++` is a byte, so the log line comes again every 256 calls for the same person. That is harmless.

What can a player no longer see or do? Nothing. A day of such a game stopped the browser build before; it now goes on.

Not run here: the engine build, same-save and the native repro (no game Data in this container). The author reports same-save PASS and the RECOMP_GUARD repro.
