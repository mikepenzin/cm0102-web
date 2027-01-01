#!/usr/bin/env python3
"""Saved teams (option saved_teams, src/recomp_rt/win/saved_teams.c; docs/specs/2026-12-31-saved-teams.md): the player's own
teams in the Assistant drop-down of his squad, in the save's part bosman_teams.dat.

Usage:
    python3 tests/smoke/saved_teams_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--cases a,b]
        [--keep <folder>] [--jobs 3] [--ref-build <main's cm0102_recomp>]

start.sav (tests/fixtures, classic mode; Test Smoke at Arsenal, 14.7.01). Other teams than the first are written into the save's
part by teams_part.py, chosen with the mouse, saved again as another team and read back from the save of the next day.
    base     Pick best team, Save this team: what the other cases start from
    roles    every field of a team comes back: captain, playmakers, set pieces, shootout, tactic; a team with no takers
             leaves none of the team before; Undo brings all of it back
    left     a player sold, and one whose number went to another person: each is out with his reason, each place has
             another player, nobody plays twice
    limit    one counted player over the limit of the next match: who stands in, and the manager's own choice with Change
    bench    nine on the bench: no more come than the next match allows
    others   the teams of another manager, of the reserves and of another club are not offered and stay in the save
    locked   the feature locked or off: the drop-down is the one of before (--ref-build: the same picture as main's), and
             the teams stay in the save
    tactics  the rule Restricted tactics, all three values: on, no tactic comes; positions_only, a saved tactic with every
             slot moved With Ball and Without Ball comes whole, and the match leaves those places out, as for any tactic
    languages  no team saved: the drop-down opened in each of the ten languages leaves the save of the option off
    squads   the club, its reserves, and the national side, B side and under-21s of one manager: a list for each, and a
             team comes back in each
    damaged  a damaged part: the game says so and loads, and the next save has none. A newer part goes back as it was
    reasons  saves made on holiday, 48 and 140 days on, the whole squad in teams: injured, away with his country, on loan,
             not registered (about 4 minutes)
    match    the day of the first match: the team chosen where the game asks for one plays the match; while it is played
             nothing is offered; afterwards the saved team is the same (about 5 minutes)
"""
import argparse
import copy
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "fixtures")]
import fixtures  # noqa: E402
import smoke_run  # noqa: E402
import teams_part as parts  # noqa: E402

CLUB = 362                                  # Arsenal
RESTRICTED = 53                             # its id in rules_list.h
SQUAD = ["3500 click 45 165", "5000 click 150 156", "wait screen:0x454900"]
HOLIDAY = ["1000 click 45 165", "3000 click 150 427", "6000 click 705 572"]
BACK = ["wait continue", "100 click 45 165", "wait screen:0x591b70", "1000 click 705 573"]   # Return from holiday? Yes
BOX_OK = ["wait box 60000", "1000 dump {d}/box.bmp", "2000 move 399 330", "3500 click 399 330", "wait continue 30000"]
USE_TEAM = ["1500 click 570 522", "3500 move 400 560"]
MENU = ["1500 click 592 135"]
SHUT = ["500 press escape", "1500 move 400 560"]
PICKS, ROW = 3, 20.8                        # the three picks stand over the saved teams; an item's height


def item(n):
    return MENU + [f"3000 click 540 {int(159 + ROW * n)}", "5000 move 400 560"]


def team(n):
    return item(PICKS + n)


def save_as(teams, name):
    """Save this team, with this many teams in the drop-down before it."""
    return item(PICKS + teams) + [f"5500 type {name}", "8000 click 570 448", "9500 move 400 560"]


def after(*groups):
    """The steps of each group begin where those of the one before ended."""
    out, at = [], 0
    for group in groups:
        last = 0
        for step in group:
            when, rest = step.split(" ", 1)
            if when == "wait":
                out.append(step)
                at = last = 0
            else:
                last = int(when)
                out.append(f"{at + last} {rest}")
        at += last
    return out


