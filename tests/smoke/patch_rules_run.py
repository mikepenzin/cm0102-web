#!/usr/bin/env python3
"""The rule options of 22 December 2026 (docs/research/2026-12-22-patch-rules-*.md): each does what it says in a game
that is played, the match engine on and the manager on holiday, and does nothing when it is off.

Usage:
    python3 tests/smoke/patch_rules_run.py <cm0102_recomp> <game folder> <check> [--days n] [--save <save>]
        [--jobs n] [--keep <folder>] [--before <program>]

Checks (CHECKS below): substitutes, squads, euro-button, signings, nations, manager, marking, tactics, positions, season, locked, before, older, views, old, match, online,
online-rules, or all. Each check starts its games at the same time (--jobs, 3 by default) as
new games (the steps of the smoke run, Arsenal, -seed 1, the test clock), plays --days game days on holiday and reads
the log. --save adds a game loaded from that save: an old save has the rule off, whatever settings.txt says.
A whole season: --days 360. A minute or two for 60 days, a few minutes for a season.
"""
import collections
import concurrent.futures
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "fixtures"))
sys.path.insert(0, os.path.join(HERE, "..", "seasons"))
import fixtures  # noqa: E402
import rules_report_check as rrc  # noqa: E402
import smoke_run  # noqa: E402

BAD = ("recomp: message box from", "recomp: fatal", "check failed")


class Game:
    """One played game: log, code, the save's parts ({} with no save), faults (error boxes and the like)."""
    def __init__(self, log, code, save):
        self.log, self.code = log, code
        self.parts = smoke_run.save_parts(save) if save else {}
        self.faults = [x for x in log.splitlines() if any(b in x for b in BAD)]
        if code or not save:
            self.faults.append(f"code {code}, {'saved' if save else 'no saved game'}")


def play(o, name, options, env=None, nations=("England",), save=None, days=None, steps=None):
    work = os.path.join(o["work"], name)
    user = os.path.join(work, "user")
    os.makedirs(user)
    fixtures.write_settings(user, "classic", list(dict({"changing_rules": "off", "faster_days": "on", "sound": "off"},
                                                       **options).items()))
    if save:
        shutil.copyfile(save, os.path.join(user, "old.sav"))
        steps = steps or fixtures.LOAD_STEPS + smoke_run.STEPS[smoke_run.STEPS.index("wait first-news") + 1:]
    else:
        steps = rrc.league_steps(list(nations), [])
    steps = [s for s in steps if "dump" not in s and "quit" not in s] + ["7200000 quit"]
    env = dict({"RECOMP_SAVE_AFTER_DAYS": str(o["days"] if days is None else days), "RECOMP_SCREEN_LOG": "1"}, **(env or {}))
    r, took = fixtures.run(o["program"], o["game"], "classic", user, smoke_run.scaled_steps("classic", work, steps), env,
                           7200)
    with open(os.path.join(work, "stderr.txt"), "w") as f:
        f.write(r.stderr)
    path = os.path.join(user, smoke_run.SAVE_NAME)
    print(f"     {name}: {took:.0f} s", flush=True)
    return Game(r.stderr, r.returncode, path if os.path.exists(path) else None)


def play_all(o, games):
    """{name: Game} of {name: the arguments of play}, --jobs at a time."""
    with concurrent.futures.ThreadPoolExecutor(o["jobs"]) as pool:
        futures = {n: pool.submit(play, o, n, **kw) for n, kw in games.items()}
        return {n: f.result() for n, f in futures.items()}


def ends(games):
    return [(f"{n}: the days run to the end with no error box", not g.faults, "; ".join(g.faults[:2]))
            for n, g in games.items()]


MATCH = re.compile(r"recomp: match subs: (\S+) round (-?\d+) allows (\d+) and (\d+): bench (\d+) (\d+), came on (\d+) (\d+), (\w+)")


def match_counts(log):
    """{class file: (matches, [allowed bench], [allowed used], the longest bench, the most who came on)}, of the matches
    of the match engine (a quick one, for the leagues that are not loaded, brings nobody on)."""
    rows = collections.defaultdict(list)
    for m in MATCH.finditer(log):
        if m.group(9) == "full":
            rows[m.group(1)].append([int(x) for x in m.groups()[1:8]])
    return {f: (len(r), sorted({x[1] for x in r}), sorted({x[2] for x in r}), max(max(x[3:5]) for x in r),
                max(max(x[5:7]) for x in r)) for f, r in rows.items()}


def substitutes(o):
    env = {"RECOMP_MATCH_SUBS_LOG": "1"}
    words = {"off": "off", "7": "7", "9_5": "9_5", "9_5_not_england": "9_5_not_england"}
    games = {f"subs-{n}": dict(options={"substitutes": w}, env=env) for n, w in words.items()}
    if o["save"]:
        games["subs-old-save"] = dict(options={"substitutes": "9_5"}, env=env, save=o["save"])
    g = play_all(o, games)
    c = {n: match_counts(x.log) for n, x in g.items()}
    for n, x in c.items():
        print(f"     {n}: " + ", ".join(f"{f} {v}" for f, v in sorted(x.items())))
    prm = {n: x.get("eng_prm") for n, x in c.items()}
    every = {n: x.values() for n, x in c.items()}
    checks = ends(g) + [
        ("off: the Premier Division names 5 and uses 3 at most", bool(prm["subs-off"]) and
         prm["subs-off"][1:3] == ([5], [3]) and prm["subs-off"][3] <= 5 and prm["subs-off"][4] <= 3, prm["subs-off"]),
        ("off: the save has no rules part", "bosman_rules.dat" not in g["subs-off"].parts, ""),
        ("7: a bench of 7 is named, 3 come on at most", bool(prm["subs-7"]) and prm["subs-7"][1:4] == ([7], [3], 7) and
         prm["subs-7"][4] <= 3, prm["subs-7"]),
        ("9_5: a bench of 9 is named and more than 3 come on, 5 at most", bool(prm["subs-9_5"]) and
         prm["subs-9_5"][1:4] == ([9], [5], 9) and 3 < prm["subs-9_5"][4] <= 5, prm["subs-9_5"]),
        ("9_5: every competition of those days has 9 and 5",
         all(x[1] == [9] and min(x[2]) >= 5 for x in every["subs-9_5"]) and bool(every["subs-9_5"]), ""),
        ("9_5: the save keeps the rule", "bosman_rules.dat" in g["subs-9_5"].parts, ""),
        ("9_5_not_england: England keeps 5 and 3", bool(prm["subs-9_5_not_england"]) and
         prm["subs-9_5_not_england"][1:3] == ([5], [3]), prm["subs-9_5_not_england"]),
    ]
    if o["save"]:
        checks.append(("an old save keeps 5 and 3, whatever the option of a new game says",
                       bool(prm["subs-old-save"]) and prm["subs-old-save"][1:3] == ([5], [3]), prm["subs-old-save"]))
    return checks


