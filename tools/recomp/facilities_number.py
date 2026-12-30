"""The training facilities of a club as a number, with the option facilities_number
(src/recomp_rt/win/facilities_number.c; docs/research/2026-12-23-squad-status-and-facilities.md).

club_screen_draw_info_tab 0x460590, the General Info view: 0x461506..0x4615a9 write one of six texts for the club's level
(club +0x7f) into 0xde1f64, which 0x4615d6 makes a label. At 0x4615ae the text is there and the two arguments of its call
are still on the stack; the club is in the slot that 0x46148d reads as [esp + 0x1c]. The instruction stays as it is.
"""

INSNS = {
    0x4615AE: ("mov cx, word ptr [0xaebdec]", "rt_facilities_number(R32(esp + 0x24u)); ecx = (ecx & 0xffff0000u) | R16(0xaebdecu);"),
}
