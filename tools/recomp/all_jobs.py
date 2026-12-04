"""Every nation's jobs together on Job Information (src/recomp_rt/win/all_jobs.c).

The Job Information screen's build 0x6b0b10 goes over every club (0x6b0fce..0x6b1153). A club that
club_can_be_managed 0x544820 lets through and that is not a national side (database_is_national_team 0x53b900 at
0x6b1026) must, at 0x6b1032..0x6b105d, be on a nation's page (not International), in a running competition and of the
page's nation; a national side jumps past that (0x6b1030 jne 0x6b1063) to the International-only test.

The All Available Jobs In One Place patch (John Locke, champman0102.net viewtopic.php?p=77352) makes 0x6b1030 always
jump (75 -> eb at file offset 0x2b1030): here it does with the option all_jobs_together on, as the original with it off.
docs/research/2026-12-04-jobs-and-chairman-options.md.
"""

INSNS = {
    0x6B1030: ("jne 0x6b1063", "if (rt_all_jobs() || !cc_e(F)) goto L_6b1063;"),
}