def squads(o):
    """30 players for European cups (4 August and 1 September) and bigger national squads: at least 65 days."""
    env = {"RECOMP_SQUAD_RULES_LOG": "1", "RECOMP_SQUAD_LOG": "1"}
    on = {"european_squad_30": "on", "bigger_national_squads": "on"}
    games = {"squads-off": dict(options={}, env=env, days=max(o["days"], 65)),
             "squads-on": dict(options=on, env=env, days=max(o["days"], 65))}
    g = play_all(o, games)
    log = g["squads-on"].log
    euro = [int(x) for x in re.findall(r"european squad: club \d+ stage 2: \d+ before, (\d+) registered", log)]
    sizes = collections.Counter(int(x) for x in re.findall(r"squad log: .*: (\d+) picked;", log))
    print(f"     registered at stage 2: {collections.Counter(euro)}; national squads picked: {sizes}")
    return ends(g) + [
        ("off: nothing is changed and the save has no rules part", "recomp: european squad" not in g["squads-off"].log and
         "recomp: national squad:" not in g["squads-off"].log and "bosman_rules.dat" not in g["squads-off"].parts, ""),
        # Many clubs of the cups are not loaded, or have fewer players than that: they register the ones they have.
        ("on: computer's clubs with the players for it register 30, no club more", euro.count(30) >= 5 and
         max(euro, default=0) == 30, f"{euro.count(30)} of {len(euro)} clubs"),
        ("on: national squads of 30 are picked", sizes[30] > 0 and max(sizes, default=0) == 30, sum(sizes.values())),
        ("on: the save keeps the rules", "bosman_rules.dat" in g["squads-on"].parts, ""),
    ]


BUTTON = re.compile(r"euro button club (\d+) could (\d+) stage (\d) others (-?\d+) before (\d+) out (\d+) in (\d+) end (\d+)")


def euro_button(o):
    """The human's button Auto-pick on the registration screen, with 30 players for European cups (C400), for every
    computer's club that has registered 30 by 1 September: it fills the squad at each registration, however many were in it. With nobody else to register, or one other, it takes
    nobody out for no one (C406)."""
    g = play_all(o, {"button": dict(options={"european_squad_30": "on"}, days=52, env={"RECOMP_TEST_EURO_BUTTON": "1"},
                                    nations=("England", "Italy", "Spain"))})
    ends_at = collections.defaultdict(collections.Counter)
    for m in BUTTON.finditer(g["button"].log):
        club, could, stage, others, was, out, new, end = map(int, m.groups())
        if could >= 30:                     # with fewer to choose from it fills what it can
            ends_at[stage, was, others][end] += 1
    print(f"     clubs by the number registered after the button: { {k: dict(v) for k, v in ends_at.items()} }")
    want = {(1, 0): 30, (2, 20): 30, (2, 25): 30, **{(3, n): min(n + 2, 30) for n in (23, 25, 26, 27, 28, 29, 30)}}
    want = {(s, n, -1): w for (s, n), w in want.items()}
    want.update({(3, n, more): min(n + more, 30) for n in (23, 25, 26, 27, 28, 29, 30) for more in (0, 1)})
    return ends(g) + [(f"registration {s} with {n} registered{'' if more < 0 else f' and {more} other(s)'}: the button "
                       f"leaves {w}", set(ends_at[s, n, more]) == {w}, dict(ends_at[s, n, more]))
                      for (s, n, more), w in want.items()]


def answers(log):
    """What patch_rules_test.c asked at the new game: ((asked, refused) of the Basque club, {nation: 1 when a loan can
    be ended})."""
    b = re.search(r"patch rules test: basque club \d+ asked (\d+) refused (\d+)", log)
    return ((int(b.group(1)), int(b.group(2))) if b else None,
            {n: int(v) for n, v in re.findall(r"patch rules test: loan (\w+) answers (\d)", log)},
            {n: int(v) for n, v in re.findall(r"patch rules test: loan (\w+) year \d+ refused (\d+)", log)})


LIFTED = re.compile(r"no foreign limits in a match of (.+)")