class Run:
    def __init__(self, a, name, save, groups, days=1, options=(), env=None, program=None, mode="classic",
                 ready=("wait news",), steps=None, limit=300, holiday=HOLIDAY, language=None):
        self.out = os.path.join(a.keep, name)
        os.makedirs(self.out, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="cm-teams-") as work:
            user = os.path.join(work, "user")
            os.makedirs(user)
            shutil.copy(save, os.path.join(user, "start.sav"))
            fixtures.write_settings(user, mode, list(options))
            load = fixtures.LOAD_STEPS[:-1]
            if language:                                                     # a game.cfg: no settings screen at the start
                shutil.copy(language, os.path.join(user, "game.cfg"))
                load = ["1000 click 400 300", "wait setup"] + load[5:]
            if steps is None:
                steps = load + list(ready) + after(SQUAD, *groups, *([holiday] if days else []))
                steps.append("600000 quit" if days else f"{int(steps[-1].split()[0]) + 2500} quit")
            steps = smoke_run.scaled_steps(mode, self.out, [s.replace("{d}", self.out) for s in steps])
            more = dict({"RECOMP_SCREEN_LOG": "1"}, **({"RECOMP_SAVE_AFTER_DAYS": str(days)} if days else {}), **(env or {}))
            try:
                r, _ = fixtures.run(program or a.program, a.game, mode, user, steps, more, limit)
                self.code, self.log = r.returncode, r.stderr
            except subprocess.TimeoutExpired as e:
                self.code, self.log = None, (e.stderr or b"").decode("latin-1") + f"\nno end after {limit} s\n"
            self.save = os.path.join(self.out, "after.sav")
            with open(os.path.join(self.out, "stderr.txt"), "w") as f:
                f.write(self.log)
            made = os.path.join(user, smoke_run.SAVE_NAME)
            self.teams = None
            if os.path.exists(self.save):
                os.remove(self.save)
            if os.path.exists(made):
                shutil.move(made, self.save)
                self.teams = parts.read(self.save, None)
        # "misses 342: Injured, in 7267": who is out, why, and who comes in
        self.misses = {}
        for line in self.log.splitlines():
            if "saved team misses" in line:
                who, rest = line.split("misses ")[1].split(": ")
                why, new = rest.split(", in ")
                self.misses[int(who)] = (why, int(new))

    def named(self, name):
        return next((t for t in self.teams or [] if t["name"] == name), None)

    def dump(self, name):
        with open(os.path.join(self.out, name), "rb") as f:
            return f.read()


def written(a, name, teams, source=None, raw=None, rule=None):
    """start.sav (or another) with these teams, or these bytes, as its part."""
    path = os.path.join(a.keep, name + ".sav")
    parts.write(source or a.start, path, raw if raw is not None else parts.pack(teams))
    if rule is not None:
        sav = parts.savfile.Sav(path)
        values = bytearray(128)                                            # RULE_IDS
        values[RESTRICTED] = rule
        sav.add_member("bosman_rules.dat", struct.pack("<2I", 1, 136) + bytes(values))
        sav.save(path + ".new")
        os.replace(path + ".new", path)
    return path


def differs(one, two, skip=("name",)):
    return sorted(k for k in one if k not in skip and one[k] != two[k]) if one and two else ["no team"]


def full(base):
    """The base team with a player of its own in every role."""
    p, t = base["player"], copy.deepcopy(base)
    t.update(name="Full", captain=[p[4]], playmaker=[p[7], p[8]], piece=[p[i] for i in (9, 8, 2, 3, 10, 9, 5, 6, 1, 4)],
             shootout=p[10::-1])
    return t


def bare(base):
    """The same players, two of them in each other's places, a bench of three, no takers and no tactic."""
    p, t = base["player"], copy.deepcopy(base)
    t.update(name="Bare", player=p[:9] + [p[10], p[9]] + p[11:14] + [-1] * 6, captain=[p[9]], playmaker=[-1, -1],
             piece=[-1] * 10, shootout=[-1] * 11, flags=0, tactic=b"")
    return t


def case_roles(a, base):
    f, b = full(base), bare(base)
    r = Run(a, "roles", written(a, "roles", [f, b]),
            [team(0), save_as(2, "F2"), team(1), save_as(3, "B2"), item(PICKS + 4 + 2), save_as(4, "Undone")])
    f2, b2, undone = r.named("F2"), r.named("B2"), r.named("Undone")
    return [("everything of a team comes back", not differs(f, f2), differs(f, f2)),
            ("a team without takers leaves none of the team before", not differs(b, b2, ("name", "player", "flags", "tactic")) and
             b2["player"][:14] == b["player"][:14], differs(b, b2, ("name", "flags", "tactic"))),
            ("its tactic is the one in use", b2 and b2["tactic"] == f["tactic"], ""),
            ("Undo brings everything back", not differs(f, undone), differs(f, undone)),
            ("nobody is missing: no box asks", not r.misses, r.misses)]


