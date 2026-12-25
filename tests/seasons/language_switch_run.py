#!/usr/bin/env python3
"""A career goes on when the player changes the language of the game between two loads (C532, F170).

Usage:
    python3 tests/seasons/language_switch_run.py <cm0102_recomp> <game folder> [--start 2005] [--rules on|off] [--db <set>]
        [--chains German-English-English,English-German-English] [--jobs 2] [--keep <folder>]
        [--save <file.sav> --begun German] [--nations England,Russia] [--first-days 500]

The first language of a chain begins the career (England's leagues or those of --nations, seed 1) and saves it after three
days, or --first-days; each language after it is that of
the game for the next load, which plays three days and saves. The save that a load leaves goes to the next one. A competition
that got another name keeps its first one in the save, in the language of that day, and a load in English looks for the
English one: the box "index..cpp 5809" came at the second load in English, and no language opened the save again.

With --save the chains begin with a save that exists (--begun: the language of its competitions' first names is of no
matter, the name is for the output only), and every language of a chain is a load: a save that an older engine left broken.

The pass rule of each step: code 0, no message box, no stop of the browser's address limits, saved; the save holds the same
clubs, nations and competitions as the one before. A chain that begins and ends in English has at its end the names of the
same career that stayed in English (F171): the change wrote the names of the data, "English Premier Division" for "FA Premier
League" and "Yugoslavia" for "Serbia and Montenegro", until the next season change. Two careers that England's leagues do not
show: --nations England,France (the CFA is made after the names are given and keeps its own), and --nations England,Russia
--start 2021 --first-days 500 (November 2022: the league has no update day until the new year, and its names of 2022).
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
    days = more.get("days") or DAYS
    user, home, shots = soak_run.folders(work)
    soak_run.settings(user, "on", None)                              # the window that the clicks of language_cfg fit
    if not lng_fit_run.language_cfg(program, game, user, languages.LANGUAGES[language][0]):
        return ["no game.cfg"]
    soak_run.settings(user, rules, db)
    if more.get("save"):
        shutil.copy(more["save"], os.path.join(user, "soak.sav"))
    env = soak_run.leg_env(program, game, user, home, shots, steps, start + 2, os.path.join(work, "report.tsv"),
                           dict({"RECOMP_SAVE_AFTER_DAYS": str(days), "RECOMP_GUARD": "1"},
                                **({} if more.get("save") else {"RECOMP_START_SEASON": str(start)})))
    result = soak_run.play([program, "--game", game, "-seed", "1"], env, os.path.join(work, "stderr.txt"), 900 + 4 * days)
    log, fails = languages.stops(work)
    if not fails and (result[0] != 0 or f"after {days} game days (result 1)" not in log):
        fails = [f"code {result[0]}, not saved"]
    return fails


def counts(save):
    parts = smoke_run.save_files(save)
    return {part: len(parts[part][0]) // size for part, size in SIZES.items()}


def names_of(save):
    """The long and short names of the competitions, the nations and their sides."""
    parts = smoke_run.save_files(save)
    text = lambda b: b.split(b"\0")[0].decode("cp1252")  # noqa: E731
    return {(part, i // size): (text(parts[part][0][i + 4:i + 55]), text(parts[part][0][i + 0x38:i + 0x52]))
            for part, size in SIZES.items() if part != "club.dat" for i in range(0, len(parts[part][0]) - size + 1, size)}


def last_save(keep, names):
    return os.path.join(keep, "-".join(names), f"{len(names) - 1}-{names[-1]}", "user", "samesave.sav")


def other_names(keep, names):
    """What the chain has for a name, against the career that stayed in English."""
    have, want = names_of(last_save(keep, names)), names_of(last_save(keep, ["English"] * len(names)))
    lost = [f"{have.get(k)} for {want[k]}" for k in want if have.get(k) != want[k]]
    return [f"{len(lost)} names differ from those of the career in English: " + "; ".join(lost[:3])] if lost else []


def chain(program, game, keep, start, rules, db, names, save, nations=("England",), days=DAYS):
    load = fixtures.LOAD_STEPS                                        # with a game.cfg there are no settings to answer
    load = ["1000 click 400 300"] + [x for x in load[load.index("wait setup"):] if x != "wait first-news"] + ["600000 quit"]
    out, held = [], counts(save) if save else None
    for i, language in enumerate(names):
        work = os.path.join(keep, "-".join(names), f"{i}-{language}")
        steps = load if save else languages.league_steps(languages.LANGUAGES[language][1], nations)
        fails = play(program, game, work, language, start, rules, db, steps, {"save": save, "days": 0 if save else days})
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
    nations, days = arg(argv, "--nations", "England").split(","), int(arg(argv, "--first-days", str(DAYS)))
    keep = os.path.abspath(arg(argv, "--keep", None) or tempfile.mkdtemp(prefix="cm0102-language-switch-"))
    chains = [c.split("-") for c in arg(argv, "--chains", "English" if save else CHAINS).split(",")]
    named = [] if save else [c for c in chains if c[0] == c[-1] == "English" and set(c) != {"English"}]
    chains = [c for c in (["English"] * n for n in sorted({len(c) for c in named})) if c not in chains] + chains
    bad = 0
    with concurrent.futures.ThreadPoolExecutor(int(arg(argv, "--jobs", "2"))) as jobs:
        for names, steps in zip(chains, jobs.map(
                lambda c: chain(program, game, keep, start, rules, db, c, save and os.path.abspath(save), nations,
                                days), chains)):
            fails = steps[-1][1]
            if not fails and names in named and os.path.exists(last_save(keep, ["English"] * len(names))):
                fails = other_names(keep, names)
            bad += bool(fails)
            print(f"{'FAIL' if fails else 'ok  '}  {start}, rules {rules}{', ' + db if db else ''}"
                  f"{', ' + ' '.join(nations) if nations != ['England'] else ''}: "
                  f"{f'{begun}, then ' if save else ''}{', '.join(names)}" +
                  (f": step {len(steps)}, {steps[-1][0]}" if fails else ""), flush=True)
            for f in fails:
                print("      " + f[:400])
    print("FAIL" if bad else "PASS")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
