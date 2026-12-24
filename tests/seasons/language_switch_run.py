#!/usr/bin/env python3
"""A career goes on when the player changes the language of the game between two loads (C532, F170).

Usage:
    python3 tests/seasons/language_switch_run.py <cm0102_recomp> <game folder> [--start 2005] [--rules on|off] [--db <set>]
        [--chains German-English-English,English-German-English] [--jobs 2] [--keep <folder>]
        [--save <file.sav> --begun German]

The first language of a chain begins the career (England's leagues, seed 1) and saves it; each language after it is that of
the game for the next load, which plays three days and saves. The save that a load leaves goes to the next one. A competition
that got another name keeps its first one in the save, in the language of that day, and a load in English looks for the
English one: the box "index..cpp 5809" came at the second load in English, and no language opened the save again.

With --save the chains begin with a save that exists (--begun: the language of its competitions' first names is of no
matter, the name is for the output only), and every language of a chain is a load: a save that an older engine left broken.

The pass rule of each step: code 0, no message box, no stop of the browser's address limits, saved; the save holds the same
clubs, nations and competitions as the one before.
"""
import concurrent.futures
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "smoke"), os.path.join(HERE, "..", "fixtures"), os.path.join(HERE, "future")]
import fixtures  # noqa: E402
import finalists_language_run as languages  # noqa: E402
import lng_fit_run  # noqa: E402
import smoke_run  # noqa: E402
import soak_run  # noqa: E402

DAYS = 3
CHAINS = "German-English-English,Italian-English-German-English,English-German-English-English,German-Italian-English-English"
SIZES = {"nation.dat": 0x122, "club.dat": 0x245, "nat_club.dat": 0x245, "club_comp.dat": 0x6b, "nation_comp.dat": 0x6b}


def play(program, game, work, language, start, rules, db, steps, more):
    """One run in a language. What stops it."""
    user, home, shots = soak_run.folders(work)
    soak_run.settings(user, "on", None)                              # the window that the clicks of language_cfg fit
    if not lng_fit_run.language_cfg(program, game, user, languages.LANGUAGES[language][0]):
        return ["no game.cfg"]
    soak_run.settings(user, rules, db)
    if more.get("save"):
        shutil.copy(more["save"], os.path.join(user, "soak.sav"))
    env = soak_run.leg_env(program, game, user, home, shots, steps, start + 2, os.path.join(work, "report.tsv"),
                           dict({"RECOMP_SAVE_AFTER_DAYS": str(DAYS), "RECOMP_GUARD": "1"},
                                **({} if more.get("save") else {"RECOMP_START_SEASON": str(start)})))
    result = soak_run.play([program, "--game", game, "-seed", "1"], env, os.path.join(work, "stderr.txt"), 900)
    log, fails = languages.stops(work)
    if not fails and (result[0] != 0 or f"after {DAYS} game days (result 1)" not in log):
        fails = [f"code {result[0]}, not saved"]
    return fails


def counts(save):
    parts = smoke_run.save_files(save)
    return {part: len(parts[part][0]) // size for part, size in SIZES.items()}


def chain(program, game, keep, start, rules, db, names, save):
    load = fixtures.LOAD_STEPS                                        # with a game.cfg there are no settings to answer
    load = ["1000 click 400 300"] + [x for x in load[load.index("wait setup"):] if x != "wait first-news"] + ["600000 quit"]
    out, held = [], counts(save) if save else None
    for i, language in enumerate(names):
        work = os.path.join(keep, "-".join(names), f"{i}-{language}")
        steps = load if save else languages.league_steps(languages.LANGUAGES[language][1])
        fails = play(program, game, work, language, start, rules, db, steps, {"save": save})
        if not fails:
            save = os.path.join(work, "user", "samesave.sav")
            now = counts(save)
            if held and now != held:
                fails = [f"the save holds {now}, not {held}"]
            held = now
        out.append((language, fails))
        if fails:
            break
    return out


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    arg = languages.arg
    program, game = os.path.abspath(argv[1]), os.path.abspath(argv[2])
    start, rules, db = int(arg(argv, "--start", "2005")), arg(argv, "--rules", "on"), arg(argv, "--db", None)
    save, begun = arg(argv, "--save", None), arg(argv, "--begun", "an older career")
    keep = os.path.abspath(arg(argv, "--keep", None) or tempfile.mkdtemp(prefix="cm0102-language-switch-"))
    chains = [c.split("-") for c in arg(argv, "--chains", "English" if save else CHAINS).split(",")]
    bad = 0
    with concurrent.futures.ThreadPoolExecutor(int(arg(argv, "--jobs", "2"))) as jobs:
        for names, steps in zip(chains, jobs.map(
                lambda c: chain(program, game, keep, start, rules, db, c, save and os.path.abspath(save)), chains)):
            fails = steps[-1][1]
            bad += bool(fails)
            print(f"{'FAIL' if fails else 'ok  '}  {start}, rules {rules}{', ' + db if db else ''}: "
                  f"{f'{begun}, then ' if save else ''}{', '.join(names)}" +
                  (f": step {len(steps)}, {steps[-1][0]}" if fails else ""), flush=True)
            for f in fails:
                print("      " + f[:400])
    print("FAIL" if bad else "PASS")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