def sound(asked, got, misses):
    """What is true of any choice: who can play stands in his place, who cannot is out, and nobody is there twice."""
    now = [v for v in got["player"] if v >= 0]
    return len(now) == len(set(now)) and not set(now) & set(misses) and all(
        g == w for w, g in zip(asked["player"][:11], got["player"][:11]) if w >= 0 and w not in misses)


def case_left(a, base):
    other = next(p for c in range(CLUB + 1, CLUB + 60) for p in parts.squad(a.start, c))      # a player of another club
    t, p = full(base), base["player"]
    for field, _ in parts.FIELDS[:-1]:                                       # as teams_forget_player leaves it: gone in the team, empty in a role
        t[field] = [other if v == p[5] else (-2 if field == "player" else -1) if v == p[6] else v for v in t[field]]
    t.update(name="Left", captain=[other])
    r = Run(a, "left", written(a, "left", [t]), [team(0) + ["6000 dump {d}/box.bmp"], USE_TEAM, save_as(1, "Now")])
    now = r.named("Now")
    if not now:
        return [("the team is chosen and saved", False, r.log[-300:])]
    eleven = now["player"][:11]
    return [("the one of another club is out, with the reason", r.misses.get(other, ("",))[0] == "Has left the club", r.misses),
            ("so is the one whose number went to another person", r.misses.get(-2, ("",))[0] == "Has left the club", r.misses),
            ("the others are in their places", sound(t, now, r.misses), now["player"]),
            ("every place has a player of the club", len(set(eleven)) == 11 and set(eleven) <= set(parts.squad(a.start, CLUB)), eleven),
            ("the captain is one of them", now["captain"][0] in eleven, now["captain"])]


def case_limit(a, base):
    """One counted player more than the next match allows, and Change on the one who is out: the manager's own man plays."""
    p, t = base["player"], full(base)
    env = {"RECOMP_PICK_COUNTED": f",{p[3]},{p[5]},{p[9]},", "RECOMP_PICK_LIMIT": "2"}
    change = ["1500 click 710 169", "3500 dump {d}/change.bmp", "4000 click 285 171", "6000 dump {d}/chosen.bmp", "6500 move 400 560"]
    path = written(a, "limit", [t])
    auto = Run(a, "limit-auto", path, [team(0) + ["6000 dump {d}/box.bmp"], USE_TEAM, save_as(1, "Now")], env=env)
    mine = Run(a, "limit", path, [team(0), change, USE_TEAM, save_as(1, "Now")], env=env)
    one, two = auto.named("Now"), mine.named("Now")
    if not one or not two:
        return [("the team is chosen and saved", False, mine.log[-300:])]
    return [("the last counted one is out, with the reason", list(auto.misses) == [p[9]] and "limit" in auto.misses[p[9]][0].lower(), auto.misses),
            ("the stand-in of the box plays", one["player"][9] == auto.misses[p[9]][1], one["player"]),
            ("another one chosen stands in the box", mine.misses[p[9]][1] not in (p[9], auto.misses[p[9]][1]), mine.misses),
            ("... and plays", two["player"][9] == mine.misses[p[9]][1], two["player"]),
            ("the other ten are in their places", two["player"][:9] + two["player"][10:11] == p[:9] + p[10:11], two["player"]),
            ("the limit holds", p[9] not in one["player"] + two["player"], "")]


def case_bench(a, base):
    squad = [p for p in parts.squad(a.start, CLUB) if p not in base["player"][:11]]
    t = copy.deepcopy(base)
    allowed = sum(p >= 0 for p in base["player"][11:])                       # Pick best team fills what the next match allows
    t.update(name="Nine", player=base["player"][:11] + squad[:9], flags=0, tactic=b"")
    few = dict(copy.deepcopy(t), name="One", player=base["player"][:11] + squad[:1] + [-1] * 8)
    r = Run(a, "bench", written(a, "bench", [t, few]),
            [team(0), USE_TEAM, save_as(2, "Now"), team(1), USE_TEAM, save_as(3, "Few")])
    size = lambda n: sum(p >= 0 for p in r.named(n)["player"][11:]) if r.named(n) else None  # noqa: E731
    return [(f"nine saved: {allowed} come, as many as Pick best team puts there", size("Now") == allowed, size("Now")),
            ("one saved: the rest of the bench is filled", size("Few") == allowed, size("Few"))]


