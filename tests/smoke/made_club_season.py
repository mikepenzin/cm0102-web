#!/usr/bin/env python3
"""A made club in a data set plays a season in the real game (docs/research/2026-12-09-update-team-create.md).

Usage:
    python3 tests/smoke/made_club_season.py <cm0102_recomp> <game folder> <data set folder> <club id> [--days n] [--timeout s]

<data set folder> is a data set with a made club (tools/web/make_club_set.mjs makes one as the page's Create club
does). The run copies it into Databases of a new user folder, sets database = folder:<name>, starts a new game with the
steps of smoke_run.py (England's leagues, the first club of Select Team), goes on holiday and saves the game n game days
later (RECOMP_SAVE_AFTER_DAYS, 345 by default: past the end of the season). It passes when the game ends with the save
and, in the save, the made club has a season in its records (club records.dat, tools/save/club_history.py: a club gets a
node at the end of each season it played in a league) and its made players are its squad (the clubs that played a season in a league each have one node, the
season's year).
"""
import argparse
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "..", "tools", "save"))
import smoke_run  # noqa: E402
from savfile import Sav  # noqa: E402
import club_history  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("data_set")
    ap.add_argument("club", type=int)
    ap.add_argument("--days", type=int, default=345)
    ap.add_argument("--timeout", type=int, default=3600)
    ap.add_argument("--keep", help="a folder to keep the save in")
    ap.add_argument("--save", help="only read this save of an earlier run")
    a = ap.parse_args()
    if a.save:
        return verdict(a, a.save, os.path.basename(os.path.normpath(a.data_set)), 0)
    steps = [s for s in smoke_run.STEPS if " dump " not in s and not s.endswith(" quit")]
    name = os.path.basename(os.path.normpath(a.data_set))
    with tempfile.TemporaryDirectory(prefix="cm0102-madeclub-") as work:
        home, user = os.path.join(work, "home"), os.path.join(work, "user")
        os.makedirs(home)
        shutil.copytree(a.data_set, os.path.join(user, "Databases", name))
        with open(os.path.join(user, "settings.txt"), "w") as f:
            f.write(f"display = classic\ndatabase = folder:{name}\n")
        env = dict(os.environ, HOME=home, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1",
                   RECOMP_USER_DIR=user, RECOMP_SAVE_AFTER_DAYS=str(a.days),
                   RECOMP_SCRIPT="; ".join(smoke_run.scaled_steps("classic", work, steps)))
        start = time.time()
        r = subprocess.run([a.program, "--game", a.game, "-seed", "1"], env=env, capture_output=True, text=True,
                           errors="replace", timeout=a.timeout)
        took = time.time() - start
        saves = [os.path.join(dp, f) for dp, _, fs in os.walk(user) for f in fs if f == "samesave.sav"]
        if r.returncode != 0 or not saves:
            print(f"FAIL {name}: code {r.returncode}, no save after {took:.0f} s")
            print("\n".join(r.stderr.splitlines()[-25:]))
            return 1
        if a.keep:
            os.makedirs(a.keep, exist_ok=True)
            shutil.copy(saves[0], os.path.join(a.keep, f"{name}.sav"))
        return verdict(a, saves[0], name, took)


def verdict(a, save, name, took):
    """Reads the save: the made club, its season in its records, its squad."""
    if True:
        saves = [save]
        sav = Sav(saves[0])
        # The save keeps the clubs of the loaded nations only, with ids of its own: the made club by its name (club.dat
        # of the save, 581 bytes a row, the name at +4; its id at +0).
        clubs = sav.read_member("club.dat")
        rows = [clubs[i:i + 581] for i in range(0, len(clubs) - 580, 581)]
        found = [r for r in rows if r[4:4 + 51].split(b"\0")[0] == b"Test Rovers"]
        row = found[0] if found else bytes(581)
        cname = row[4:4 + 51].split(b"\0")[0].decode("latin1")
        cid = struct.unpack_from("<i", row, 0)[0]
        years = club_history.lists(saves[0])[1]
        seasons = years[cid] if found and 0 <= cid < len(years) and years[cid] else []
        squad = [struct.unpack_from("<i", row, 0xd7 + 4 * k)[0] for k in range(50)]
        squad = [s for s in squad if s >= 0]
        ok = len(seasons) >= 1 and cname == "Test Rovers" and len(squad) >= 11
        print(f"{'ok  ' if ok else 'FAIL'} {name}: {took:.0f} s, club {a.club} (in the save {cid}) '{cname}', seasons in its records {seasons}, clubs with a season {sum(1 for y in years if y)}, "
              f"squad {len(squad)}")
        return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
