#!/usr/bin/env python3
"""Tests of proven.py. python3 tools/research/merge_leagues/proven_test.py"""
import os, subprocess, sys, unittest
from proven import months, text
HERE = os.path.dirname(os.path.abspath(__file__))
line = lambda parts: "\t".join(parts) + "\n"                                   # as the file gives them

class Months(unittest.TestCase):
    def test_a_month_that_was_right(self):
        self.assertEqual(months([line(("England", "2005-07-22", "Italy", "ok")), line(("England", "2006-01-22", "Italy", "ok"))]),
                         {"Italy": {2005: "......+.....", 2006: "+..........."}})
    def test_every_run_of_a_month_must_be_right(self):
        self.assertEqual(months([line(("England", "2001-09-20", "France", "ok")), line(("England", "2001-09-22", "France", "league 4: twice on a day"))]), {})
    def test_a_refusal_opens_nothing(self): self.assertEqual(months([line(("England", "2001-11-22", "France", "refused: by the date"))]), {})
    def test_a_refusal_is_no_run(self):                                           # a career of 2002 whose manager had lost his club by April; another had not
        self.assertEqual(months([line(("England", "2003-04-22", "Italy", "refused: Error: leagues can be added only while the manager of the career has a club")),
                                 line(("England", "2003-04-22", "Italy", "ok"))]), {"Italy": {2003: "...+........"}})
    def test_a_fault_of_the_lot_closes_the_month_for_all(self):
        self.assertEqual(months([line(("England", "2010-01-22", "Italy", "ok")), line(("England", "2010-01-22", "lot", "check_places.py: 1")), line(("England", "2010-02-22", "Italy", "ok"))]),
                         {"Italy": {2010: ".+.........."}})
    def test_the_file(self):
        self.assertIn("  Italy: { 2010: '.+..........' },\n  'Northern Ireland': { 2001: '+...........' },\n};", text({"Northern Ireland": {2001: "+..........."}, "Italy": {2010: ".+.........."}}))
    def test_the_pages_file_is_what_the_results_give(self):
        r = subprocess.run([sys.executable, os.path.join(HERE, "proven.py"), "--check"], capture_output=True, text=True); self.assertEqual(r.returncode, 0, r.stdout)

if __name__ == "__main__": unittest.main()
