"""The rule option "Restricted tactics" (src/recomp_rt/win/restricted_tactics.c;
docs/research/2026-12-22-patch-rules-small.md). Off, every site is the original's.

tactics_screen_build 0x899ea0 draws the tactics screen:
- 0x89a6a7: the Load button (18 arguments, which the callee 0x55f990 takes off the stack, ret 0x48 at 0x55f9bc).
- 0x89a6b3 and 0x89a83f: Load Preset, when the presets are there (byte 0xb7434a).
- 0x89abd9: the four saved tactics of the list, each when its name is not empty.
- 0x89c6b1 and 0x89c74f: With Ball and Without Ball. With the tactic's value +0xe40 set the original draws them as text
  that cannot be clicked (0x89c6e2, 0x89c780); the rule takes the same path.
"""

INSNS = {
    0x89A6A7: ("call 0x55f990",
               "if (rt_restricted_tactics()) esp += 0x48u; else { esp -= 4; W32(esp, 0x89a6acu); SYNC(); f_0055f990(); "
               "LOAD(); RT_AFTER_CALL(); }"),
    0x89A6B3: ("je 0x89a716", "if (cc_e(F) || rt_restricted_tactics()) goto L_89a716;"),
    0x89A83F: ("je 0x89a8a2", "if (cc_e(F) || rt_restricted_tactics()) goto L_89a8a2;"),
    0x89ABD9: ("je 0x89ac99", "if (cc_e(F) || rt_restricted_tactics()) goto L_89ac99;"),
    0x89C6B1: ("jne 0x89c6e2", "if (!cc_e(F) || rt_restricted_tactics()) goto L_89c6e2;"),
    0x89C74F: ("jne 0x89c780", "if (!cc_e(F) || rt_restricted_tactics()) goto L_89c780;"),
}
