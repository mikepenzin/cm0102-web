"""python3 months_test.py: the parts of months.py that need no game."""
import datetime
import os
import tempfile
import unittest

from months import Run, faults, next_day

D = datetime.date


class LoadsAgain(unittest.TestCase):
    def test_a_save_that_the_game_cannot_load_again_is_a_fault(self):               # England 2002 with Germany and Holland: every check of its bytes passed
        for answer in (0, 1):
            with tempfile.TemporaryDirectory() as t:
                run = Run("p", "g", t, os.path.join(t, "r.tsv")); calls = []
                def do(*cmd, **more):
                    calls.append([str(x) for x in cmd])
                    if cmd[0] == "run.py" and len(calls) > 5 and answer: return 1, "no save (code 70)"
                    if cmd[0] == "run.py": os.makedirs(run.at("load"), exist_ok=True); open(run.at("load/samesave.sav"), "wb").write(b"new")
                    return 0, "nation 84 today 2002-09-06; faults none" if cmd[0] == "check_fixtures.py" else ""
                run.do = do; open(run.at("donor-2002-84.sav"), "w").close()
                found = run.add("a.sav", datetime.date(2002, 9, 6), ["Holland"], {"Holland": 84})
                self.assertEqual(found, {"Holland": "ok", "lot": "loaded again: no save (code 70)"} if answer else {"Holland": "ok"})
                self.assertEqual(sum(c[0] == "run.py" for c in calls), 2)


class Months(unittest.TestCase):
    def test_the_next_measured_day(self):
        self.assertEqual(next_day(D(2001, 7, 14)), D(2001, 7, 22))                 # the first month of a career counts too
        self.assertEqual(next_day(D(2001, 7, 20)), D(2001, 8, 22))
        self.assertEqual(next_day(D(2001, 12, 23)), D(2002, 1, 22))

    def test_a_sample_of_days(self):                                              # --days 1,8,15,31: 31 is the last day of any month
        days, day, seen = (1, 8, 15, 31), D(2003, 12, 30), []
        for _ in range(9): day = next_day(day, days); seen.append((day.month, day.day))
        self.assertEqual(seen, [(12, 31), (1, 1), (1, 8), (1, 15), (1, 31), (2, 1), (2, 8), (2, 15), (2, 29)])
        self.assertEqual(next_day(D(2005, 7, 14), days), D(2005, 7, 15))
        self.assertEqual(next_day(D(2005, 7, 26), (1, 8, 15)), D(2005, 8, 1))

    def test_one_line_a_nation(self):
        text = "nation 95 league 2: 20 clubs\nnation 95 today 2005-12-21; faults league 2: 4 matches in seven days, the donor 2\nnation 74 today 2005-12-21; faults none\n"
        self.assertEqual(faults(text, [], {95: "Italy", 74: "Germany", 76: "Greece"}),
                         {"Italy": "league 2: 4 matches in seven days, the donor 2", "Germany": "ok", "Greece": "no answer of check_fixtures"})

    def test_a_fault_of_no_single_nation_is_the_lots(self):
        self.assertEqual(faults("nation 74 today 2005-12-21; faults none\n", ["check_people.py: x"], {74: "Germany"}), {"Germany": "ok", "lot": "check_people.py: x"})

    def test_a_nation_named_by_the_divisions_check_is_at_fault_itself(self):
        other = "check_divisions.py: nation 19: division 4: 16 and 17 clubs, [b'x'] | nation 74: division 9: 1 and 2 clubs, [b'y']"
        got = faults("nation 19 today 2025-08-22; faults none\nnation 74 today 2025-08-22; faults none\n", [other], {19: "Belgium", 74: "Germany"})
        self.assertEqual({k: v[:16] for k, v in got.items()}, {"Belgium": "check_divisions.", "Germany": "check_divisions.", "lot": "check_divisions."})

    def test_a_nation_named_by_the_round_trip(self):
        got = faults("nation 19 today 2015-09-19; faults none\nnation 74 today 2015-09-19; faults none\n", ["check_round.py: club.dat: 16 bytes | nation 19: clubs changed"], {19: "Belgium", 74: "Germany"})
        self.assertEqual((got["Germany"], got["Belgium"][:14]), ("ok", "check_round.py"))

    def test_a_club_with_too_few_players_is_its_nations(self):                    # Sedan in 2025: 7 players, no league, in the UEFA Cup of the career
        got = faults("nation 70 today 2025-07-22; faults none\nnation 11 today 2025-07-22; faults none\n",
                     ["check_people.py: new-HOLIDAY.sav 1 faults ['nation 70: club 1783 is in a European cup with 7 registered players']"], {70: "France", 11: "Australia"})
        self.assertEqual((got["Australia"], got["France"][:15]), ("ok", "check_people.py"))

    def test_only_the_last_month_is_kept(self):
        with tempfile.TemporaryDirectory() as t:
            run = Run("p", "g", t, os.path.join(t, "r.tsv")); a, b = run.at("E-07-HOLIDAY.sav"), run.at("E-08-HOLIDAY.sav")
            open(a, "w").close(); run.drop(b, a); self.assertTrue(os.path.exists(a))       # the next one does not stand yet
            open(b, "w").write("x"); run.drop(b, a); self.assertFalse(os.path.exists(a))

    def test_what_is_written_is_not_measured_again(self):
        with tempfile.TemporaryDirectory() as t:
            run = Run("p", "g", t, os.path.join(t, "r.tsv")); self.assertEqual(run.done(), set())
            run.say("England", D(2005, 12, 21), {"Italy": "a\nb\tc"})
            self.assertEqual(run.done(), {("England", "2005-12-21", "Italy")})
            self.assertEqual(open(run.results).read(), "England\t2005-12-21\tItaly\ta b c\n")


if __name__ == "__main__": unittest.main()