def case_others(a, base):
    mine = [dict(copy.deepcopy(base), name=n, **k) for n, k in (
        ("Mine", {}), ("Second", {"human": 1}), ("Reserve", {"reserves": 1}), ("Elsewhere", {"club": CLUB + 1}),
        ("Country", {"national": 1, "club": 3}))]
    path = written(a, "others", mine)
    r = Run(a, "others", path, [team(0), save_as(1, "New")])
    return [("the drop-down has one team: the next item is Save this team", bool(r.named("New")), r.log[-200:]),
            ("the other four stay in the save, as they were",
             r.teams and [t for t in r.teams if t["name"] not in ("Mine", "New")] == mine[1:], r.teams and [t["name"] for t in r.teams])]


def case_locked(a, base):
    path, look = written(a, "locked", [base]), [MENU + ["3000 dump {d}/menu.bmp"], SHUT]
    runs = {"off": Run(a, "off", path, look, options=[("saved_teams", "off")]),
            "lock": Run(a, "lock", path, look, env={"RECOMP_TEST_OPTION_LOCK": "saved_teams"}), "on": Run(a, "on", path, look)}
    out = [("on: the drop-down has more than before", runs["on"].dump("menu.bmp") != runs["off"].dump("menu.bmp"), ""),
           ("locked: the drop-down is the one of off", runs["lock"].dump("menu.bmp") == runs["off"].dump("menu.bmp"), "")]
    if a.ref_build:
        ref = Run(a, "ref", a.start, look, program=a.ref_build)
        out.append(("off: the same picture as the other build's", ref.dump("menu.bmp") == runs["off"].dump("menu.bmp"), ""))
    return out + [(f"{n}: the team stays in the save", r.teams == [base], "") for n, r in runs.items()]


def case_tactics(a, base):
    t, out = full(base), []
    moved = bytearray(t["tactic"])
    for at in range(0x164, 0x164 + 0x420, 2):                                # the places of the 11 slots (restricted_tactics.c T_AREAS)
        struct.pack_into("<h", moved, at, struct.unpack_from("<h", moved, at)[0] + 1)
    t["tactic"] = bytes(moved)
    for value, name in enumerate(("off", "on", "positions_only")):
        r = Run(a, f"tactics-{name}", written(a, f"tactics-{name}", [t], rule=value), [team(0), save_as(1, "Now")],
                days=14 if value == 2 else 1, env={"RECOMP_PATCH_RULES_LOG": "1"})
        now = r.named("Now")
        if name == "on":
            out.append(("on: the players come, and no tactic is kept", now and now["player"] == t["player"] and not now["tactic"] and
                        "with its tactic" not in r.log, ""))
            out.append(("on: a tactic saved before the rule stays aside in the save", r.named("Full") == t, ""))
        else:
            out.append((f"{name}: the players and the tactic come", now and now["player"] == t["player"] and now["tactic"] == t["tactic"], ""))
        if value == 2:
            mine = re.findall(r"tactic positions of a side: 11 slots had moved, (\d+) in the match", r.log)
            out.append(("positions_only: its moved places do not count in a match", bool(mine) and set(mine) == {"0"}, mine))
    return out