def signings(o):
    """Basque clubs sign any player, Loans can be ended at any time, No foreign limits in: the transfer manager's own
    answers at the new game, and the matches of the days after it. In Spain, France, Italy and England."""
    env = {"RECOMP_TEST_PATCH_RULES": "1", "RECOMP_PATCH_RULES_LOG": "1"}
    nations = ("England", "France", "Italy", "Spain")
    on = {"basque_clubs_any_player": "on", "loans_end_any_time": "on", "no_foreign_limits_in": "eu"}
    g = play_all(o, {"signings-off": dict(options={}, env=env, nations=nations),
                     "signings-on": dict(options=on, env=env, nations=nations),
                     "signings-england": dict(options={"no_foreign_limits_in": "england"}, env=env, nations=nations)})
    # Finland and Ireland have rules only when their leagues are loaded.
    north = play_all(o, {f"signings-north-{w}": dict(options={"loans_end_any_time": w}, env=env, days=1,
                                                     nations=("England", "Finland", "Republic of Ireland")) for w in ("off", "on")})
    far = {n: answers(x.log)[2] for n, x in north.items()}
    a = {n: answers(x.log) for n, x in g.items()}
    lifted = {n: set(LIFTED.findall(x.log)) for n, x in g.items()}
    print(f"     answers: {a}; matches without foreign limits: {lifted}")
    off, new, one = (a[n] for n in ("signings-off", "signings-on", "signings-england"))
    return ends(g) + ends(north) + [
        ("off: Finland and Ireland refuse on some dates; on: on none", all(far["signings-north-off"].get(n) for n in (
            "Finland", "Ireland")) and not any(far["signings-north-on"].values()) and bool(far["signings-north-on"]), far),
        ("off: a Basque club is refused players who are not Basque", bool(off[0]) and off[0][1] > 0, off[0]),
        ("on: the Basque club is refused none for that", bool(new[0]) and new[0][0] > 0 and new[0][1] == 0, new[0]),
        ("off: a loan cannot be ended in one nation or more", 0 in off[1].values(), off[1]),
        ("on: a loan can be ended in all of them", len(new[1]) == len(off[1]) > 0 and set(new[1].values()) == {1}, new[1]),
        ("off: in the year that follows, France, Italy and Germany refuse on some dates", len(off[2]) == len(off[1]) and
         all(off[2].get(n) for n in ("France", "Italy", "Germany")), off[2]),
        ("on: none refuses on any date", len(new[2]) == len(off[2]) > 0 and not any(new[2].values()), new[2]),
        ("off: every match keeps its foreign limits", not lifted["signings-off"], ""),
        ("eu: more than one nation's matches have none", len(lifted["signings-on"]) > 1, lifted["signings-on"]),
        ("england: England's matches alone have none", lifted["signings-england"] == {"England"},
         lifted["signings-england"]),
        ("england: the other two rules stay off", one == off, one),
        ("off: the save has no rules part", "bosman_rules.dat" not in g["signings-off"].parts, ""),
        ("on: the save keeps the rules", "bosman_rules.dat" in g["signings-on"].parts, "")]


SIGN = re.compile(r"sign test (\w+) \d+ most: .* holds (\d+) foreign .*caps foreign (\d+) non-EU (\d+);.*can_sign_player 0x\w+ "
                  r"answers (\d) code (0x\w+)")


def nations(o):
    """No foreign limits in Poland, Portugal, Turkey or the USA: the matches of that nation alone, and a signing by the
    first division club with the most foreign players (RECOMP_TEST_SIGN), with changing rules on."""
    names = {"poland": "Poland", "portugal": "Portugal", "turkey": "Turkey", "usa": "United States"}
    env = {"RECOMP_PATCH_RULES_LOG": "1", "RECOMP_TEST_SIGN": "Poland,Portugal,Turkey"}
    # The computer's leagues are loaded with England's; the USA's season runs in July, the others start in August.
    play_in = ("England", "Poland", "Portugal", "Turkey", "United States")
    g = play_all(o, {f"nations-{w}": dict(options={"no_foreign_limits_in": w, "changing_rules": "on"}, env=env,
                                          nations=play_in, days=max(o["days"], 35)) for w in ("off", *names)})
    lifted = {n: set(LIFTED.findall(x.log)) for n, x in g.items()}
    signs = {n: {m.group(1): m.groups()[1:] for m in SIGN.finditer(x.log)} for n, x in g.items()}
    print(f"     matches without limits: {lifted}; signing by the club with the most foreign players (it holds, its caps, "
          f"the answer, the code): {signs}")
    return ends(g) + [("off: every match keeps its limits", not lifted["nations-off"], "")] + [
        (f"{w}: that nation's matches alone have no limits", len(lifted[f"nations-{w}"]) == 1, lifted[f"nations-{w}"])
        for w in names] + [
        (f"{names[w]}'s club over its cap may sign one more foreign player under {w} alone",
         all(signs[n].get(names[w], [""] * 5)[3] == ("1" if n == f"nations-{w}" else "0") for n in signs),
         {n: x.get(names[w]) for n, x in signs.items()}) for w in ("poland", "turkey")]


def manager(o):
    env = {"RECOMP_PATCH_RULES_LOG": "1"}
    g = play_all(o, {"manager-off": dict(options={}, env=env), "manager-on": dict(options={"manager_potential_200": "on"},
                                                                                 env=env)})
    p = {n: re.findall(r"patch rules: manager potential (\d+)", x.log) for n, x in g.items()}
    return ends(g) + [("off: the original's number", len(p["manager-off"]) == 1 and p["manager-off"] != ["200"], p),
                      ("on: 200", p["manager-on"] == ["200"], p["manager-on"])]


# Test Smoke at Arsenal: the menu, the squad, Tactics; then the screen's Tactics menu (Load, Load Preset).
TACTICS = ["2500 click 45 165", "4000 click 150 156 | 199 203", "wait screen:0x454900", "1500 click 169 527",
           "wait screen:0x899ea0", "2500 dump {d}/tactics.bmp",
           "3000 click 172 90", "5000 dump {d}/menu.bmp", "6000 quit"]


