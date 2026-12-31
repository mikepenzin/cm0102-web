#!/usr/bin/env python3
"""Goalscoring and assists records of 128 or more (fault F213, group record_counts of
src/recomp_rt/win/original_faults.c), of a club and of a competition.

Usage:
    python3 tests/smoke/record_counts_run.py <cm0102_recomp> <game folder> <out folder> [--save <august.sav>]
        [--ref-build <program>] [--cases a,b,...]

It makes its own test game (England, Test Smoke at Arsenal, on holiday from 14.7.01 to 23.8.01; about a minute), or takes
one that an earlier run left as <out>/august.sav (--save). record_counts_save.mjs (node) then gives the holder of each
club's and each competition's records of this season 130 or 254 goals and assists, of his own and as the record of this
season and of all time. The cases play the same state, on holiday for 16 days of matches, at the same time:

- fixed: the program as it is. Every record stays with its holder, and is his own total (the league's goals for the
  league's record; England only: a club of a league that the game does not play in full gets his goals from the
  simulation, which leaves the records alone, in the original too). Some of 130 grew, and nothing passes 254, also not after a goal of a player who has 254.
- keep: with RECOMP_ORIGINAL_FAULTS=keep:record_counts, the original. A team mate with few goals takes records of 130 in
  clubs and competitions, and a total of 254 starts again.
- recover: the save at the end of keep, played on for 16 days with the fix: a club whose holder scored again has his
  total as the record of this season and of all time, where a team mate had them.
- ref: the same check as keep on another build (--ref-build), one from before the fix.
- screen: Arsenal, History, Records, in the state as made: <out>/screen/records.bmp shows Top Goalscorer and Top League
  Goalscorer with 130.
- screen-keep: the same with the original's reading, "-" in their place. The two pictures must differ in those two rows
  and be the same above them.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))
import fixtures  # noqa: E402
import smoke_run  # noqa: E402

KEEP = {"RECOMP_ORIGINAL_FAULTS": "keep:record_counts"}
FIRST_DAYS, DAYS = "40", "16"
PLAY_ON = ["900000 quit"]                # the test game was saved on holiday, and goes on so when it is loaded


# Return from holiday, Yes: Arsenal's page. History: Records comes first.
SCREEN = ["wait day:24.8.01 300000", "500 click 45 165", "2600 click 705 572", "6500 click 720 527",
          "8500 dump {d}/records.bmp", "9000 quit"]
ROWS = (110, 465, 755, 500)             # Top Goalscorer and Top League Goalscorer
ABOVE = (110, 190, 755, 463)


def tool(*args):
    r = subprocess.run(["node", os.path.join(HERE, "record_counts_save.mjs"), *args], capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"FAIL: record_counts_save.mjs {args[0]}: {r.stderr[-800:]}")
    return json.loads(r.stdout)


def play(program, game, save, out, steps, env):
    """One run: its exit code and time; its pictures, log and save go to out."""
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    with tempfile.TemporaryDirectory(prefix="cm0102-records-") as work:
        user = os.path.join(work, "user")
        os.makedirs(user)
        fixtures.write_settings(user, "classic", [("changing_rules", "off")])
        if save:
            shutil.copyfile(save, os.path.join(user, "start.sav"))
            steps = fixtures.LOAD_STEPS[:-1] + steps
        r, took = fixtures.run(program, game, "classic", user, smoke_run.scaled_steps("classic", out, steps),
                               dict(env, RECOMP_SCREEN_LOG="1"), 1000)
        with open(os.path.join(out, "stderr.txt"), "w") as f:
            f.write(r.stderr)
        made = os.path.join(user, smoke_run.SAVE_NAME)
        if os.path.exists(made):
            shutil.copyfile(made, os.path.join(out, smoke_run.SAVE_NAME))
    return r.returncode, took


def cut(picture, box):
    _, _, size, rows = picture
    x0, y0, x1, y1 = box
    return [bytes(row[x0 * size:x1 * size]) for row in rows[y0:y1]]


def counts(after):
    """What became of the records: {(kind, high): [rows, lost to another player, grown, started again]}."""
    out = {}
    for kind in ("clubs", "comps"):
        for x in after[kind].values():
            c = out.setdefault((kind, x["high"]), [0, 0, 0, 0])
            c[0] += 1
            c[1] += any(who != x["staff"] for _, who in x["records"])
            c[2] += any(n > x["high"] and who == x["staff"] for n, who in x["records"])
            c[3] += x["has"] is not None and min(x["has"]) < x["high"]
    return out


def check_fixed(after):
    wrong = []
    for kind in ("clubs", "comps"):
        for key, x in after[kind].items():
            if any(who != x["staff"] for _, who in x["records"]):
                wrong.append(f"{x['name']} {x.get('what', '')}: another player holds a record: {x['records']}")
            elif x.get("played", True) and x["stays"] and x["has"] and [n for n, _ in x["records"]] != x["has"] * 2:
                wrong.append(f"{x['name']} {x.get('what', '')}: the records {x['records']} are not his {x['has']}")
            elif any(not x["high"] <= n <= 254 for n, _ in x["records"]):
                wrong.append(f"{x['name']}: {x['records']}")
    c = counts(after)
    if not c["clubs", 130][2] or not c["comps", 130][2]:
        wrong.append("no record of 130 grew: the case proves nothing")
    return "; ".join(wrong[:5]) or None


def taken(x):
    """The records of goals (this season's, all time) that another player holds although the holder has more."""
    return [k for k in (0, 3) if x["has"] and x["stays"] and x["records"][k][1] != x["staff"]
            and x["records"][k][0] < x["has"][0]]


def check_recovered(before, after):
    """Every record of goals that was wrong is right again where the holder scored since; none of them is left out."""
    wrong, right = [], [0, 0]
    for key, x in before["clubs"].items():
        now = after["clubs"][key]
        if not x["played"] or not now["stays"] or not now["has"] or now["has"][0] <= x["has"][0]:
            continue
        for k in taken(x):
            if now["records"][k] == [now["has"][0], x["staff"]]:
                right[k // 3] += 1
            else:
                wrong.append(f"{x['name']}: {now['records'][k]}, the holder has {now['has'][0]}")
    print(f"  recover: right again after the holder's next goal: this season's {right[0]}, all time {right[1]}")
    if not all(right):
        wrong.append("no wrong record was put right: the case proves nothing")
    return "; ".join(wrong[:5]) or None


def check_original(after):
    c = counts(after)
    wrong = [f"no {kind[:-1]} record of 130 went to another player" for kind in ("clubs", "comps") if not c[kind, 130][1]]
    if not c["clubs", 254][3]:
        wrong.append("no total of 254 started again")
    return "; ".join(wrong) or None


def main():
    args, opts = [], {}
    argv = iter(sys.argv[1:])
    for a in argv:
        if a in ("--save", "--ref-build", "--cases"):
            opts[a] = next(argv)
        else:
            args.append(a)
    if len(args) != 3:
        sys.exit(__doc__)
    program, game, out = (os.path.abspath(a) for a in args)
    os.makedirs(out, exist_ok=True)
    made = os.path.join(out, "august.sav")
    if "--save" in opts:
        if os.path.abspath(opts["--save"]) != made:
            shutil.copyfile(opts["--save"], made)
    else:
        steps = [s for s in smoke_run.STEPS if "dump" not in s and "quit" not in s] + ["900000 quit"]
        code, took = play(program, game, None, os.path.join(out, "make"), steps, {"RECOMP_SAVE_AFTER_DAYS": FIRST_DAYS})
        save = os.path.join(out, "make", smoke_run.SAVE_NAME)
        if code or not os.path.exists(save):
            sys.exit(f"FAIL: the test game was not made (code {code}); {out}/make/stderr.txt")
        shutil.copyfile(save, made)
        print(f"the test game: {took:.0f} s")
    state, rows = os.path.join(out, "high.sav"), os.path.join(out, "high.json")
    with open(rows, "w") as f:
        json.dump(tool("write", made, state), f)

    save_days = {"RECOMP_SAVE_AFTER_DAYS": DAYS}
    cases = {
        "fixed": (program, PLAY_ON, save_days, check_fixed),
        "keep": (program, PLAY_ON, dict(save_days, **KEEP), check_original),
        "screen": (program, SCREEN, {}, None),
        "screen-keep": (program, SCREEN, KEEP, None),
    }
    if "--ref-build" in opts:
        cases["ref"] = (os.path.abspath(opts["--ref-build"]), PLAY_ON, save_days, check_original)
    names = opts["--cases"].split(",") if "--cases" in opts else list(cases) + ["recover"]

    def one(name):
        build, steps, env, check = cases[name]
        folder = os.path.join(out, name)
        code, took = play(build, game, state, folder, steps, env)
        if check:
            save = os.path.join(folder, smoke_run.SAVE_NAME)
            if code or not os.path.exists(save):
                why = f"no saved game at the end (code {code})"
            else:
                after = tool("read", save, rows)
                why = check(after)
                for (kind, high), c in sorted(counts(after).items()):
                    print(f"  {name}: {kind} with {high}: {c[0]}, lost to another player {c[1]}, grown {c[2]}, "
                          f"started again {c[3]}")
        else:
            why = None if not code and os.path.exists(os.path.join(folder, "records.bmp")) else f"no picture (code {code})"
        print(f"{'FAIL' if why else 'ok'}: {name} ({took:.0f} s){': ' + why if why else ''}", flush=True)
        return why

    with ThreadPoolExecutor(3) as pool:
        failed = sum(1 for why in pool.map(one, [n for n in names if n != "recover"]) if why)
    if "recover" in names:
        wrong_save = os.path.join(out, "keep", smoke_run.SAVE_NAME)      # of this run, or of an earlier one
        folder = os.path.join(out, "recover")
        code, took = play(program, game, wrong_save, folder, PLAY_ON, save_days)
        save = os.path.join(folder, smoke_run.SAVE_NAME)
        why = (f"no saved game at the end (code {code})" if code or not os.path.exists(save)
               else check_recovered(tool("read", wrong_save, rows), tool("read", save, rows)))
        print(f"{'FAIL' if why else 'ok'}: recover ({took:.0f} s){': ' + why if why else ''}")
        failed += bool(why)
    if not failed and {"screen", "screen-keep"} <= set(names):
        a, b = (smoke_run.read_bmp(os.path.join(out, n, "records.bmp")) for n in ("screen", "screen-keep"))
        why = None
        if cut(a, ABOVE) != cut(b, ABOVE):
            why = "the pages differ above the goalscorers"
        elif cut(a, ROWS) == cut(b, ROWS):
            why = "the goalscorers are the same with the original's reading"
        print(f"{'FAIL' if why else 'ok'}: the two pictures{': ' + why if why else ''}")
        failed += bool(why)
    print("FAIL" if failed else "PASS")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