def case_languages(a, base):
    """Pick best team, then the drop-down opened again and shut, no team saved: on and off give the same save."""
    import lng_fit_run
    user, runs = os.path.join(a.keep, "languages-cfg"), {}
    os.makedirs(user, exist_ok=True)
    fixtures.write_settings(user, "classic", [])
    if not lng_fit_run.language_cfg(a.program, a.game, user, 1):
        return [("game.cfg is made", False, "")]
    with open(os.path.join(user, "game.cfg"), "rb") as f:
        cfg = f.read()
    with ThreadPoolExecutor(a.jobs) as pool:
        for n in range(1, 11):
            path = os.path.join(user, f"{n}.cfg")
            with open(path, "wb") as f:
                f.write(cfg[:8] + struct.pack("<i", n) + cfg[12:])
            for how in ("on", "off") + (("main",) if a.ref_build else ()):
                runs[n, how] = pool.submit(Run, a, f"languages-{n}-{how}", a.start, [item(0), MENU + ["3000 dump {d}/menu.bmp"], SHUT],
                                           days=5, language=path, program=a.ref_build if how == "main" else None,
                                           options=[] if how == "main" else [("saved_teams", how)])
    out = []
    for n in range(1, 11):
        saves = {}
        for (k, how), run in runs.items():
            if k == n and os.path.exists(run.result().save):
                sav = parts.savfile.Sav(run.result().save)
                saves[how] = {m.name: bytes(sav.read_member(m.name)) for m in sav.members}
        one = saves.get("off", {})
        other = {how: sorted(k for k in {*one, *got} if one.get(k) != got.get(k)) for how, got in saves.items()}
        out.append((f"language {n}: the same save with the option on and off" + (" and as the other build's" if a.ref_build else ""),
                    len(saves) == 2 + bool(a.ref_build) and not any(other.values()), other))
    return out


def case_squads(a, base):
    """One manager with a club and a national side: five squads, each with a list of its own."""
    made = Run(a, "squads-made", a.start, [], days=0, steps=fixtures.LOAD_STEPS + ["120000 quit"],
               env={"RECOMP_TEST_NATION_JOB": "England", "RECOMP_TEST_NATION_JOB_NOW": "1", "RECOMP_SAVE_AFTER_DAYS": "0"})
    places = {"Club": 137, "Reserves": 158, "Nation": 10, "B-side": 32, "Under-21": 53}         # in the manager's menu
    groups = []
    for name, y in places.items():
        groups.append(["2000 click 45 165", f"4500 click 150 {y}", "8000 move 400 560"])
        if name == "B-side":
            groups.append(item(0))                                           # nobody is called up yet: Pick best team takes the nation's own
        else:
            x = 127 if name == "Reserves" else 452                           # two who can play: the under-21s' left column is grey
            groups.append([f"500 click {x} 233", f"1500 click {x} 256", "2500 move 400 560"])
        # Save this team stands right after the picks: no team of another squad is in this list. Then Clear squad (after
        # the team, Save this team and Saved teams), and the team again.
        groups += [save_as(0, name), item(PICKS + 3), team(0), save_as(1, name + "-2"), [f"500 dump {{d}}/{places[name]}.bmp"]]
    r = Run(a, "squads", made.save, groups, limit=420,
            holiday=["1000 click 45 165", "3500 click 150 408", "6500 click 705 572"])                # a longer menu
    key = lambda t: tuple(t[k] for k in ("human", "reserves", "national", "club"))
    out = [("a team for each of the five squads, each under a key of its own",
            all(map(r.named, places)) and len({key(r.named(n)) for n in places}) == 5, [(t["name"], key(t)) for t in r.teams or []])]
    for name in places:
        one, two = r.named(name), r.named(name + "-2")
        out.append((f"{name}: the team is back after Clear squad", one and two and key(one) == key(two) and
                    sum(v >= 0 for v in one["player"]) >= 2 and all(v in (-1, w) for v, w in zip(one["player"], two["player"])),
                    (one and one["player"], two and two["player"])))
    return out


def case_damaged(a, base):
    good = parts.pack([base])
    bad = Run(a, "damaged", written(a, "damaged", None, raw=good[:8] + struct.pack("<I", 99) + good[12:]), [], ready=BOX_OK)
    later = parts.pack([base], version=2) + b"more of a later version"
    later = later[:4] + struct.pack("<I", len(later)) + later[8:]
    new = Run(a, "newer", written(a, "newer", None, raw=later), [MENU, SHUT], ready=BOX_OK)
    got = [[bytes(s.read_member(m.name)) for m in s.members if m.name == parts.PART]
           for s in (parts.savfile.Sav(r.save) if os.path.exists(r.save) else None for r in (bad, new)) if s]
    return [("the game says so, loads and goes on", bad.code == new.code == 0 and "reached box" in bad.log and "reached box" in new.log, (bad.code, new.code)),
            ("a damaged part: the next save has none", got[:1] == [[]], ""),
            ("a newer part goes back byte for byte", got[1:] == [[later]], "")]


