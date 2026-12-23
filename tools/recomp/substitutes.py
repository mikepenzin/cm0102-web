"""The rule option substitutes (src/recomp_rt/win/season_kind_subs.c, rt_subs_option): two classes pack the named
substitutes (+0x49) and the substitutes used (+0x4a) of the competition esi into a fixture on the stack themselves,
instead of through set_fixture_substitutes. The word they store, and the register that keeps it for the next change of
its flags (0x908852, 0x9223f1), takes the option's counts. With the option off the word stays as it is.
"""

INSNS = {
    # UsaMls::create_season_fixtures 0x9086e0
    0x908822: ("mov word ptr [esp + 0x81], cx",
               "ecx = (ecx & 0xffff0000u) | rt_subs_option(esi, ecx & 0xffffu); W16(esp + 0x81u, ecx & 0xffffu);"),
    # WcSouthAmericanLeague::add_fixed_fixture 0x922350
    0x9223EC: ("mov word ptr [esp + 0x69], ax",
               "eax = (eax & 0xffff0000u) | rt_subs_option(esi, eax & 0xffffu); W16(esp + 0x69u, eax & 0xffffu);"),
}
