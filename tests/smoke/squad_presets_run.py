#!/usr/bin/env python3
"""Squad selection presets (option squad_selection_presets, src/recomp_rt/win/squad_presets.c;
docs/specs/2026-12-31-squad-selection-presets.md): the drop-down and Save on the squad screen, and the save's part bosman_teams.dat.

Usage:
    python3 tests/smoke/squad_presets_run.py <cm0102_recomp> <game folder> [--dir <fixtures folder>] [--cases a,b]
        [--keep <folder>] [--jobs 3] [--ref-build <main's cm0102_recomp>]

start.sav (tests/fixtures, classic mode; Test Smoke at Arsenal, 14.7.01). Presets other than the first are written into the save's
part by presets_part.py and chosen with the mouse; what the game then holds is read from the row and the tactic that the squad screen
logs (RECOMP_SCREEN_LOG), and the presets from the save of the next day.
    base     Pick best team, Save: what the other cases start from
    screen   the label, its mark and Save, live or grey, through save, change, choose, undo, rename and delete; the same name
             replaces; ten is the limit
    quiet    a day on, a loaded save, and the tactics screen opened and left without a change: Save stays grey
    roles    every field of a preset comes back: captain, playmakers, set pieces, shootout, tactic; one with no takers leaves none
             of the selection before; Undo brings all of it back
    left     a player sold, and one whose number went to another person: each is out with his reason, each place has
             another player, nobody plays twice
    limit    one counted player over the limit of the next match: who stands in
    foreign  the same by the game's own rule (0x8cf7e0), before a league match: five from outside the EU, where three may play; and five made
             Nigerians in the save, who have no work permit
    keeper   the goalkeeper of a preset gone and nobody in the squad who can keep: his place stays empty, and the box says so
    club     a manager who changes his club: the presets of the old one are not offered, and are there when he comes back
    managers two managers in one game: each sees and chooses his own alone
    bench    nine on the bench: no more come than the next match allows, and Save stays grey; places saved empty stay empty
    others   the presets of another manager, of the reserves and of another club are not offered and stay in the save
    locked   the feature locked or off: the screen is the one of before (--ref-build: the same picture as main's), and
             the presets stay in the save
    tactics  the rule Restricted tactics, all three values: on, no tactic comes; positions_only, a saved tactic with every
             slot moved With Ball and Without Ball comes whole, and the match leaves those places out, as for any tactic
    languages  no preset saved: the drop-down opened in each of the ten languages leaves the save of the option off
    squads   the club, its reserves, and the national side, B side and under-21s of one manager: a list for each, and a
             preset comes back in each
    damaged  a damaged part: the game says so and loads, and the next save has none. A newer part goes back as it was
    reasons  saves made on holiday, 48 and 140 days on, the whole squad in presets: injured, away with his country, on loan,
             not registered (about 4 minutes)
    barred   the same way, 145 and 134 days on: one who is banned, and one who played in the next match's cup for another club (about 4 minutes)
    match    the day of the first match: the preset chosen where the game asks for a team plays the match; while it is played
             nothing is offered; afterwards the preset is the same (about 5 minutes)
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
import presets_part as parts  # noqa: E402

CLUB = 362                                  # Arsenal
RESTRICTED = 53                             # its id in rules_list.h
SQUAD = ["3500 click 45 165", "5000 click 150 156", "wait screen:0x454900"]
HOLIDAY = ["1000 click 45 165", "3000 click 150 427", "6000 click 705 572"]
BACK = ["wait continue", "100 click 45 165", "wait screen:0x591b70", "1000 click 705 573"]   # Return from holiday? Yes
BOX_OK = ["wait box 60000", "1000 dump {d}/box.bmp", "2000 move 399 330", "3500 click 399 330", "wait continue 30000"]
# Ok of the box of who is missing: lower with every player in it. Right of the names, where the squad has nothing to click.
OK = [f"{1500 + 400 * m} click 725 {330 + 18 * m}" for m in range(1, 11)] + ["7500 move 400 560"]
MENU = ["1500 click 592 135"]                                               # Assistant
LIST = ["1500 click 400 135"]                                               # the presets
SHUT = ["500 press escape", "1500 move 400 560"]
ROW = 20.8                                                                  # an item's height


def item(n, menu=MENU, x=540):
    return menu + [f"3000 click {x} {int(159 + ROW * n)}", "5000 move 400 560"]


def preset(n):
    return item(n, LIST, 420)


def line(n, count):
    """Save... 0, Rename... 1, Delete 2, Undo 3: under the presets and the line."""
    return preset(count + 1 + n if count else n)


def name_it(name, before=0):
    """The name box: what stands in it is wiped first."""
    return ["500 move 400 560"] + [f"{600 + 60 * i} press backspace" for i in range(before)] + [
        f"{1000 + 60 * before} type {name}", f"{3500 + 60 * before} click 600 371", f"{5500 + 60 * before} move 400 560"]


SAVE = ["1500 click 513 135", "3500 move 400 560"]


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


def save_as(name, before=0):
    return after(SAVE, name_it(name, before))


class Run:
    def __init__(self, a, name, save, groups, days=1, options=(), env=None, program=None, mode="classic",
                 ready=("wait news",), steps=None, limit=300, holiday=HOLIDAY, language=None):
        self.out = os.path.join(a.keep, name)
        os.makedirs(self.out, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="cm-presets-") as work:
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
            self.presets = None
            if os.path.exists(self.save):
                os.remove(self.save)
            if os.path.exists(made):
                shutil.move(made, self.save)
                self.presets = parts.read(self.save, None)
        # "misses 342: Injured, in 7267": who is out, why, and who comes in. The screen's lines, one for each time it is drawn.
        self.misses, self.rows, self.picked, last = {}, [], [], ""
        for text in self.log.splitlines():
            if "preset misses" in text:
                who, rest = text.split("misses ")[1].split(": ")
                why, new = rest.split(", in ")
                self.misses[int(who)] = (why, int(new))
            m = re.search(r"presets row of slot \d+: (.*), Save (live|grey), row (\w*), tactic (\w+)", text)
            if m:
                self.rows.append(shown(*m.groups()))
                if last == "picked":
                    self.picked.append(self.rows[-1])
                last = ""
            elif re.search(r"recomp: preset (.+: \d+ players|undone)", text):
                last = "picked"

    def named(self, name):
        return next((t for t in self.presets or [] if t["name"] == name), None)

    def pick(self, n):
        """What the squad screen holds after the n-th choice or Undo."""
        return self.picked[n] if n < len(self.picked) else None

    def states(self):
        """The label and Save, each time one of them changed."""
        out = []
        for r in self.rows:
            if not out or out[-1] != (r["label"], r["save"]):
                out.append((r["label"], r["save"]))
        return out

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


def tactic_sum(tactic):
    """What a manager sets of a tactic: the sum that squad_presets_row logs."""
    n = 0x811C9DC5
    for c in tactic[0x12D:0x5EB]:
        n = (n ^ c) * 0x01000193 & 0xFFFFFFFF
    return n if tactic else 0


def shown(label, save, row, tactic):
    """A line of the squad screen: the row of 0x91 bytes as the fields of a preset (squad_presets.c has the offsets)."""
    d = bytes.fromhex(row)
    ids = lambda at, n: list(struct.unpack_from(f"<{n}i", d, at))  # noqa: E731
    players = ids(2, 20)
    return {"label": label, "save": save, "player": players, "captain": ids(0x52, 1), "playmaker": ids(0x56, 2), "piece": ids(0x5E, 10),
            "shootout": [players[v] if v < 20 else -1 for v in d[0x86:0x91]], "tactic": int(tactic, 16)}


ALL = ("player", "captain", "playmaker", "piece", "shootout", "tactic")


def differs(asked, got, fields=ALL):
    if not asked or not got:
        return ["nothing"]
    of = lambda t, k: tactic_sum(t[k]) if k == "tactic" and isinstance(t[k], bytes) else t[k]  # noqa: E731
    return [k for k in fields if of(asked, k) != of(got, k)]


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


def case_screen(a, base):
    new, grey, live = "Squad selection presets", "grey", "live"
    drop = ["1000 click 452 233", "3000 move 400 560"]                       # a click on a player's place takes him out
    first = Run(a, "screen", a.start, [
        item(0), LIST + ["3000 dump {d}/list-none.bmp"], SHUT, save_as("One"), LIST + ["3000 dump {d}/list-grey.bmp"], SHUT,
        item(0), ["100 click 123 347", "2000 move 400 560"], LIST + ["3000 dump {d}/list-live.bmp"], SHUT,
        line(0, 1), ["100 dump {d}/save-box.bmp"], name_it("Two", 3), LIST + ["3000 dump {d}/list-two.bmp"], SHUT,
        preset(0), line(3, 2), preset(0), line(1, 2), ["100 dump {d}/rename-box.bmp"], name_it("Uno", 3),
        line(2, 2), ["100 dump {d}/delete-box.bmp", "500 click 300 339", "2000 move 400 560"],
        line(2, 2), ["500 click 600 339", "2000 move 400 560"]])
    want = [(new, grey), (new, live), ("One", grey), ("One *", live), ("Two", grey), ("One", grey), ("Two", grey), ("One", grey),
            ("Uno", grey), (new, live)]
    one = first.named("Two")
    ten = [dict(copy.deepcopy(base), name=f"P{i}") for i in range(10)]
    more = Run(a, "screen-ten", written(a, "screen-ten", ten),
               [item(0), ["100 click 123 347", "2000 move 400 560"], SAVE, ["100 dump {d}/full.bmp"], name_it("New"), ["200 dump {d}/refused.bmp"], name_it("P7", 3)])
    eight = more.named("P7")
    pick = Run(a, "screen-replace", written(a, "screen-replace", [dict(ten[0], flags=ten[0]["flags"] | 2)]),
               [preset(0), ["100 click 123 347", "2000 move 400 560"], SAVE, ["500 click 600 371", "2500 move 400 560"]])
    return [("the label and Save, step by step", first.states() == want, first.states()),
            ("one deleted, the other stays", first.presets and [t["name"] for t in first.presets] == ["Two"], first.presets and [t["name"] for t in first.presets]),
            ("the changed selection was saved under the new name", one and sum(v >= 0 for v in one["player"][:11]) == 10, one and one["player"]),
            ("ten: no new one", more.presets and len(more.presets) == 10 and not more.named("New"), ""),
            ("... but one of the old names is replaced", eight and eight["flags"] & 2 and more.states()[-1] == ("P7", grey), more.states()),
            ("the same name replaces", pick.presets and len(pick.presets) == 1 and pick.presets[0]["player"] != base["player"] and
             pick.states()[-3:] == [("P0", grey), ("P0 *", live), ("P0", grey)], pick.states())]


def case_quiet(a, base):
    one = dict(full(base), flags=3)
    look = lambda x: ["1000 click 165 529", "4500 click 615 122", "6500 click 725 122", "8500 click 505 122", "10500 dump {d}/tactics.bmp",
                      f"11000 click {x} 573", "13500 move 400 560"]
    r = Run(a, "quiet", written(a, "quiet", [one]), [preset(0), look(350), look(704)])
    again = Run(a, "quiet-again", r.save, [["500 move 400 560"]], days=0, ready=BACK) if os.path.exists(r.save) else None
    grey = [("Full", "grey")]
    undone = Run(a, "quiet-undo", written(a, "quiet-undo", [one]), [preset(0), look(350), preset(0), line(3, 1)])
    takers = [t["shootout"] for t in r.rows[1:]]
    return [("the tactics screen opened and left with Cancel, then with Ok: Save is grey", r.states()[-1:] == grey and
             r.log.count("screen 0x899ea0") >= 2, r.states()),
            ("... though the game made the order of the shootout again", len(takers) == 3 and takers[0] != takers[1], takers),
            ("chosen again, and that taken back: still grey", undone.pick(2) and undone.states()[-1:] == grey, undone.states()),
            ("a day on, saved and loaded: the same men, and Save is grey", again and again.states()[-1:] == grey and
             again.rows[-1]["player"] == r.rows[-1]["player"], again and again.states())]


def case_roles(a, base):
    f, b = full(base), bare(base)
    r = Run(a, "roles", written(a, "roles", [f, b]), [preset(0), preset(1), line(3, 2)])
    one, two, undone = r.pick(0), r.pick(1), r.pick(2)
    return [("everything of a preset comes back", not differs(f, one) and one["save"] == "grey", differs(f, one)),
            ("one without takers leaves none of the selection before, and its empty places stay empty", not differs(b, two, ALL[:-1]) and
             two["save"] == "grey", differs(b, two)),
            ("its tactic is the one in use", two and two["tactic"] == one["tactic"], ""),
            ("Undo brings everything back, and the preset that was in use", not differs(f, undone) and undone["label"] == "Full", differs(f, undone)),
            ("nobody is missing: no box", not r.misses and "preset box" not in r.log, r.misses)]


def sound(asked, got, misses):
    """What is true of any choice: who can play stands in his place, who cannot is out, and nobody is there twice."""
    now = [v for v in got["player"] if v >= 0]
    return len(now) == len(set(now)) and not set(now) & set(misses) and all(
        g == w for w, g in zip(asked["player"][:11], got["player"][:11]) if w >= 0 and w not in misses)


def gone(t, who):
    """The preset after the number of one of its players went to another person, as presets_forget_player leaves it."""
    place = t["player"].index(who)
    return dict(t, **{field: [(-2 if field == "player" else -2 - place) if v == who else v for v in t[field]] for field, _ in parts.FIELDS[:-1]})


def case_left(a, base):
    other = next(p for c in range(CLUB + 1, CLUB + 60) for p in parts.squad(a.start, c))      # a player of another club
    t, p = full(base), base["player"]
    roles = []
    for name, leave in (("sold", lambda q: dict(q, **{f: [other if v == p[5] else v for v in q[f]] for f, _ in parts.FIELDS[:-1]})),
                        ("retired", lambda q: gone(q, p[5]))):               # the captain, who takes a penalty too: C652
        q = leave(dict(copy.deepcopy(t), name="Captain", captain=[p[5]]))
        r = Run(a, f"left-{name}", written(a, f"left-{name}", [q]), [preset(0), OK])
        roles.append(r.pick(0))
    for field, _ in parts.FIELDS[:-1]:
        t[field] = [other if v == p[5] else v for v in t[field]]
    t = gone(t, p[6])
    t.update(name="Left", captain=[other])
    r = Run(a, "left", written(a, "left", [t]), [preset(0) + ["6000 dump {d}/missing.bmp"], OK])
    now = r.pick(0)
    if not now:
        return [("the preset is chosen", False, r.log[-300:])]
    eleven = now["player"][:11]
    return [("a retired captain is replaced as a sold one is, and so he is in the other roles and the shootout", bool(roles[0]) and
             roles[0] == roles[1] and roles[0]["captain"][0] in roles[0]["player"][:11], roles),
            ("the one of another club is out, with the reason", r.misses.get(other, ("",))[0] == "Has left the club", r.misses),
            ("so is the one whose number went to another person", r.misses.get(-2, ("",))[0] == "Has left the club", r.misses),
            ("the others are in their places", sound(t, now, r.misses), now["player"]),
            ("every place has a player of the club", len(set(eleven)) == 11 and set(eleven) <= set(parts.squad(a.start, CLUB)), eleven),
            ("the captain is one of them", now["captain"][0] in eleven, now["captain"]),
            ("the selection differs now: Save is live", (now["label"], now["save"]) == ("Left *", "live"), (now["label"], now["save"])),
            ("the preset keeps the saved men", r.named("Left") and r.named("Left")["player"] == t["player"], r.presets)]


def case_limit(a, base):
    """One counted player more than the next match allows."""
    p, t = base["player"], full(base)
    env = {"RECOMP_PICK_COUNTED": f",{p[3]},{p[5]},{p[9]},", "RECOMP_PICK_LIMIT": "2"}
    r = Run(a, "limit", written(a, "limit", [t]), [preset(0) + ["6000 dump {d}/missing.bmp"], OK], env=env)
    one = r.pick(0)
    if not one:
        return [("the preset is chosen", False, r.log[-300:])]
    return [("the last counted one is out, with the reason", list(r.misses) == [p[9]] and "limit" in r.misses[p[9]][0].lower(), r.misses),
            ("the stand-in of the box plays", one["player"][9] == r.misses[p[9]][1], one["player"]),
            ("the other ten are in their places", one["player"][:9] + one["player"][10:11] == p[:9] + p[10:11], one["player"]),
            ("the limit holds", p[9] not in one["player"], "")]


def changed(source, path, staff=None, player=None):
    """The save with some of its people changed: staff(id, row of staff.dat), player(id, row of player.dat), each a bytearray."""
    sav = parts.savfile.Sav(source)
    people, data = bytearray(sav.read_member("staff.dat")), bytearray(sav.read_member("player.dat"))
    for at in range(0, len(people), 0x6E):
        who, k = struct.unpack_from("<i", people, at)[0], struct.unpack_from("<i", people, at + 0x61)[0]
        for table, start, size, change in ((people, at, 0x6E, staff), (data, k * 70, 70, player if k >= 0 else None)):
            if change:
                row = table[start:start + size]
                change(who, row)
                table[start:start + size] = row
    sav.write_member("staff.dat", bytes(people))
    sav.write_member("player.dat", bytes(data))
    sav.save(path)
    return path


def case_foreign(a, base):
    """16 August: the next match is a league one, where three from outside the EU may be in the squad."""
    made = Run(a, "foreign-made", a.start, [], days=33, limit=600)
    best = Run(a, "foreign-best", made.save, [item(0), save_as("Best")], ready=BACK, days=12).named("Best")
    if not best:
        return [("Pick best team, saved", False, "")]
    nigeria = best["player"][1:6]

    def abroad(who, row):                                                    # the nation +0x1a (137 is Nigeria), the second nationality +0x1e
        if who in nigeria:
            struct.pack_into("<2i", row, 0x1A, 137, -1)
    path = changed(written(a, "permit", [dict(best, flags=1)], source=made.save), os.path.join(a.keep, "permit-5.sav"), staff=abroad)
    r = Run(a, "permit", path, [preset(0) + ["6000 dump {d}/missing.bmp"], OK], ready=BACK, days=12)
    out = [("five made Nigerians, without a permit: none of them plays", r.pick(0) and {w: r.misses[w][0] for w in r.misses} ==
            {w: "No work permit" for w in nigeria} and sound(best, r.pick(0), r.misses), (nigeria, r.misses))]
    # Gilberto Silva, Luzhny, Toure, Kanu and Stepanovs are from outside the EU and have their permits.
    five = [8716, 8552, 623, 856, 7872]
    rest = [v for v in best["player"] if v >= 0 and v not in five]
    t = dict(copy.deepcopy(best), name="Five", flags=0, tactic=b"", captain=[rest[0]], playmaker=[-1, -1], piece=[-1] * 10, shootout=[-1] * 11,
             player=rest[:1] + five + rest[1:6] + [-1] * 9)
    r = Run(a, "foreign", written(a, "foreign", [t], source=made.save), [preset(0) + ["6000 dump {d}/missing.bmp"], OK], ready=BACK, days=12,
            env={"RECOMP_FOREIGN_LOG": "1"})
    now = r.pick(0)
    rule = re.search(r"foreign rule club 362 .* non-eu 3 foreign -1", r.log)
    fit = [w for w in five if "limit" in r.misses.get(w, ("limit",))[0].lower()]
    over = [w for w in five if "limit" in r.misses.get(w, ("",))[0].lower()]
    return out + [("the next match has the rule: three from outside the EU", bool(now and rule), r.log[-300:]),
                  ("the first three who can play stay, the others are out by the limit", now and len(fit) > 3 and over == fit[3:] and
                   all(w in now["player"] for w in fit[:3]) and sum(w in five for w in now["player"]) == 3, (r.misses, now and now["player"])),
                  ("every place has a player", now and all(v >= 0 for v in now["player"][:11]), now and now["player"])]


def case_keeper(a, base):
    other = next(p for c in range(CLUB + 1, CLUB + 60) for p in parts.squad(a.start, c))
    squad = set(parts.squad(a.start, CLUB))

    def no_hands(who, row):                                                  # the rating as a goalkeeper, +0x0f
        if who in squad:
            row[0x0F] = 1
    t = copy.deepcopy(base)
    t["player"][0] = other
    path = changed(written(a, "keeper", [t]), os.path.join(a.keep, "keeper-none.sav"), player=no_hands)
    r = Run(a, "keeper", path, [preset(0) + ["6000 dump {d}/missing.bmp"], OK])
    now = r.pick(0)
    return [("nobody goes in goal, and the box says that there is no goalkeeper", r.misses.get(other) == ("Has left the club", -2), r.misses),
            ("his place is empty, the other ten are in theirs", now and now["player"][0] == -1 and now["player"][1:11] == base["player"][1:11],
             now and now["player"])]


def case_club(a, base):
    move = lambda club: {"RECOMP_TEST_CLUB_JOB": club}  # noqa: E731
    there = Run(a, "club-there", written(a, "club", [dict(base, name="Old")]), [item(0), line(0, 0), name_it("New")], env=move("Barnsley"))
    both = [there.named(n) for n in ("Old", "New")]
    out = [("the presets of the old club are not offered: Save... is the only line", "manages Barnsley" in there.log and all(both), there.states()),
           ("each stays under its own club", all(both) and both[0]["club"] == CLUB != both[1]["club"], "")]
    if not all(both):
        return out
    home = Run(a, "club-home", there.save, [preset(0)], env=move("Arsenal"), ready=BACK, days=12)
    return out + [("back at the old club: its preset is there, and only that", home.pick(0) and home.pick(0)["label"] == "Old" and
                   not differs(base, home.pick(0)), home.states())]


def case_managers(a, base):
    add = [["500 click 45 342", "2500 click 140 354", "5000 click 560 246", "5500 type Second", "7000 click 560 310", "7500 type Man",
            "9500 click 705 572", "14000 click 705 572", "18500 click 155 187", "23000 click 722 14", "27500 click 705 572", "32000 move 400 560"]]
    mine = ["500 click 45 165", "3000 click 150 156", "6000 move 400 560"]
    r = Run(a, "managers", written(a, "managers", [dict(base, name="First's")]), [
        *add, mine, item(0), line(0, 0), name_it("Second's"), item(3), preset(0),                        # Barnsley
        ["500 click 45 337", "2500 click 164 354", "5000 move 400 560"], mine, preset(0)], days=0)
    kept = re.findall(r"recomp: preset (.*) kept", r.log)
    one, two = r.pick(0), r.pick(1)
    return [("the second manager's list has Save... alone, then his own", kept == ["Second's"] and one and one["label"] == "Second's", r.states()),
            ("the first manager's has his own, and it comes back", two and two["label"] == "First's" and not differs(base, two), r.states()),
            ("they are two selections", one and two and not {*one["player"]} & {*two["player"]} - {-1}, "")]


def case_bench(a, base):
    squad = [p for p in parts.squad(a.start, CLUB) if p not in base["player"][:11]]
    t = copy.deepcopy(base)
    allowed = sum(p >= 0 for p in base["player"][11:])                       # Pick best team fills what the next match allows
    fit = [p for p in base["player"][11:] if p >= 0]
    t.update(name="Nine", player=base["player"][:11] + (fit + [p for p in squad if p not in fit])[:9], flags=0, tactic=b"")
    few = dict(copy.deepcopy(t), name="One", player=base["player"][:11] + fit[:1] + [-1] * 8)
    r = Run(a, "bench", written(a, "bench", [t, few]), [preset(0), preset(1)])
    size = lambda n: sum(p >= 0 for p in r.pick(n)["player"][11:]) if r.pick(n) else None  # noqa: E731
    return [(f"nine saved: {allowed} come, as many as Pick best team puts there", size(0) == allowed, size(0)),
            ("... and Save is grey: nobody is missing", r.pick(0) and r.pick(0)["save"] == "grey", r.states()),
            ("one saved: one comes, the empty places stay empty", size(1) == 1 and r.pick(1)["save"] == "grey", size(1))]


def case_others(a, base):
    mine = [dict(copy.deepcopy(base), name=n, **k) for n, k in (
        ("Mine", {}), ("Second", {"human": 1}), ("Reserve", {"reserves": 1}), ("Elsewhere", {"club": CLUB + 1}),
        ("Country", {"national": 1, "club": 3}))]
    path = written(a, "others", mine)
    r = Run(a, "others", path, [preset(0), item(0), ["100 click 123 347", "2000 move 400 560"], line(0, 1), name_it("New", 4)])
    return [("the drop-down has one preset: Save... is under it and the line", bool(r.named("New")), r.states()),
            ("the other four stay in the save, as they were",
             r.presets and [t for t in r.presets if t["name"] not in ("Mine", "New")] == mine[1:], r.presets and [t["name"] for t in r.presets])]


def case_locked(a, base):
    path, look = written(a, "locked", [base]), [["1500 dump {d}/menu.bmp"]]
    runs = {"off": Run(a, "off", path, look, options=[("squad_selection_presets", "off")]),
            "lock": Run(a, "lock", path, look, env={"RECOMP_TEST_OPTION_LOCK": "squad_selection_presets"}), "on": Run(a, "on", path, look)}
    out = [("on: the row has more than before", runs["on"].dump("menu.bmp") != runs["off"].dump("menu.bmp"), ""),
           ("locked: the screen is the one of off", runs["lock"].dump("menu.bmp") == runs["off"].dump("menu.bmp"), "")]
    if a.ref_build:
        ref = Run(a, "ref", a.start, look, program=a.ref_build)
        out.append(("off: the same picture as the other build's", ref.dump("menu.bmp") == runs["off"].dump("menu.bmp"), ""))
    return out + [(f"{n}: the preset stays in the save", r.presets == [base], "") for n, r in runs.items()]


def case_tactics(a, base):
    t, out = full(base), []
    moved = bytearray(t["tactic"])
    for at in range(0x164, 0x164 + 0x420, 2):                                # the places of the 11 slots (restricted_tactics.c T_AREAS)
        struct.pack_into("<h", moved, at, struct.unpack_from("<h", moved, at)[0] + 1)
    t["tactic"] = bytes(moved)
    for value, name in enumerate(("off", "on", "positions_only")):
        r = Run(a, f"tactics-{name}", written(a, f"tactics-{name}", [t], rule=value),
                [preset(0)] + ([["100 click 123 347", "2000 move 400 560"], SAVE, ["500 click 600 371", "2500 move 400 560"]] if value == 1 else []),
                days=14 if value == 2 else 1, env={"RECOMP_PATCH_RULES_LOG": "1"})
        now = r.pick(0)
        if name == "on":
            out.append(("on: the players come, no tactic does, and Save is grey", now and not differs(t, now, ALL[:-1]) and
                        "with its tactic" not in r.log.split("kept")[0] and now["save"] == "grey", now and differs(t, now)))
            kept = r.named("Full")
            out.append(("on: saved again, the tactic from before the rule stays aside in it", kept and kept["tactic"] == t["tactic"] and
                        kept["player"] != t["player"], ""))
        else:
            out.append((f"{name}: the players and the tactic come", not differs(t, now), differs(t, now)))
        if value == 2:
            mine = re.findall(r"tactic positions of a side: 11 slots had moved, (\d+) in the match", r.log)
            out.append(("positions_only: its moved places do not count in a match", bool(mine) and set(mine) == {"0"}, mine))
    return out


def case_languages(a, base):
    """Pick best team, then the drop-down opened again and shut, no team saved: on and off give the same save."""
    import lng_fit_run
    user, runs = os.path.join(a.keep, "languages-cfg"), {}
    shutil.rmtree(user, ignore_errors=True)                                  # a game.cfg of a run before: no settings screen then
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
                runs[n, how] = pool.submit(Run, a, f"languages-{n}-{how}", a.start, [item(0), LIST + ["3000 dump {d}/menu.bmp"], SHUT],
                                           days=5, language=path, program=a.ref_build if how == "main" else None,
                                           options=[] if how == "main" else [("squad_selection_presets", how)])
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
        # Save... is the only line: no preset of another squad is in this list. Then Clear squad, and the preset again.
        groups += [line(0, 0), name_it(name), item(3), preset(0), [f"500 dump {{d}}/{places[name]}.bmp"]]
    r = Run(a, "squads", made.save, groups, limit=420,
            holiday=["1000 click 45 165", "3500 click 150 408", "6500 click 705 572"])                # a longer menu
    key = lambda t: tuple(t[k] for k in ("human", "reserves", "national", "club"))  # noqa: E731
    out = [("a preset for each of the five squads, each under a key of its own",
            all(map(r.named, places)) and len({key(r.named(n)) for n in places}) == 5, [(t["name"], key(t)) for t in r.presets or []])]
    for n, name in enumerate(places):
        one, now = r.named(name), r.pick(n)
        out.append((f"{name}: the selection is back after Clear squad", one and now and now["label"] == name and now["save"] == "grey" and
                    sum(v >= 0 for v in one["player"]) >= 2 and not differs(one, now), (one and one["player"], now)))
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
            r = Run(a, f"reasons-{days}-{k}", path, [preset(k) + ["6000 dump {d}/missing.bmp"], OK], ready=BACK, days=12)              # the holiday goes on for some days until the mouse ends it
            got.append((t, r))
        return days, got
    out, seen = [], set()
    with ThreadPoolExecutor(2) as pool:
        for days, got in pool.map(one, (48, 140)):
            for t, r in got:
                now = r.pick(0)
                out.append((f"day {days}, {t['name']}: who can play is in his place, who cannot is out, nobody twice",
                            bool(now) and sound(t, now, r.misses), r.misses))
                seen |= {why for why, _ in r.misses.values()}
    want = {"Injured", "International duty", "On loan", "Not registered"}
    return out + [(f"the reasons: {', '.join(sorted(want))}", want <= seen, seen)]


def banned_now(source, path, club):
    """The save with the ban of one of the club's players begun: its start (+0x04 of the 20 bytes in discipline.dat) a year
    back, and nine matches long (+0x00), as the holiday goes on over the next match. His staff id."""
    sav = parts.savfile.Sav(source)
    data, squad = bytearray(sav.read_member("discipline.dat")), set(parts.squad(source, club))
    count = len(sav.read_member("staff.dat")) // 0x6E
    # a ban still to come: matches, none served, no days, its start; the body's 14 bytes before it name the player and the ban's row
    for bans in range(count * 29, len(data) - 22):
        n = struct.unpack_from("<h", data, bans)[0]
        at, ends = bans + 2 + n * 20, None
        if 0 < n < 2000 and at + 4 <= len(data):
            world = struct.unpack_from("<h", data, at)[0]
            held = at + 2 + world * 8
            if world >= 0 and held + 2 <= len(data):
                ends = held + 2 + struct.unpack_from("<h", data, held)[0] * 10
        if ends != len(data):
            continue
        for o in range(count * 29, bans - 14):
            who, row = struct.unpack_from("<ixxh", data, o)
            ban = bans + 2 + row * 20
            if who in squad and 0 <= row < n and data[ban] > data[ban + 1] and struct.unpack_from("<h", data, ban + 2)[0] == -1:
                struct.pack_into("<h", data, ban + 6, struct.unpack_from("<h", data, ban + 6)[0] - 1)
                data[ban] = 9
                sav.write_member("discipline.dat", bytes(data))
                sav.save(path)
                return who
    return None


def case_barred(a, base):
    """Two days of a career on holiday: 6 December, before a league match, one of the squad with a domestic ban; before the
    League Cup match of 28 November, one who played in that cup for another club (the cup's own record of him, 45 bytes: his
    player.dat row, +4 his staff id, +8 the club; 0x57a090)."""
    def one(why, days):
        made, out = Run(a, f"barred-made-{days}", a.start, [], days=days, limit=900).save, os.path.join(a.keep, f"barred-{days}.sav")
        squad = list(parts.squad(made, CLUB))
        if why == "Banned":
            who = banned_now(made, out, CLUB)
        else:
            sav = parts.savfile.Sav(made)
            cup = sav.read_member(next(m.name for m in sav.real_members() if "English League Cup_" in m.name))
            people = sav.read_member("staff.dat")                            # the cup's record starts with his player.dat row (+0x61 of staff.dat)
            head = {people[a + 0x61:a + 0x65] + people[a:a + 4]: struct.unpack_from("<i", people, a)[0] for a in range(0, len(people), 0x6E)}
            who = next((head[cup[o:o + 8]] for o in range(len(cup) - 45) if head.get(cup[o:o + 8]) in squad and
                        struct.unpack_from("<i", cup, o + 8)[0] != CLUB), None)
            out = made
        if who is None:
            return [(f"{why}: somebody in the save", False, "")]
        men = [v for v in base["player"] if v >= 0 and v != who and v in squad][:15]
        t = dict(copy.deepcopy(base), name="Barred", flags=0, tactic=b"", player=men[:5] + [who] + men[5:] + [-1] * (19 - len(men)),
                 captain=[men[0]], playmaker=[-1, -1], piece=[-1] * 10, shootout=[-1] * 11)
        r = Run(a, f"barred-{days}", written(a, f"barred-{days}-preset", [t], source=out), [preset(0) + ["6000 dump {d}/missing.bmp"], OK], ready=BACK, days=12)
        now = r.pick(0)
        return [(f"{why}: he is out, with the reason, and another plays", bool(now) and r.misses.get(who, ("",))[0] == why and who not in now["player"] and
                 now["player"][5] == r.misses[who][1], (who, r.misses))]
    with ThreadPoolExecutor(2) as pool:
        return [x for got in pool.map(lambda v: one(*v), (("Banned", 145), ("Cup-tied", 134))) for x in got]


def case_match(a, base):
    import quick_result_option_run as quick
    steps = quick.steps("{d}/x.bmp")
    steps = steps[:steps.index("wait match")]
    k = steps.index("3000 click 540 159 | 928 205")                        # Pick best team, where the game asks for a team
    # ... in the Assistant menu, which the step before opens: the presets in place of both
    chosen = ["1500 click 400 135 | 680 173", "3000 click 420 159 | 720 205", "5000 dump {d}/missing.bmp",
              *(f"{5500 + 500 * i} click 725 {375 + 9 * i} | 1160 {463 + 12 * i}" for i in range(5))]           # Ok, one to three missing
    steps = steps[:k - 1] + chosen + steps[k + 1:] + ["wait match", "wait label:Kick Off"] + quick.MATCH_TO_END
    t = full(base)
    r = Run(a, "match", written(a, "match", [t]), [], mode="widescreen", steps=steps, days=quick.MATCH_DAYS, limit=900,
            env={"RECOMP_SCRIPT_SOFT_WAIT": "1"})
    return [("the preset is offered where the game asks for one before the match", "recomp: preset Full:" in r.log, r.log[-300:]),
            ("the match is played with it to the end", "script reached label:Continue" in r.log and os.path.exists(r.save), ""),
            ("the preset is the same after the match, and the one in use", r.presets == [dict(t, flags=t["flags"] | 2)], "")]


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
    with tempfile.TemporaryDirectory(prefix="cm-presets-keep-") as keep:
        a.keep = a.keep or keep
        os.makedirs(a.keep, exist_ok=True)
        first = Run(a, "base", a.start, [item(0), save_as("Base")])
        base, bad = first.named("Base"), 0
        ok = bool(base) and len(base["tactic"]) == parts.TACTIC and sum(p >= 0 for p in base["player"][:11]) == 11
        if ok:
            base["flags"] = 1                                               # not the one in use in the saves that are made of it
        print(f"{'ok  ' if ok else 'FAIL'} base: Pick best team, saved with its tactic" + ("" if ok else f": {first.log[-400:]}"), flush=True)
        if not ok:
            return 1
        with ThreadPoolExecutor(a.jobs) as pool:
            for name, checks in zip(a.cases.split(","), pool.map(lambda n: CASES[n](a, base), a.cases.split(","))):
                for what, good, more in checks:
                    bad += not good
                    print(f"{'ok  ' if good else 'FAIL'} {name}: {what}" + ("" if good or more == "" else f": {more}"), flush=True)
    print("squad selection presets: all ok" if not bad else f"squad selection presets: {bad} FAILED")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main())
