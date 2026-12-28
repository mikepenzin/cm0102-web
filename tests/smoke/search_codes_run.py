#!/usr/bin/env python3
"""The search codes of Find in any case and with spaces around them (src/recomp_rt/win/search_codes.c,
docs/research/2026-12-28-search-codes.md), by hand, about three minutes, from start.sav (tests/fixtures/fixtures.py):

    python3 tests/smoke/search_codes_run.py <cm0102_recomp> <game folder> <start.sav> [--later <save>] [--before <program>] [--keep <folder>]

Each game types its texts into Find, Player (or Non-Player) and reads the log of each search (RECOMP_SEARCH_LOG). A code
in other letters lists the same people in the same order as the code itself. A text that is a code and also part of a name lists
the names. The option no_club_best (school_search.c): No Club lists the good players only;
start.sav has none, so that part needs --later, a career past the end of the contracts (fixtures.py play with the steps of a
holiday and --days 362, then loaded, back from the holiday and saved with Save Game: a save made on holiday goes on with it). --before: a build without the change; the pictures of the lists of NAMES and of the codes as the original writes them
are the same.
"""
import concurrent.futures
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))
import fixtures  # noqa: E402
import smoke_run  # noqa: E402

CODES = ["No Club", "Recurring", "School", "Retired", "Retiring", "Sedgeford", "awol", "skive", "big club", "contract",
         "dislikes", "homesick"]
NAMES = ["Owen", "sch", "Skive", "club", "Schools", "No Clubs", " Owen", "Van "]
LINE = re.compile(r'recomp: search "([^"]*)" (.+): (\d+) found, list (\w+), (\d+) good')
MENU = {"player": 352, "non-player": 332}


def games(later=True):
    """{name: (which search, its texts)}: a code, then the same in other letters."""
    odd = [lambda c: c.lower() if c != c.lower() else c.upper(), lambda c: f"  {c.swapcase()} "]
    out = {f"codes-{i}": ("player", [t for c in CODES[i::3] for t in (c, *(f(c) for f in odd))]) for i in range(3)}
    out["non-player"] = ("non-player", ["Retired", "retired", "No Club", " no club"])
    out["names"] = ("player", NAMES)
    if later:
        for name in ("later", "best"):
            out[f"{name}-player"] = ("player", ["No Club", "no club", "School", "Owen"])
            out[f"{name}-non-player"] = ("non-player", ["No Club"])
    return out


def typed(t, text):
    """The steps that type a text: the script's "type" takes no space."""
    out = []
    for part in re.findall(r" |[^ ]+", text):
        out.append(f"{t} press space" if part == " " else f"{t} type {part}")
        t += 200 if part == " " else 100 * len(part) + 100
    return out


def play(o, name, program):
    which, texts = games()[name.replace("before-", "")]
    if name.startswith("before-codes"):
        texts = [t for t in texts if t in CODES]
    work = os.path.join(o["work"], name)
    user = os.path.join(work, "user")
    os.makedirs(user)
    fixtures.write_settings(user, "classic", [("changing_rules", "off"), ("sound", "off")] +
                            ([("no_club_best", "on")] if name.startswith("best") else []))
    shutil.copyfile(o["later"] if name.startswith(("best", "later")) else o["save"], os.path.join(user, "old.sav"))
    steps, t = list(fixtures.LOAD_STEPS), 0
    for i, text in enumerate(texts):
        steps += [f"{t + 1000} click 45 300", f"{t + 2200} click 140 {MENU[which]}", *typed(t + 3700, text),
                  f"{t + 5400} press return", f"{t + 6500} dump {{d}}/{i}.bmp"]
        t += 5600
    steps.append(f"{t + 2500} quit")
    r, took = fixtures.run(program, o["game"], "classic", user, smoke_run.scaled_steps("classic", work, steps),
                           {"RECOMP_SEARCH_LOG": "1"}, 400)
    with open(os.path.join(work, "stderr.txt"), "w") as f:
        f.write(r.stderr)
    print(f"     {name}: {took:.0f} s", flush=True)
    shots = [open(p, "rb").read() if os.path.exists(p) else b"" for p in (os.path.join(work, f"{i}.bmp") for i in range(len(texts)))]
    # The search screen also searches for no text when it opens.
    return r.returncode, [m.groups() for m in LINE.finditer(r.stderr) if m.group(1)], dict(zip(texts, shots))


def main(argv):
    if len(argv) < 4:
        print(__doc__)
        return 2
    arg = lambda n: argv[argv.index(n) + 1] if n in argv else None  # noqa: E731
    before, ok = arg("--before"), True
    with tempfile.TemporaryDirectory(prefix="cm0102-codes-") as tmp:
        o = dict(game=os.path.abspath(argv[2]), save=os.path.abspath(argv[3]), later=arg("--later"), work=os.path.abspath(arg("--keep") or tmp))
        todo = games(o["later"])
        jobs = {n: argv[1] for n in todo}
        if before:
            jobs.update({f"before-{n}": before for n in todo if not n.startswith(("best", "later"))})
        with concurrent.futures.ThreadPoolExecutor(4) as pool:
            got = dict(zip(jobs, pool.map(lambda n: play(o, n, os.path.abspath(jobs[n])), jobs)))
    rows = []
    said = {(g, f[0]): f[2:] for g, x in got.items() for f in x[1]}         # (found, list, good)
    for name, (which, texts) in todo.items():
        code, found, shots = got[name]
        rows.append((f"{name}: every text was searched", code == 0 and [f[0] for f in found] == texts, [f[0] for f in found]))
        if [f[0] for f in found] != texts:
            continue
        if name.startswith(("best", "later")):
            continue
        exact = None
        for text, how, n, people, _ in found:
            if name == "names":
                rows.append((f'"{text}": the names as today', how == "as typed", f"{n} found"))
            elif text in CODES:
                exact = (text, n, people)
                rows.append((f'{which} "{text}": the code', how == "as typed", f"{n} found"))
            elif how == "as typed" and int(n):
                rows.append((f'{which} "{text}": part of a name, so the names as today', (n, people) != exact[1:], f"{n} found"))
            else:
                rows.append((f'{which} "{text}": the people of {exact[0]}', (n, people) == exact[1:] and how == exact[0],
                             f"{n} found"))
            if before and (name == "names" or text in CODES):
                rows.append((f'{which} "{text}": the same screen as before the change', len(shots[text]) > 100000 and
                             shots[text] == got[f"before-{name}"][2][text], ""))
    if o["later"]:
        off, on = said.get(("later-player", "No Club")), said.get(("best-player", "No Club"))
        staff = said.get(("later-non-player", "No Club"))
        same = lambda t: said.get(("best-player", t)) == said.get(("later-player", t)) is not None  # noqa: E731
        rows += [("no_club_best: No Club lists the good players of the original's list and nobody else",
                  off and on and 0 < int(on[0]) < int(off[0]) and on[0] == on[2] == off[2], f"off {off}, on {on}"),
                 ("no_club_best: the same typed as no club", on and said.get(("best-player", "no club")) == on, ""),
                 ("no_club_best: its list is another screen",
                  got["best-player"][2].get("No Club") != got["later-player"][2].get("No Club"), ""),
                 ("no_club_best: School and a name find the same people as without it", same("School") and same("Owen"), ""),
                 ("no_club_best: the non-players without a club are the original's",
                  staff and said.get(("best-non-player", "No Club")) == staff, staff)]
    for what, good, detail in rows:
        print(f"{'ok  ' if good else 'FAIL'} {what}{f': {detail}' if detail else ''}")
        ok &= bool(good)
    print("search codes: all ok" if ok else "search codes: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
