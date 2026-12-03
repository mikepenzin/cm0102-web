"""A human manager's own attributes on his profile (src/recomp_rt/win/manager_attributes.c).

The human managers' staff records are the last 16 places of the staff table: ids from [0xae2364] - 16 up to the count
[0xae2364]. Three functions of the staff profile hide the attributes of a person in those places (a computer
manager's show), each with a range test of the staff id [ebx] or [ebp] against ecx = [0xae2364] and edx = ecx - 16:

- the staff profile builder 0x870650: 0x874a93..0x874aa2 (jl/jge to 0x874ab9 skip the attribute page set up at
  0x874aa4..0x874ab1), 0x874ab9..0x874ace (je/je/jl to 0x874adc skip mov esi, 1 at 0x874ad0, the page that shows
  them), 0x874bf6..0x874c0b (jge to 0x874c0d keeps the page);
- the Profile tab 0x87a510: 0x87a657..0x87a670 (jl to 0x87ccf2: no attributes for a human manager's place);
- the transfer tab 0x87dd80: 0x87de19..0x87de27 (jge to 0x885719).

The Human Manager Attributes patch (Xeno, champman0102.net viewtopic.php?p=26692) makes 0x874a9a and 0x874aa2
always jump (eb) and the others never (90 90 / six 90): here each becomes rt_manager_attributes() with the option
manager_attributes on, the original's test with it off.
"""

ON = "rt_manager_attributes()"
INSNS = {
    0x874A9A: ("jl 0x874ab9", "if (%s || cc_l(F)) goto L_874ab9;" % ON),
    0x874AA2: ("jge 0x874ab9", "if (%s || !cc_l(F)) goto L_874ab9;" % ON),
    0x874ABD: ("je 0x874adc", "if (!%s && cc_e(F)) goto L_874adc;" % ON),
    0x874ACA: ("je 0x874adc", "if (!%s && cc_e(F)) goto L_874adc;" % ON),
    0x874ACE: ("jl 0x874adc", "if (!%s && cc_l(F)) goto L_874adc;" % ON),
    0x874C03: ("jge 0x874c0d", "if (!%s && !cc_l(F)) goto L_874c0d;" % ON),
    0x87A670: ("jl 0x87ccf2", "if (!%s && cc_l(F)) goto L_87ccf2;" % ON),
    0x87DE27: ("jge 0x885719", "if (!%s && !cc_l(F)) goto L_885719;" % ON),
}
