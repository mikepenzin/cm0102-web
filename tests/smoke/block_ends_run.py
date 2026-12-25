#!/usr/bin/env python3
"""No write past the end of a block in a new game, and a Super Cup tie that such a write damaged (F179).

python3 tests/smoke/block_ends_run.py <cm0102_recomp> <game folder> [<nations> <start season> <language> <days>]...

France's leagues have two small placeholders. The rules of Ligue 1 ran on them and cleared a byte behind each; where the tie of
the UEFA Super Cup lay there, the career stopped in its first August at "Cup..cpp 1187". What lies there changes with
every choice at the start, so the career is played with RECOMP_BLOCK_ENDS=1 (src/recomp_rt/heap.c), which tells such a write in any.
1. Each career given (none: France 2025 French 60) is made and played: no block written past its end, no box. Nations: names with
   commas, or all.
2. A French career (2025 or an earlier season) is saved in July and its Super Cup tie damaged as the fault did. The damaged save and the whole one are
   played for 50 days: the same matches and results, no box, and the whole one is not touched."""
import os, re, shutil, sys, tempfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
sys.path[:0] = [os.path.join(ROOT, "tools", "save"), os.path.join(ROOT, "tests", "seasons"), os.path.join(ROOT, "tests", "fixtures"), os.path.dirname(os.path.abspath(__file__))]
import finalists_language_run as languages, fixtures, lng_fit_run, savfile, soak_run

prog, game = map(os.path.abspath, sys.argv[1:3])
RIGHT = "its tie had the same club twice, put right"
TIE, DRAWN, BEHIND = 0x35, 0x34, 13             # a tie of a cup (+0 the home club's place in its list) and what its file holds after it
work = tempfile.mkdtemp(prefix="block-ends-")
bad = 0


def say(ok, text):
    global bad
    bad += not ok
    print("ok  " if ok else "FAIL", text, flush=True)


def boxes(log):
    return [x[:160] for x in log.splitlines() if x.startswith("recomp: message box from")]


def career(name, nations, start, language, days, extra):
    """A new game with changing rules on: its save after the days, and its log."""
    user, home, shots = soak_run.folders(os.path.join(work, name))
    soak_run.settings(user, "on", None)
    number, y, _ = languages.LANGUAGES[language]
    assert lng_fit_run.language_cfg(prog, game, user, number), "no game.cfg"
    steps = soak_run.rrc.league_steps(nations.split(","), [])
    steps = ["1000 click 400 300"] + [f"1000 click 150 {y}" if s.startswith(languages.HOLIDAY) else s for s in steps[steps.index("wait setup"):]]
    env = soak_run.leg_env(prog, game, user, home, shots, steps, int(start) + 2, os.path.join(work, name, "report.tsv"),
                           {"RECOMP_START_SEASON": start, "RECOMP_SAVE_AFTER_DAYS": days, **extra})
    log = os.path.join(work, name, "stderr.txt")
    soak_run.play([prog, "--game", game, "-seed", "1"], env, log, 7200)
    return os.path.join(user, "samesave.sav"), open(log, errors="replace").read()


def play_on(name, save, cfg, days):
    """The save loaded in the language of its career and played for the days: the save made then, and the log."""
    user, home, shots = soak_run.folders(os.path.join(work, name))
    soak_run.settings(user, "on", None)
    shutil.copy(cfg, user)
    shutil.copy(save, os.path.join(user, "soak.sav"))
    steps = fixtures.LOAD_STEPS                     # with a game.cfg there are no settings to answer
    steps = ["1000 click 400 300"] + [x for x in steps[steps.index("wait setup"):] if x != "wait first-news"]
    env = soak_run.leg_env(prog, game, user, home, shots, steps + ["600000 quit"], 2027, os.path.join(work, name, "report.tsv"),
                           {"RECOMP_SAVE_AFTER_DAYS": days})
    log = os.path.join(work, name, "stderr.txt")
    soak_run.play([prog, "--game", game, "-seed", "1"], env, log, 1500)
    return os.path.join(user, "samesave.sav"), open(log, errors="replace").read()


runs = sys.argv[3:] or ["France", "2025", "French", "60"]
for i in range(0, len(runs), 4):
    nations, start, language, days = runs[i:i + 4]
    save, log = career(f"new{i}", nations, start, language, days, {"RECOMP_BLOCK_ENDS": "1"})
    told = re.findall(r"recomp: block ends: (.*)", log)
    whole = bool(told) and re.fullmatch(r"\d+ blocks looked at, 0 written past the end", told[-1]) and not boxes(log) and os.path.exists(save)
    say(whole, f"{nations} {start} {language}, {days} days: " + "; ".join(told[-4:] + boxes(log) or ["no save"]))

for start in ("2025", "2024", "2023", "2022"):       # the first whose draw gave the second club of the list the home match
    save, log = career("july" + start, "France", start, "French", "12", {})
    damaged, cup = os.path.join(work, "damaged.sav"), savfile.Sav(save)
    part = next(m.name for m in cup.members if m.name.startswith("UEFA Super Cup_"))
    data = bytearray(cup.read_member(part))
    at = len(data) - TIE - BEHIND
    if data[at:at + 4] == b"\1\0\0\0" and data[at + DRAWN] == 3: break
    print(f"     {start}: the tie is", list(data[at:at + 4]), data[at + DRAWN], flush=True)
else:
    data = None
say(bool(data), f"a career of {start} with the tie as '1 v 0', its match made")
if data:
    data[at] = 0
    cup.write_member(part, bytes(data))
    cup.save(damaged)
    after = []
    for name, path in (("whole", save), ("damaged", damaged)):
        out, log = play_on(name, path, os.path.join(os.path.dirname(save), "game.cfg"), "50")
        say(os.path.exists(out) and not boxes(log), f"the {name} save of July, 50 days on: " + "; ".join(boxes(log) or ["no box"]))
        say((RIGHT in log) == (name == "damaged"), f"the {name} save: " + ("a tie put right" if RIGHT in log else "nothing put right"))
        if os.path.exists(out):
            played = savfile.Sav(out)
            # every match played and to come; other parts hold addresses, which change with the clock in a translated game
            after.append({m.name: bytes(played.read_member(m.name)) for m in played.members if m.name.startswith(("fixtures_2", "UEFA Super Cup_"))})
    other = [n for n in after[0] if after[0][n] != after[-1].get(n)] if len(after) == 2 else ["a save is missing"]
    say(not other and len(after[0]) == 3, "both are the same game 50 days on" + "".join(f"; not {n}" for n in other[:5]))
print("FAILED" if bad else "all ok")
shutil.rmtree(work)
sys.exit(bool(bad))
