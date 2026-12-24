"""check_winners.py <donor.sav> <new.sav> <nation id>...: has the new save every past winner of these nations' competitions that the
second game has, when the winner is in the career? The Spanish and the Turkish super cup ask for the last winner at the load (0x858b48) and stop the game without one."""
import sys

import savio

donor, new, nations = savio.Save(sys.argv[1]), savio.Save(sys.argv[2]), {int(x) for x in sys.argv[3:]}
lost = savio.lost_winners(donor, new, nations, savio.club_numbers(donor, new))
print(sys.argv[2].split("/")[-1], "past winners; faults", (len(lost), lost[:6]) if lost else "none")
sys.exit(bool(lost))