def case_reasons(a, base):
    def one(days):
        made = Run(a, f"made-{days}", a.start, [], days=days, limit=600)
        squad, teams = list(parts.squad(made.save, CLUB)), []
        for k in range(0, min(len(squad), 48), 16):
            who = (squad[k:k + 16] + [-1] * 20)[:20]
            teams.append(dict(copy.deepcopy(base), name=f"T{k}", player=who, flags=0, tactic=b"", captain=[who[0]], playmaker=[-1, -1],
                              piece=[-1] * 10, shootout=[-1] * 11))
        path, got = written(a, f"reasons-{days}", teams, source=made.save), []
        for k, t in enumerate(teams):
            r = Run(a, f"reasons-{days}-{k}", path, [team(k) + ["6000 dump {d}/box.bmp"], USE_TEAM, save_as(len(teams), "Now")],
                        ready=BACK, days=12)              # the holiday goes on for some days until the mouse ends it
            got.append((t, r))
        return days, got
    out, seen = [], set()
    with ThreadPoolExecutor(2) as pool:
        for days, got in pool.map(one, (48, 140)):
            for t, r in got:
                now = r.named("Now")
                out.append((f"day {days}, {t['name']}: who can play is in his place, who cannot is out, nobody twice",
                            bool(now) and sound(t, now, r.misses), r.misses))
                seen |= {why for why, _ in r.misses.values()}
    want = {"Injured", "International duty", "On loan", "Not registered"}
    return out + [(f"the reasons: {', '.join(sorted(want))}", want <= seen, seen)]


def case_match(a, base):
    import quick_result_option_run as quick
    steps = quick.steps("{d}/x.bmp")
    steps = steps[:steps.index("wait match")]
    k = steps.index("3000 click 540 159 | 928 205")                        # Pick best team, where the game asks for a team
    chosen = ["2500 dump {d}/before.bmp", "3000 click 540 221 | 928 267", "5000 dump {d}/missing.bmp", "6000 click 570 522 | 975 696"]
    steps = steps[:k] + chosen + steps[k + 1:] + ["wait match", "wait label:Kick Off"] + quick.MATCH_TO_END
    t = full(base)
    r = Run(a, "match", written(a, "match", [t]), [], mode="widescreen", steps=steps, days=quick.MATCH_DAYS, limit=900,
            env={"RECOMP_SCRIPT_SOFT_WAIT": "1"})
    return [("the team is offered where the game asks for one before the match", "recomp: saved team Full:" in r.log, r.log[-300:]),
            ("the match is played with it to the end", "script reached label:Continue" in r.log and os.path.exists(r.save), ""),
            ("the saved team is the same after the match", r.teams == [t], "")]


CASES = {n[5:]: f for n, f in list(globals().items()) if n.startswith("case_")}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("program")
    ap.add_argument("game")
    ap.add_argument("--dir", default=fixtures.DEFAULT_DIR)
    ap.add_argument("--cases", default=",".join(CASES))
    ap.add_argument("--keep", default=None)
    ap.add_argument("--jobs", type=int, default=3)
    ap.add_argument("--ref-build", default=None)
    a = ap.parse_args()
    a.start = os.path.join(a.dir, "start.sav")
    with tempfile.TemporaryDirectory(prefix="cm-teams-keep-") as keep:
        a.keep = a.keep or keep
        os.makedirs(a.keep, exist_ok=True)
        first = Run(a, "base", a.start, [item(0), save_as(0, "Base")])
        base, bad = first.named("Base"), 0
        ok = bool(base) and len(base["tactic"]) == parts.TACTIC and sum(p >= 0 for p in base["player"][:11]) == 11
        print(f"{'ok  ' if ok else 'FAIL'} base: Pick best team, saved with its tactic" + ("" if ok else f": {first.log[-400:]}"), flush=True)
        if not ok:
            return 1
        with ThreadPoolExecutor(a.jobs) as pool:
            for name, checks in zip(a.cases.split(","), pool.map(lambda n: CASES[n](a, base), a.cases.split(","))):
                for what, good, more in checks:
                    bad += not good
                    print(f"{'ok  ' if good else 'FAIL'} {name}: {what}" + ("" if good or more == "" else f": {more}"), flush=True)
    print("saved teams: all ok" if not bad else f"saved teams: {bad} FAILED")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main())