def tactics(o):
    """Restricted tactics: the screen, off and on. The texts it draws: RECOMP_COLOUR_LOG=1."""
    def one(value):
        work = os.path.join(o["work"], f"tactics-{value}")
        user = os.path.join(work, "user")
        os.makedirs(user)
        fixtures.write_settings(user, "classic", [("changing_rules", "off"), ("sound", "off"), ("restricted_tactics", value)])
        steps = rrc.league_steps(["England"], [])
        steps = [x for x in steps[:steps.index("wait first-news") + 1] if "dump" not in x] + TACTICS
        r, took = fixtures.run(o["program"], o["game"], "classic", user, smoke_run.scaled_steps("classic", work, steps),
                               {"RECOMP_SCREEN_LOG": "1"}, 300)
        with open(os.path.join(work, "stderr.txt"), "w") as f:
            f.write(r.stderr)
        return r.returncode, [open(p, "rb").read() if os.path.exists(p) else b""
                              for p in (os.path.join(work, x) for x in ("tactics.bmp", "menu.bmp"))]
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        (c0, off), (c1, on), (c2, places) = pool.map(one, ("off", "on", "positions_only"))
    diff = lambda a, b: [sum(x != y for x, y in zip(p, q)) for p, q in zip(a, b)]  # noqa: E731
    changed, moved, loads = diff(off, on), diff(off, places), diff(on, places)
    return [("the six screens are drawn", c0 == c1 == c2 == 0 and len({len(x) for x in off + on + places}) == 1 and
             len(off[0]) > 100000, (c0, c1, c2)),
            ("restricted: With Ball and Without Ball are grey", changed[0] > 2000, changed[0]),
            ("restricted: the Tactics menu is shorter", changed[1] > changed[0] + 2000, changed[1]),
            ("positions_only: With Ball and Without Ball are grey", moved[0] > 2000, moved[0]),
            ("positions_only: the Tactics menu has all its items, Load and the presets too", moved[1] <= moved[0] and
             loads[1] > loads[0] + 2000, (moved, loads))]


SIDE = re.compile(r"tactic positions of a side: (\d+) slots had moved, (\d+) in the match, the lookup (\w+), the rest (\w+)")


def positions(o):
    """Restricted tactics, positions_only: the sides of the matches of computer managers play without the With Ball and
    Without Ball positions of their tactics, and keep the rest of the tactic. off and on: the match engine is the
    original's, so the two games have the same matches."""
    env = {"RECOMP_PATCH_RULES_LOG": "1", "RECOMP_MATCH_SUBS_LOG": "1"}
    g = play_all(o, {f"positions-{w}": dict(options={"restricted_tactics": w}, env=env) for w in ("off", "on", "positions_only")})
    rows = {n: [(int(a), int(b), c, d) for a, b, c, d in SIDE.findall(x.log)] for n, x in g.items()}
    new = rows["positions-positions_only"]
    print(f"     sides logged: {len(new)}; by the slots that had moved: {sorted(collections.Counter(r[0] for r in new).items())}")
    a, b, c = (g[f"positions-{w}"].parts for w in ("off", "on", "positions_only"))
    differ = sorted(k for k in {*a, *b} if a.get(k) != b.get(k))
    return ends(g) + [
        ("off and on: no tactic is changed", not rows["positions-off"] and not rows["positions-on"], ""),
        ("off and on: the same save but for the rule itself", differ == ["bosman_rules.dat"], differ[:5]),
        ("positions_only: many sides had moved slots", sum(r[0] > 0 for r in new) > 50, len(new)),
        ("positions_only: none has one in the match", bool(new) and not any(r[1] for r in new), ""),
        ("positions_only: only what the match reads of the positions changed", all(r[3] == "kept" for r in new) and
         # The lookup has cells of 3 x 3 steps (0x5b7160), so one slot moved by a step can give the same one.
         all(r[2] == ("changed" if r[0] else "kept") or r[0] == 1 for r in new), collections.Counter((r[0] > 0, *r[2:]) for r in new)),
        ("positions_only: other matches than with off", a.get("fixture.dat") != c.get("fixture.dat") or
         sum(a.get(k) != c.get(k) for k in a) > 3, ""),
        ("positions_only: the save keeps the rule", "bosman_rules.dat" in c, "")]


def marking(o):
    env = {"RECOMP_PATCH_RULES_LOG": "1"}
    g = play_all(o, {f"marking-{w}": dict(options={"marking_limit": w}, env=env) for w in ("off", "100", "75")})
    rows = {n: [(int(a), int(b)) for a, b in re.findall(r"patch rules: marking (-?\d+) stored as (-?\d+)", x.log)]
            for n, x in g.items()}
    print("     " + "; ".join(f"{n}: {len(r)} over 75, the first {r[:4]}" for n, r in rows.items()))
    return ends(g) + [
        ("off: the original's byte", bool(rows["marking-off"]) and
         all(b == (a & 255) - (256 if a & 128 else 0) for a, b in rows["marking-off"]), ""),
        ("100: nothing over 100", bool(rows["marking-100"]) and all(b == min(a, 100) for a, b in rows["marking-100"]), ""),
        ("75: nothing over 75", bool(rows["marking-75"]) and all(b == 75 for a, b in rows["marking-75"]), "")]


ALL_ON = {"substitutes": "9_5", "european_squad_30": "on", "bigger_national_squads": "on", "basque_clubs_any_player": "on",
          "no_foreign_limits_in": "eu", "loans_end_any_time": "on", "restricted_tactics": "on",
          "manager_potential_200": "on", "marking_limit": "100"}


def locked(o):
    """Early access: a rule that is locked for this player runs at its default, whatever settings.txt says."""
    g = play_all(o, {"locked": dict(options={"substitutes": "9_5", "marking_limit": "75", "restricted_tactics": "positions_only"},
                                    days=3, env={"RECOMP_TEST_OPTION_LOCK": "substitutes,marking_limit,restricted_tactics:2"})})
    return ends(g) + [("locked: a new game has no rules part", "bosman_rules.dat" not in g["locked"].parts, "")]


