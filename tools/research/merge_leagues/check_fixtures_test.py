#!/usr/bin/env python3
"""python3 check_fixtures_test.py: the comparison of an added league with the donor's calendar, on made-up leagues."""
import datetime, unittest
from check_fixtures import compare

TODAY = datetime.date(2003, 9, 10)

def league(clubs=18, games=34, first=datetime.date(2003, 9, 13), gap=7, season=2003, start=0):
    """{club: [(day, season, opponent)]}: one group, clubs numbered from start, who meet in turn"""
    return {start + c: [(first + datetime.timedelta(gap * g), season, start + (c + 1 + g % (clubs - 1)) % clubs) for g in range(games)] for c in range(clubs)}

class Compare(unittest.TestCase):
    def faults(self, new, donor=None):
        return compare({1070: donor or league()}, {5070: new}, TODAY)[0]

    def test_the_same(self): self.assertEqual(self.faults(league()), [])
    def test_no_matches(self): self.assertEqual(compare({1070: league()}, {}, TODAY)[0], ["league 1: no matches"])
    def test_a_cup_of_the_leagues_clubs_is_not_the_league(self):                          # Australia, July 2015: its cup is drawn, the donor's is not yet
        cup = {c: [(TODAY + datetime.timedelta(7), 2003, c ^ 1)] for c in range(32)}
        self.assertEqual(compare({10: league(10, 18)}, {1020: cup, 1010: league(10, 18)}, TODAY)[0], [])
        self.assertEqual(compare({20: cup, 10: league(10, 18)}, {1010: league(10, 18)}, TODAY)[0], [], "nor the other way round")
    def test_a_cup_with_the_same_clubs_as_the_league(self):                               # Wales, 21 September 2013: the donor's cup has its league's 12 clubs
        cup = {c: [(TODAY + datetime.timedelta(7), 2003, c ^ 1)] for c in range(18)}
        self.assertEqual(compare({10: cup, 1000: league()}, {5000: league()}, TODAY)[0], [])
    def test_nothing_at_all(self): self.assertEqual(compare({}, {}, TODAY)[0], ["no matches"])

    def test_other_form(self):
        f = " ".join(self.faults(league(20, 38)))
        self.assertIn("20 clubs, the donor 18", f)
        self.assertIn("4 matches more", self.faults(league(18, 38))[0])

    def test_other_clubs(self):
        self.assertIn("other clubs", self.faults(league(start=5))[0])
        self.assertEqual(self.faults(league(start=1)), [])        # 1 of 18

    def test_a_lowest_tier_picks_from_more_clubs_than_places(self):                       # France's fifth, July 2005: a larger career's own clubs come first
        pool = {c: 357 if c % 2 else 13 for c in range(23)}                             # half of them second teams
        self.assertEqual(compare({1070: league()}, {5070: league(start=5)}, TODAY, division=pool)[0], [])
        self.assertIn("other clubs", compare({1070: league()}, {5070: league(start=5)}, TODAY, division={**pool, 20: 151, 21: 151})[0][0])

    def test_matches_with_no_day(self):
        self.assertEqual(self.faults({**league(), 3: league()[3][:31]}), [])
        self.assertIn("4 matches fewer", self.faults({**league(), 3: league()[3][:30]})[0])

    def test_the_donor_lost_some(self):                                                    # Spain's third tier, September 2003
        self.assertEqual(self.faults({**league(), 3: league()[3][:33]}, {**league(), 3: league()[3][:32]}), [])

    def test_a_tier_in_groups_may_lose_more(self):                                         # France's fourth, October 2003
        lost = lambda n, clubs: compare({1070: league(clubs)}, {5070: {**league(clubs), 3: league()[3][:n]}}, TODAY)[0]
        self.assertEqual(lost(28, 72), [])
        self.assertIn("7 matches fewer", lost(27, 72)[0]); self.assertIn("6 matches fewer", lost(28, 18)[0])

    def test_groups_of_other_sizes(self):         # Turkey's third tier in 2004/05, Denmark's in 2008/09: the groups are drawn again
        donor, new = ({**league(a, 2 * a - 2), **league(b, 2 * b - 2, start=a)} for a, b in ((10, 7), (9, 8)))
        self.assertEqual(compare({1192: donor}, {5192: new}, TODAY)[0], [])
        new[16] = new[16][:11]                                                              # 11 of the 14 in its group
        self.assertEqual(compare({1192: donor}, {5192: new}, TODAY)[0], ["league 1: 3 matches fewer than the donor's"])

    def test_rules_off(self):
        # Without changing rules the clubs come from a donor of the career's first year; France's first division is 18 there
        # and 20 from 2002 on, as in the donor of this season.
        first, now = {1070: league(18)}, {3070: league(20, 38)}
        self.assertEqual(compare(first, {5070: league(20, 38)}, TODAY, now)[0], [])
        self.assertIn("20 clubs", compare(first, {5070: league(20, 38)}, TODAY)[0][0])
        self.assertIn("22 clubs", compare(first, {5070: league(22, 42)}, TODAY, now)[0][0])

    def test_wrecks(self):
        self.assertIn("in seven days", " ".join(self.faults(league(gap=1))))
        self.assertIn("twice on a day", " ".join(self.faults({**league(), 3: league()[3][:33] + league()[3][:1]})))
        self.assertIn("an old season", " ".join(self.faults(league(season=2001))))
        self.assertIn("before today", " ".join(self.faults(league(first=datetime.date(2003, 8, 2)))))

if __name__ == "__main__": unittest.main()
