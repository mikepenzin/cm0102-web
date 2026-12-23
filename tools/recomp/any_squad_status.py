"""The squad status of a computer club's player on his profile, with the option any_squad_status
(src/recomp_rt/win/any_squad_status.c; docs/research/2026-12-23-squad-status-and-facilities.md).

The Contract tab 0x87cd90: at 0x87d333 it asks human_manager_current_controls_club 0x600c90 for the club of his main
contract (0x4cf5a0, kept in [0xae1080]), and je 0x87d474 at 0x87d33d passes over the row "Squad Status" for every other
club. With the option on, that jump is not taken for a player whose status says something. The two tests after it stay: not
for a non-player (0x87d351), not on trial (0x87d37c). The row's value is the plain text of 0x87d46b, since the second
question of the same kind (0x87d411) still says no: the button that changes it (0x87d442) is only for the own club.
"""

INSNS = {
    0x87D33D: ("je 0x87d474", "SYNC(); t0 = rt_any_squad_status(!cc_e(F), R32(0xae1080u)); RT_AFTER_CALL(); "
               "if (!t0) goto L_87d474;"),
}