def before(o):
    """A game started before these rules (--before <program>: a build of main without them) with the three older rules
    that share code with them on: this build plays it as that one does, byte for byte."""
    if not o["before"]:
        return [("--before <program> is given", False, "")]
    on = {"no_foreign_limits": "on", "manager_potential_grows": "on", "creativity_marking_fix": "on"}
    old = dict(o, program=o["before"])
    made = play(old, "before-make", on, days=3)
    save = os.path.join(o["work"], "before-make", "user", smoke_run.SAVE_NAME)
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        a, b = pool.map(lambda x: play(x[0], x[1], {}, save=save, days=20), ((old, "before-old"), (o, "before-new")))
    kept = set(re.findall(r"loaded game: rule option (\w+) = on", b.log))
    differ = [k for k in {*a.parts, *b.parts} if a.parts.get(k) != b.parts.get(k)]
    return ends({"before-make": made, "before-old": a, "before-new": b}) + [
        ("the old game keeps its three rules", kept == set(on), kept),
        ("20 days on, both builds write the same save", bool(a.parts) and not differ, differ[:5])]


def older(o):
    """A career with positions_only opened by a build that does not know the value (--before <program>) and then by this
    one again: the older build plays it as off and its save keeps the value. Both careers are saved before a match is played,
    so they are the same game but for the rule."""
    if not o["before"]:
        return [("--before <program> is given", False, "")]
    env, old = {"RECOMP_PATCH_RULES_LOG": "1"}, dict(o, program=o["before"])
    path = lambda n: os.path.join(o["work"], n, "user", smoke_run.SAVE_NAME)  # noqa: E731
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        made = dict(zip(("off", "positions_only"), pool.map(
            lambda w: play(o, f"older-make-{w}", {"restricted_tactics": w}, days=0), ("off", "positions_only"))))
        there = dict(zip(made, pool.map(lambda w: play(old, f"older-there-{w}", {}, save=path(f"older-make-{w}"), days=30), made)))
    back = play(o, "older-back", {}, env=env, save=path("older-there-positions_only"), days=10)
    byte = lambda n: smoke_run.save_files(path(n))["bosman_rules.dat"][0][8 + 53]  # noqa: E731  (its id in rules_list.h)
    a, b = there["off"].parts, there["positions_only"].parts
    differ = sorted(k for k in {*a, *b} if a.get(k) != b.get(k))
    sides = SIDE.findall(back.log)
    return ends({**{f"older-make-{w}": g for w, g in made.items()}, **{f"older-there-{w}": g for w, g in there.items()},
                 "older-back": back}) + [
        ("the older build plays it as off: 30 days on, the same save but for the rule itself", differ == ["bosman_rules.dat"], differ[:5]),
        ("its save keeps the value", byte("older-make-positions_only") == byte("older-there-positions_only") == 2, ""),
        ("this build then has the rule again", "loaded game: rule option restricted_tactics = positions_only" in back.log and
         len(sides) > 50 and not any(int(x[1]) for x in sides), len(sides))]


# The tactics screen, then With Ball and Without Ball (or not), Ok, and Save Game "Seen".
WITH_BALL, WITHOUT_BALL = "3000 click 615 122", "4500 click 725 122"
SAVE_SEEN = ["7000 click 705 573", "10000 click 45 342", "12000 click 140 334"] + [f"{12500 + 50 * i} key 8" for i in range(40)] + [
    "15500 type Seen", "17000 click 705 572", "27000 quit"]


def views(o):
    """The game keeps the last view of the tactics screen in the save. A career with positions_only whose manager left the
    screen on Without Ball in a build that does not know the value (--before <program>) opens it on Overview here (C627)."""
    if not o["before"]:
        return [("--before <program> is given", False, "")]
    save = play(o, "views-make", {"restricted_tactics": "positions_only"}, days=0) and os.path.join(
        o["work"], "views-make", "user", smoke_run.SAVE_NAME)

    def screen(name, program, save, steps):
        work = os.path.join(o["work"], name)
        user = os.path.join(work, "user")
        os.makedirs(user)
        fixtures.write_settings(user, "classic", [("changing_rules", "off"), ("sound", "off")])
        shutil.copyfile(save, os.path.join(user, "old.sav"))
        r, took = fixtures.run(program, o["game"], "classic", user, smoke_run.scaled_steps(
            "classic", work, fixtures.LOAD_STEPS + TACTICS[:-3] + steps), {"RECOMP_SCREEN_LOG": "1"}, 300)
        print(f"     {name}: {took:.0f} s", flush=True)
        with open(os.path.join(work, "stderr.txt"), "w") as f:
            f.write(r.stderr)
        return work

    def one(which):
        there = screen(f"views-there-{which}", o["before"], save, ([WITH_BALL, WITHOUT_BALL] if which == "moved" else []) + SAVE_SEEN)
        seen, out = os.path.join(there, "user", "Seen.sav"), []
        for name, program in (("old", o["before"]), ("new", o["program"])):
            bmp = os.path.join(screen(f"views-{name}-{which}", program, seen, ["2500 dump {d}/tactics.bmp", "3500 quit"])
                               if os.path.exists(seen) else there, "tactics.bmp")
            out.append(open(bmp, "rb").read() if os.path.exists(bmp) else b"")
        return out
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        (old, new), (old_moved, new_moved) = pool.map(one, ("overview", "moved"))
    diff = lambda a, b: sum(x != y for x, y in zip(a, b))  # noqa: E731
    return [("the four screens are drawn", len(old) > 100000 and len({len(x) for x in (old, new, old_moved, new_moved)}) == 1, ""),
            ("the older build opens on the view it was left on", diff(old, old_moved) > 2000, diff(old, old_moved)),
            ("this build opens on Overview, whatever the view was there", bool(new) and new == new_moved, diff(new, new_moved))]


