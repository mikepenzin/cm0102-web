"""The rule option "Restricted tactics" (src/recomp_rt/win/restricted_tactics.c;
docs/research/2026-12-22-patch-rules-small.md). Off, every site is the original's.

tactics_screen_build 0x899ea0 draws the tactics screen:
- 0x89a6a7: the Load button (18 arguments, which the callee 0x55f990 takes off the stack, ret 0x48 at 0x55f9bc).
- 0x89a6b3 and 0x89a83f: Load Preset, when the presets are there (byte 0xb7434a).
- 0x89abd9: the four saved tactics of the list, each when its name is not empty.
- 0x89c6b1 and 0x89c74f: With Ball and Without Ball. With the tactic's value +0xe40 set the original draws them as text
  that cannot be clicked (0x89c6e2, 0x89c780); the rule takes the same path.
- 0x8a7b37 and 0x8a7b4b, where the screen opens: the last view and the one before it, as the save keeps them for the
  manager (0x5fc250, 0x5fc370). With Ball and Without Ball become Overview (rt_tactics_view).

The value positions_only takes only With Ball and Without Ball; the others stay the original's (rt_restricted_loading).
Its matches (rt_match_tactic, 0x18e3 bytes just copied to the side's tactic [MATCH_MAN+0x2b]):
- 0x6db8a7, in MATCH_MAN::init 0x6db500: a human manager's tactic, after the copy 0x6db8a2.
- 0x6e0c4a, in MATCH_MAN::choose_computer_tactic 0x6e0230: a computer manager's, after the copy 0x6e0c43 and before
  set_computer_instructions 0x6ddab0.
"""

INSNS = {
    0x89A6A7: ("call 0x55f990",
               "if (rt_restricted_loading()) esp += 0x48u; else { esp -= 4; W32(esp, 0x89a6acu); SYNC(); f_0055f990(); "
               "LOAD(); RT_AFTER_CALL(); }"),
    0x89A6B3: ("je 0x89a716", "if (cc_e(F) || rt_restricted_loading()) goto L_89a716;"),
    0x89A83F: ("je 0x89a8a2", "if (cc_e(F) || rt_restricted_loading()) goto L_89a8a2;"),
    0x89ABD9: ("je 0x89ac99", "if (cc_e(F) || rt_restricted_loading()) goto L_89ac99;"),
    0x6DB8A7: ("mov al, byte ptr [ebp + 0x19]", "SYNC(); rt_match_tactic(ebp); eax = (eax & 0xffffff00u) | R8(ebp + 0x19u);"),
    0x6E0C4A: ("call 0x6ddab0", "SYNC(); rt_match_tactic(ebx); esp -= 4; W32(esp, 0x6e0c4fu); SYNC(); f_006ddab0(); "
               "LOAD(); RT_AFTER_CALL();"),
    0x89C6B1: ("jne 0x89c6e2", "if (!cc_e(F) || rt_restricted_tactics()) goto L_89c6e2;"),
    0x89C74F: ("jne 0x89c780", "if (!cc_e(F) || rt_restricted_tactics()) goto L_89c780;"),
    0x8A7B37: ("mov cl, byte ptr [eax]", "ecx = (ecx & 0xffffff00u) | rt_tactics_view(R8(eax));"),
    0x8A7B4B: ("mov dl, byte ptr [eax]", "edx = (edx & 0xffffff00u) | rt_tactics_view(R8(eax));"),
}
