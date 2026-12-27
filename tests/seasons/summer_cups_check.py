#!/usr/bin/env python3
"""No nation plays two finals of the summer at the same time (F195, F198).

Usage:
    python3 tests/seasons/summer_cups_check.py <save> [<save> ...] [--from 2003]

Reads the fixtures of saved games: the World Cup, the Copa America, the CONCACAF Gold Cup and the OFC Nations Cup of every year
that a save holds. FAIL when a match of a nation in one of them lies between two matches of it in another that are at most GAP
days apart (the OFC Nations Cup of 2004 and its repeats play the group in June and the final in October). The
Confederations Cup is left out: with changing rules off it meets the Copa America in careers begun in 2012, 2013, 2014 and 2016 (F200). Every run of
world_cup_days_run.py with --old leaves a save in <keep>/<start>-<rules>/again/samesave.sav.
"""
import argparse
import collections
import datetime
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "future"))
import history_check  # noqa: E402

GAP = 20
CUPS = ("FIFA World Cup", "Copa América", "Gold Cup", "OFC Nations Cup", "OFC Men's Nations Cup")


def clashes(path, first):
    """(text of the finals played, [(year, nation, cup, day, other cup)]) of a save."""
    game = history_check.Game(path)
    fixtures = history_check.fixtures(game)
    days, played = collections.defaultdict(lambda: collections.defaultdict(set)), collections.Counter()
    for cid, comp in game.comps.items():
        if not comp["name"].endswith(CUPS):
            continue
        for day, home, away in fixtures.get(cid, []):
            year = datetime.date.fromordinal(day).year
            if year < first:
                continue
            played[year, comp["name"]] += 1
            for club in (home, away):
                days[year, club][comp["name"]].add(day)
    bad = []
    for (year, club), cups in days.items():
        for a in cups:
            for b in cups:
                other = sorted(cups[b])
                for day in sorted(cups[a]) if a != b else []:
                    if any(x <= day <= y and y - x <= GAP for x, y in zip(other, other[1:])):
                        bad.append((year, game.club(club)[0], a, datetime.date.fromordinal(day).isoformat(), b))
    return ", ".join(f"{name} {year} ({n})" for (year, name), n in sorted(played.items())), sorted(bad)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("saves", nargs="+")
    parser.add_argument("--from", dest="first", type=int, default=2003)
    args = parser.parse_args()
    failed = 0
    for path in args.saves:
        text, bad = clashes(path, args.first)
        if not text:
            bad = [("", "no finals in the save", "", "", "")]
        failed += bool(bad)
        print(f"{'FAIL' if bad else 'ok  '}  {path}: {text}")
        for year, nation, cup, day, other in bad:
            print(f"      {year} {nation}: {cup} on {day}, between two matches of the {other}" if year else f"      {nation}")
    print("summer cups:", f"{failed} of {len(args.saves)} saves failed" if failed else "all ok")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