# A loaded game goes on with its holiday at the speed of the machine, so two runs from such a save are two games. These
# steps come back from holiday and go on with Continue Game until the runtime saves: the match is played from that save.
BACK = fixtures.LOAD_STEPS[:fixtures.LOAD_STEPS.index("wait first-news")] + [
    "6500 click 45 165", "wait screen:0x591b70", "1000 click 705 573",          # Return from holiday ? Yes
    "1500 move 400 30", "wait continue"] + [f"{2000 + 350 * i} click 45 120" for i in range(200)] + ["90000 quit"]


# From that save: Assistant > Pick best team, Continue Game to the Premier Division match at Middlesbrough (22.8.01), five
# substitutions by hand at half time, the match to its end.
# again: a player of the pick was injured before the match, so the game says so and wants another pick.
def league_match_steps(again=False):
    drags = []
    for k in range(5):                      # the number box of a substitute (rows 12 to 16) onto one of rows 2 to 6
        a, b, t = 373 + 19.2 * k, 181 + 19.2 * k, 6500 + 1500 * k
        drags += [f"{t} down 127 {a:.0f}", f"{t + 300} move 127 {(a + b) / 2:.0f}", f"{t + 600} move 127 {b:.0f}",
                  f"{t + 900} up 127 {b:.0f}"]
    return fixtures.LOAD_STEPS + [
        "2500 click 45 165", "4000 click 150 156", "wait screen:0x454900",      # Arsenal Squad "1000 click 592 135", "2500 click 540 159",     # Assistant, Pick best team
    ] + [f"{5000 + 350 * i} click 45 120" for i in range(110)] + ([             # Continue Game, through the news too
        "wait screen:0x7260f0 6000", "1000 click 705 573", "wait screen:0x454900", "1000 click 592 135",
        "2500 click 540 159", "5000 click 45 120"] if again else []) + [
        "wait screen:0x475520 6000", "1000 click 590 154", "2500 click 705 573",  # Squad Numbers: Auto, Submit
        "wait screen:0x591b70 5000", "1000 click 705 573",                      # Submit new squad number changes ? Yes
        "wait screen:0x7260f0 6000", "1000 click 705 573", "wait match",        # Proceed to the match ? Yes
        "1000 click 45 254", "wait popup", "1000 click 120 268",                # Commentary Speed, Very Fast
        "wait label:Kick", "1000 click 45 120", "wait label:Re-start 90000",
        "1500 click 45 210", "wait screen:0x899ea0", "1500 dump {d}/tactics.bmp",
        "2000 click 172 90", "4000 dump {d}/menu.bmp", "4500 press escape"] + drags + [
        "15000 dump {d}/subs.bmp", "15500 click 705 573", "wait screen:0x591b70", "1000 click 705 573",
        "wait label:Re-start", "1000 click 45 120", "wait label:Continue 40000",
        # An injury opens the tactics screen: Ok, Resume. At full time the first click hits nothing.
        "1000 click 705 573", "wait label:Resume 3000", "500 click 45 120", "wait label:Continue 60000",
    ] + [f"{1000 + 700 * i} click 45 120" for i in range(120)] + ["100000 quit"]


def match(o):
    """The manager's own league match, played on the match screen with five substitutions tried by hand, from a game with
    each of the rules that touch it. Every one twice: the same save, as smoke_run.py --match asks. With --before the game
    with all rules off is that build's too, byte for byte."""
    rules = {"off": {}, "subs": {"substitutes": "9_5", "no_foreign_limits_in": "england"}, "marking": {"marking_limit": "75"},
             "tactics": {"restricted_tactics": "on"}, "positions": {"restricted_tactics": "positions_only"}}
    made = play_all(o, {f"make-{n}": dict(options=w, days=36) for n, w in rules.items()})
    back = play_all(o, {f"back-{n}": dict(options={"faster_days": "off"}, days=2, steps=BACK, save=os.path.join(
        o["work"], f"make-{n}", "user", smoke_run.SAVE_NAME)) for n in rules})

    def one(name, rule, program, again=False):
        work = os.path.join(o["work"], f"match-{name}")
        user = os.path.join(work, "user")
        shutil.rmtree(work, ignore_errors=True)
        os.makedirs(user)
        fixtures.write_settings(user, "classic", [("changing_rules", "off"), ("sound", "off")])
        shutil.copyfile(os.path.join(o["work"], f"back-{rule}", "user", smoke_run.SAVE_NAME), os.path.join(user, "old.sav"))
        try:
            r, took = fixtures.run(program, o["game"], "classic", user,
                                   smoke_run.scaled_steps("classic", work, league_match_steps(again)),
                                   {"RECOMP_SAVE_AFTER_DAYS": "3", "RECOMP_SCREEN_LOG": "1", "RECOMP_SCRIPT_SOFT_WAIT": "1",
                                    "RECOMP_MATCH_SUBS_LOG": "1", "RECOMP_PATCH_RULES_LOG": "1"}, 420)
        except subprocess.TimeoutExpired as e:
            r, took = subprocess.CompletedProcess([], -1, "", (e.stderr or b"").decode("latin-1")), 420
        with open(os.path.join(work, "stderr.txt"), "w") as f:
            f.write(r.stderr)
        path = os.path.join(user, smoke_run.SAVE_NAME)
        print(f"     {name}: {took:.0f} s", flush=True)
        return Game(r.stderr, r.returncode, path if os.path.exists(path) else None)

    runs = {f"{n}{k}": (n, o["program"]) for n in rules for k in ("", "-again")}
    if o["before"]:
        runs["off-before"] = ("off", o["before"])
    with concurrent.futures.ThreadPoolExecutor(o["jobs"]) as pool:
        def first(rule):
            game = one(rule, rule, o["program"])
            again = "script reached label:Re-start" not in game.log
            return (one(rule, rule, o["program"], True) if again else game), again
        firsts = dict(zip(rules, pool.map(first, rules)))
        g = {n: x for n, (x, _) in firsts.items()}
        rest = [n for n in runs if n not in g]
        g.update(zip(rest, pool.map(lambda n: one(n, *runs[n], firsts[runs[n][0]][1]), rest)))
    # The manager's match ends last of the day's matches of the division. Arsenal is the away club.
    own = {}
    for n, x in g.items():
        full = [m for m in MATCH.finditer(x.log) if m.group(1) == "eng_prm" and m.group(9) == "full"]
        own[n] = [int(v) for v in full[-1].groups()[2:8]] if full else None
    print(f"     allowed, allowed, bench, bench, came on, came on: {own}")

    def shot(name, what):
        path = os.path.join(o["work"], f"match-{name}", f"{what}.bmp")
        return open(path, "rb").read() if os.path.exists(path) else b""
    tabs = sum(x != y for x, y in zip(shot("off", "tactics"), shot("tactics", "tactics")))
    checks = ends(made) + ends(back) + ends(g) + [
        (f"{n}: the match was played to its end on the match screen", "script reached label:Continue" in x.log and
         "script reached label:Re-start" in x.log, "") for n, x in g.items()]
    for n in runs:
        first = n.replace("-again", "").replace("-before", "")
        if n != first:
            differ = [k for k in {*g[n].parts, *g[first].parts} if g[n].parts.get(k) != g[first].parts.get(k)]
            checks.append((f"{n}: the save is the same as {first}", bool(g[n].parts) and not differ, differ[:5]))
    checks += [(f"{n}: 5 on the bench, and the manager's fourth substitution is refused", bool(own[n]) and
                own[n][:4] == [5, 3, 5, 5] and own[n][5] == 3, own[n]) for n in ("off", "marking", "tactics", "positions")]
    checks += [("subs: 9 on the bench and the manager's five substitutions", bool(own["subs"]) and
                own["subs"][:4] == [9, 5, 9, 9] and own["subs"][5] == 5, own["subs"]),
               ("tactics: no With Ball and Without Ball in the match either", tabs > 2000 and len(shot("off", "tactics")) ==
                len(shot("tactics", "tactics")) > 100000, tabs),
               ("positions: the manager's side and his change at half time have none of them", bool(SIDE.search(g["positions"].log)) and
                all(m[1] == "0" for m in SIDE.findall(g["positions"].log)) and
                "tactic positions left out of a change in the match" in g["positions"].log, ""),
               ("marking: nothing over 75 is stored", all(int(b) <= 75 for b in re.findall(
                   r"patch rules: marking -?\d+ stored as (-?\d+)", g["marking"].log)), "")]
    return checks


