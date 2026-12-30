#!/usr/bin/env python3
"""The option quick_result_button (docs/specs/2026-12-18-quick-result-option.md): the match screen before kick off has
the Quick Result button with it on (the default), and none with it off.

    python3 tests/smoke/quick_result_option_run.py <cm0102_recomp> <game folder> [--out folder]

A check to run by hand, not a ctest: each run loads start.sav (tests/fixtures/fixtures.py), reads its two news items,
takes Continue Game to 16.7.01 (where prematch.sav was saved), follows the steps of the match check
(smoke_run.MATCH_STEPS) to 20.7.01 and Continue Game to the match screen of 24.7.01, until Kick Off shows (state 2,
before kick off). There it waits 3 s for a left bar button whose text starts with Quick (waits.c label:, keys.c) and
takes a screenshot, match-on.bmp and match-off.bmp in --out. Two runs in parallel, a few minutes each.

--match [--ref-build <main build>]: the same way to the match, then the match played with Kick Off at Very Fast to full
time and the game saved on 25.7.01 (RECOMP_SAVE_AFTER_DAYS 11), once with the option on, once off, and once with the
other build: the three saves must be equal in every byte (the same-save rule, Q152, for the match screen, which the
holiday runs of smoke_run.py never open; prematch.sav of smoke_run.py --match is not made by a script).

Pass rule: on reaches label:Quick, off misses it, and both reach Kick Off (the screen is there, only the button differs).
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures"))
import smoke_run  # noqa: E402
import fixtures  # noqa: E402


def steps(shot, match=False):
    # The match check's steps to 20.7.01 (the Henry bid answered). The friendly at Basel of prematch.sav was arranged by
    # hand, so in start.sav the first match is the one of 24.7.01: Continue Game through the news of 23.7.01 (about a
    # dozen items) until the screen 0x7260f0, where Space finds no Continue Game and the waits run out. start.sav has no
    # team picked, so there the game asks for one: Ok, the Assistant's Pick best team, Continue Game, Auto and Submit on
    # Squad Numbers, and Ok on the message after it. The positions after "|" are read off widescreen screenshots; the run is
    # widescreen only.
    to_day = smoke_run.MATCH_STEPS[:smoke_run.MATCH_STEPS.index("wait day:20.7.01") + 1]
    return smoke_run.without_intro_click(smoke_run.load_steps(fixtures)) + [
        "wait continue",
        "500 press space",                      # the news of 14.7.01: the next item
        "wait continue",
        "2500 press space",                     # and the next
        "wait continue",
        "2500 press space",                     # Continue Game: 16.7.01, the day of prematch.sav
        "wait day:16.7.01",
    ] + to_day + ["wait continue 3000", "700 press space"] * 30 + [
        "wait screen:0x7260f0",                 # start.sav has no team picked: the game says so
        "1000 click 705 573",                   # Ok: back to the squad screen
        "wait screen:0x454900",
        "1500 click 592 135",                   # Assistant
        "3000 click 540 159 | 928 205",  # Pick best team (foreign_run.py)
        "wait continue",
        "1500 press space",
        "wait screen:0x475520",                 # Squad Numbers: a player of the pick has none
        "1000 click 592 155 | 946 206",  # Auto
        "1500 click 705 573 | 1126 762",  # Submit
        "wait screen:0x591b70",                 # the game's message on the numbers
        "1000 click 705 573",                   # Ok
        "wait screen:0x7260f0",
        "1000 click 705 573",                   # Proceed to the match? Yes
        "wait match",
        "wait label:Kick Off",                  # state 2: before kick off
    ] + (MATCH_TO_END if match else [
        "wait label:Quick 3000",
        f"1500 shot {shot}",
        "2000 quit",
    ])


# --match: the match played with Kick Off to full time, as the match check plays it (smoke_run.MATCH_STEPS), and the
# game saved the day after (25.7.01, 11 days after the load). The steps are the same with the button there or not.
MATCH_DAYS = 11
MATCH_TO_END = [
    "1000 click 45 254",                    # Commentary Speed
    "wait popup",
    "1000 click 120 268 | 192 365",  # Very Fast
    "wait label:Kick Off",
    "1000 click 45 120",                    # Kick Off Match
    "wait label:Re-start 600000",           # half time
    "1000 click 45 120",                    # Re-start Match
    "wait label:Continue 600000",           # full time
    "1000 click 45 120",                    # Continue Game
    "wait continue",
    "500 press space",
    "600000 quit",
]


def run(program, game, mode, value, out, match=False, name=None, option="quick_result_button", script=None):
    with tempfile.TemporaryDirectory(prefix="cm0102-quick-result-") as work:
        user, home = os.path.join(work, "user"), os.path.join(work, "home")
        os.makedirs(user)
        os.makedirs(home)
        shutil.copyfile(os.path.join(fixtures.DEFAULT_DIR, "start.sav"), os.path.join(user, "start.sav"))
        fixtures.write_settings(user, mode, [(option, value)])
        name = name or value
        shot = os.path.join(out, f"match-{name}.bmp")
        env = dict(os.environ, HOME=home, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1",
                   RECOMP_USER_DIR=user, RECOMP_FIXED_CLOCK="1", RECOMP_SCRIPT_SOFT_WAIT="1", RECOMP_SCREEN_LOG="1",
                   **({"RECOMP_SAVE_AFTER_DAYS": str(MATCH_DAYS)} if match else {}),
                   RECOMP_SCRIPT="; ".join(smoke_run.scaled_steps(mode, out, script or steps(shot, match))))
        r = subprocess.run([program, "--game", game, "-seed", "1"], env=env, capture_output=True, text=True,
                           errors="replace", timeout=1800)
        saved = os.path.join(user, smoke_run.SAVE_NAME)
        r.saved = None
        if match and os.path.exists(saved):
            r.saved = os.path.join(out, f"{name}.sav")
            shutil.copyfile(saved, r.saved)
    with open(os.path.join(out, f"stderr-{name}.txt"), "w") as f:
        f.write(r.stderr)
    return r


def differing_parts(x, y):
    """The parts of two saves that differ, as smoke_run's same-save check compares them (merged parts by their files)."""
    a, b = smoke_run.save_parts(x), smoke_run.save_parts(y)
    merged = any(k.lower().endswith(".parts") for k in list(a) + list(b))
    if merged:
        a, b = smoke_run.save_files(x), smoke_run.save_files(y)
    differ = sorted(k for k in set(a) | set(b) if a.get(k) != b.get(k))
    if open(x, "rb").read(8) != open(y, "rb").read(8):
        differ.append("the file header")
    return differ


