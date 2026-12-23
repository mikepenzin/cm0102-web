"""The rule options "30 players for European cups" (src/recomp_rt/win/european_squad.c) and "Bigger national squads"
(src/recomp_rt/win/national_squads.c). Off, every hook gives the original's value.

SQUAD_MANAGER::send_euro_registration_news 0x85b020 counts the players registered so far ([esp + 0xe]) and puts the
most players of the stage ([esp + 0xf]) into the news: 25, and in stage 3 two more than now, up to 25. With 25
registered it sends nothing in stages 1 and 2 (0x85b0a2); in stage 3 it always does. The news text 0x85b190 tells how many may be added (0x85b502).

NationalTeams::select_squad 0x76c120 compares the squad's size with 26 (0x76c769) and 24 (0x76c859) and lays out the
places for it, 23 for any other size.
"""

EUROPEAN = {
    0x85B056: ("mov byte ptr [esp + 0x1b], 0x19", "W8(esp + 0x1bu, rt_euro_squad());"),
    0x85B0A0: ("jne 0x85b0ad", "if (R8(esp + 0xeu) != rt_euro_squad()) goto L_85b0ad;"),
    0x85B0BA: ("mov byte ptr [esp + 0xf], 0x19", "W8(esp + 0xfu, rt_euro_squad());"),
    0x85B0C2: ("jg 0x85b0c8", "if ((int32_t)eax > (int32_t)rt_euro_squad()) goto L_85b0c8;"),
    0x85B502: ("mov eax, 0x19", "eax = rt_euro_squad();"),
}
NATIONAL = {
    0x76C76B: ("jne 0x76c859",
               "if (rt_national_masks(esp + 0x70u, eax & 0xffu)) goto L_76c9e6; if (!cc_e(F)) goto L_76c859;"),
}
INSNS = {**EUROPEAN, **NATIONAL}