def old(o):
    """An old game keeps every rule off, whatever settings.txt says: one save of four nations, 65 days on, with every option
    set and with none. The same save, byte for byte."""
    nations = ("England", "France", "Italy", "Spain")
    made = play_all(o, {"old-make": dict(options={}, nations=nations, days=0)})
    save = os.path.join(o["work"], "old-make", "user", smoke_run.SAVE_NAME)
    g = play_all(o, {"old-none": dict(options={}, save=save, days=65), "old-all": dict(options=ALL_ON, save=save, days=65)})
    a, b = g["old-none"].parts, g["old-all"].parts
    differ = [k for k in {*a, *b} if a.get(k) != b.get(k)]
    return ends(made) + ends(g) + [("every option set, none set: the same save", bool(a) and not differ, differ[:5]),
                                   ("the save has no rules part", "bosman_rules.dat" not in b, "")]


def season(o):
    """Every rule on, with changing rules off and on (--days 360: a whole season)."""
    nations = ("England", "France", "Spain")
    g = play_all(o, {f"season-changing-{w}": dict(options=dict(ALL_ON, changing_rules=w), nations=nations)
                     for w in ("off", "on")})
    return ends(g) + [("the saves keep the rules", all("bosman_rules.dat" in x.parts for x in g.values()), "")]


def online(o):
    """An online game: the host's rules hold for every manager, a joiner's own settings for none. The LAN run of
    guest_profile_run.py (a host with Arsenal, a joiner who makes a manager with the second club), once with the rule at
    the host and once at the joiners. Both managers' potential is in the host's log, where the game runs."""
    import guest_profile_run
    import network_run
    original, found = network_run.start, {}
    for who in ("host", "joiners"):
        shots = os.path.join(o["work"], f"online-{who}")
        os.makedirs(shots)

        def start(program, game, work, name, *a, **kw):
            mine = (name == "host") == (who == "host")
            kw["settings"] = list(kw.get("settings") or ()) + ["manager_potential_200 = " + ("on" if mine else "off")]
            a = list(a)
            if len(a) > 3:
                a[3] = dict(a[3] or {}, RECOMP_PATCH_RULES_LOG="1")
            else:
                kw["env_extra"] = dict(kw.get("env_extra") or {}, RECOMP_PATCH_RULES_LOG="1")
            return original(program, game, work, name, *a, **kw)
        network_run.start = start
        try:
            code = guest_profile_run.main(["", o["program"], o["game"], "--shots", shots])
        finally:
            network_run.start = original
        with open(os.path.join(shots, "host-stderr.txt"), errors="replace") as f:
            found[who] = (code, re.findall(r"patch rules: manager potential (\d+)", f.read()))
    print(f"     potentials in the host's game: {found}")
    host, joiners = found["host"], found["joiners"]
    return [("the rule at the host: every manager has 200", len(host[1]) >= 2 and set(host[1]) == {"200"}, host),
            ("the rule at the joiners alone: no manager has it", len(joiners[1]) >= 2 and "200" not in joiners[1], joiners),
            ("both runs pass guest_profile_run.py", host[0] == joiners[0] == 0, "")]