def match_check(a, out):
    """The match played with Kick Off is the same game with the button there (on) or not (off), and, with --ref-build,
    the same as that build's with the option at its default."""
    runs = [("on", a.program, "on"), ("off", a.program, "off")] + ([("ref-build", a.ref_build, "on")] if a.ref_build else [])
    with ThreadPoolExecutor(len(runs)) as ex:
        done = list(ex.map(lambda r: run(os.path.abspath(r[1]), os.path.abspath(a.game), a.mode, r[2], out, True, r[0]), runs))
    res = dict(zip([r[0] for r in runs], done))
    ok = True
    for name, r in res.items():
        played = "script reached label:Continue" in r.stderr and r.saved is not None
        print(f"{'ok  ' if played else 'FAIL'} {name}: the match played to full time and the game saved")
        ok &= played
    for name in [n for n in res if n != "on"]:
        if not (res["on"].saved and res[name].saved):
            ok = False
            continue
        differ = differing_parts(res["on"].saved, res[name].saved)
        print(f"{'ok  ' if not differ else 'FAIL'} {name}: the save is the same as on"
              + (f" (differs in {', '.join(differ)})" if differ else ""))
        ok &= not differ
    print(f"saves and logs in {out}")
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--mode", default="widescreen", choices=["widescreen"])
    ap.add_argument("--out", default=None)
    ap.add_argument("--match", action="store_true", help="play the match with Kick Off and compare the saves")
    ap.add_argument("--ref-build", default=None, help="with --match: another build (main) with the option at its default")
    a = ap.parse_args()
    out = os.path.abspath(a.out or tempfile.mkdtemp(prefix="cm0102-quick-result-out-"))
    os.makedirs(out, exist_ok=True)
    if a.match:
        return match_check(a, out)
    with ThreadPoolExecutor(2) as ex:
        on, off = ex.map(lambda v: run(os.path.abspath(a.program), os.path.abspath(a.game), a.mode, v, out), ["on", "off"])
    checks = [
        ("on: the match screen before kick off", "script reached label:Kick" in on.stderr),
        ("on: the match screen has Quick Result", "script reached label:Quick" in on.stderr),
        ("off: the match screen before kick off", "script reached label:Kick" in off.stderr),
        ("off: no Quick Result", "script missed label:Quick" in off.stderr and "script reached label:Quick" not in off.stderr),
        ("both runs end", on.returncode == 0 and off.returncode == 0),
    ]
    for name, ok in checks:
        print(f"{'ok  ' if ok else 'FAIL'} {name}")
    print(f"screenshots and logs in {out}")
    return 0 if all(ok for _, ok in checks) else 1


if __name__ == "__main__":
    sys.exit(main())