def online_rules(o):
    """Substitutes and Restricted tactics in a LAN game: a joiner opens its tactics screen, leaves, and the host plays 45
    days on holiday. Once with the rules at the host, once at the joiner alone, and once with positions_only at the host."""
    import dropin_run as d
    import network_run as nr
    found = {}
    holiday = [s for s in smoke_run.STEPS[smoke_run.STEPS.index("wait first-news") + 1:] if "dump" not in s and "quit" not in s]
    for name, who, word in (("host", "host", "on"), ("joiner", "joiner", "on"), ("positions", "host", "positions_only")):
        work = os.path.join(o["work"], f"online-rules-{name}")
        os.makedirs(work)
        rules = ["substitutes = 9_5", f"restricted_tactics = {word}"]
        host = d.host_steps(100000)[:-1] + ["8000 click 45 165", "9000 press Escape", "10000 click 45 165"] + holiday[1:] + ["900000 quit"]
        join = d.join_steps(1, nr.lan_address(), quit_ms=10 ** 9)
        cut = next(i for i, s in enumerate(join) if "join1-6-status" in s)
        t = int(join[cut].split()[0])
        join = join[:cut + 1] + [f"{t + 1000} click 705 572"]       # Manager Status: Finish
        t += 90000                                                   # the host's Finish, the first news
        join += [f"{t} click 45 165", f"{t + 5000} click 150 156", f"{t + 10000} click 169 527",
                 f"{t + 14000} dump {{d}}/tactics.bmp", f"{t + 15000} click 172 90", f"{t + 18000} dump {{d}}/menu.bmp",
                 f"{t + 20000} quit"]
        env = {"RECOMP_MATCH_SUBS_LOG": "1", "RECOMP_PATCH_RULES_LOG": "1", "RECOMP_SAVE_AFTER_DAYS": "45"}
        h, he = nr.start(o["program"], o["game"], work, "host", host, work, 1, env, False,
                         settings=rules if who == "host" else ())
        j = None
        try:
            if nr.wait_for(os.path.join(work, "host-stderr.txt"), f"screen {d.STATUS_BUILD}", h, 300):
                j, je = nr.start(o["program"], o["game"], work, "join1", join, work, 1, {}, False,
                                 settings=rules if who == "joiner" else ())
                j.wait(timeout=600)
                je.close()
            h.wait(timeout=1200)
        finally:
            for p in (h, j):
                if p and p.poll() is None:
                    p.kill()
                    p.wait()
            he.close()
        with open(os.path.join(work, "host-stderr.txt"), errors="replace") as f:
            log = f.read()
        shots = [open(p, "rb").read() if os.path.exists(p) else b"" for p in (os.path.join(work, x) for x in ("tactics.bmp", "menu.bmp"))]
        found[name] = (h.returncode, j and j.returncode, match_counts(log), "after 45 game days" in log or "samesave.sav" in log,
                       shots, [x for x in log.splitlines() if "message box" in x], [int(m[1]) for m in SIDE.findall(log)])
        print(f"     rules at the {who} ({word}): {found[name][:4]}", flush=True)
    a, b, c = found["host"], found["joiner"], found["positions"]
    diff = lambda x, y, n: sum(p != q for p, q in zip(x[4][n], y[4][n]))  # noqa: E731
    grey, whole = diff(a, b, 0), all(len(p) == len(b[4][0]) > 100000 for x in (a, b, c) for p in x[4])
    rows = [("every game ends with code 0 and no error box", all(x[0] == x[1] == 0 and x[3] and not x[5] for x in (a, b, c)), ""),
            ("rules at the host: every match has 9 and 5 or more, more than 3 come on", bool(a[2]) and
             all(x[1] == [9] and min(x[2]) >= 5 for x in a[2].values()) and 3 < a[2].get("eng_prm", [0] * 5)[4] <= 5,
             a[2].get("eng_prm")),
            ("rules at the joiner alone: the Premier Division keeps 5 and 3",
             b[2].get("eng_prm", [0] * 5)[1:3] == ([5], [3]), b[2].get("eng_prm")),
            ("the joiner's tactics screen: restricted by the host's rule, not by the joiner's own", whole and grey > 2000, grey),
            ("positions_only at the host: the joiner's With Ball and Without Ball are grey, his Tactics menu keeps Load and the "
             "presets", whole and diff(c, b, 0) > 2000 and diff(c, b, 1) <= diff(c, b, 0) and
             diff(c, a, 1) > diff(c, a, 0) + 2000, [diff(c, x, n) for x in (a, b) for n in (0, 1)]),
            ("positions_only at the host: the matches of the game have no moved positions; with on they are the original's",
             bool(c[6]) and not any(c[6]) and not a[6] and not b[6], len(c[6]))]
    return rows


CHECKS = {"substitutes": substitutes, "squads": squads, "euro-button": euro_button, "signings": signings, "nations": nations, "manager": manager, "marking": marking,
          "tactics": tactics, "positions": positions, "season": season, "locked": locked, "before": before, "older": older, "views": views,
          "old": old, "match": match, "online": online, "online-rules": online_rules}


def main(argv):
    if len(argv) < 4 or (argv[3] != "all" and argv[3] not in CHECKS):
        print(__doc__)
        return 2
    arg = lambda name, default: argv[argv.index(name) + 1] if name in argv else default  # noqa: E731
    save = arg("--save", None)
    keep = arg("--keep", None)
    ok = True
    with tempfile.TemporaryDirectory(prefix="cm0102-patch-rules-") as tmp:
        o = dict(program=os.path.abspath(argv[1]), game=os.path.abspath(argv[2]), work=os.path.abspath(keep or tmp),
                 before=os.path.abspath(arg("--before", "")) if "--before" in argv else None,
                 days=int(arg("--days", 60)), save=os.path.abspath(save) if save else None, jobs=int(arg("--jobs", 3)))
        for name in CHECKS if argv[3] == "all" else [argv[3]]:
            for what, good, detail in CHECKS[name](o):
                print(f"{'ok  ' if good else 'FAIL'} {what}{f': {detail}' if detail else ''}")
                ok &= bool(good)
    print("patch rules: all ok" if ok else "patch rules: FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
