#!/usr/bin/env python3
"""The first load of a career that got leagues of another nation (RECOMP_ADD_LEAGUES=1, src/recomp_rt/win/season_comps.c).

python3 tests/smoke/add_leagues_run.py <cm0102_recomp> <game folder>

A new game of 2014 with every league, saved; then the files of the competitions of Italy, Spain and Greece are
taken out of the save, as in a career that never had them. The load makes these competitions again:
1. without the switch as before: no third group of Italy's third tier, no second group of Greece, no play-off places in Spain;
2. with it: all three, and no fault in the log;
3. with it, on the save that has all its files: nothing is new, and the save is the same as without it;
4. Holland taken out and made again with rubbish in the memory: that save loads."""
import os, shutil, struct, subprocess, sys, tempfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
sys.path[:0] = [os.path.join(ROOT, "tools", "research", "merge_leagues"), os.path.join(ROOT, "tools", "save")]
import engine_runs as er
import savfile, savio

prog, game = sys.argv[1:3]
bad = 0
COMP, COMP_NATION = 0x6b, 0x5d

def check(what, ok, detail=""):
    global bad
    bad += not ok
    print("ok  " if ok else "FAIL", what, detail)

def other(name):
    """The name with another number: a file of a merged part keeps the form of its part's name (save_parts.c)."""
    a, _, b = name.rpartition("_")
    return a + "_9" + b

def without(path, nations, out):
    """The save with the files of these nations' competitions under names that the game does not look for."""
    s = savio.Save(path)
    b = bytes(s.get("club_comp.dat")) + bytes(s.get("nation_comp.dat"))         # the second holds the engine's own new records too
    ids = {struct.unpack_from("<i", b, k)[0] for k in range(0, len(b), COMP) if struct.unpack_from("<i", b, k + COMP_NATION)[0] in nations}
    gone = [m for m in s.members if m.name.endswith(".tmp") and m.name[:-4].rpartition("_")[2].isdigit() and int(m.name[:-4].rpartition("_")[2]) in ids]
    names = {m.name for m in gone}
    for holder in {m.merged_in for m in gone if m.merged_in}:
        s.put(holder, savfile.merge([(other(x.name) if x.name in names else x.name, s.read_member(x.name)) for x in s.members if x.merged_in == holder]))
    s.save(out)
    blob = open(out, "rb").read()
    for m in gone:
        if not m.merged_in:
            old, new = m.name.encode("latin-1") + b"\0", other(m.name).encode("latin-1") + b"\0"
            at = blob.index(old, 12 + m.index * savfile.ENTRY_SIZE, 12 + (m.index + 1) * savfile.ENTRY_SIZE)
            blob = blob[:at] + new + blob[at + len(new):]
    open(out, "wb").write(blob)
    return len(gone)

def load(save, env):
    user, log = er.run(prog, game, er.OPEN + er.LOAD, {"RECOMP_SAVE_AFTER_DAYS": "0", **env}, save=save)
    out = os.path.join(user, "samesave.sav")
    data = open(out, "rb").read() if os.path.exists(out) else b""
    shutil.rmtree(os.path.dirname(user))
    return data, log

NEW = ("new competition ita_ser_c2a made", "new competition gre_second made", "ladder: spa_second 2014: places")
work = tempfile.mkdtemp(prefix="add-leagues-")
full, bare = os.path.join(work, "full.sav"), os.path.join(work, "bare.sav")
subprocess.run([sys.executable, os.path.join(ROOT, "tools", "research", "merge_leagues", "make_game.py"), prog, game, full, "--click", "592 155",
                "--set", "changing_rules=on", "--season", "2014"], env=dict(os.environ, START="217 285"), check=True)
n = without(full, {95, 172, 76}, bare)
check("the files of the three nations are out", n >= 9, str(n))
data, log = load(bare, {})
check("without the switch the load leaves the steps out", data and not any(x in log for x in NEW))
data, log = load(bare, {"RECOMP_ADD_LEAGUES": "1"})
for x in NEW: check(x, data and x in log)
check("the engine names no fault", not er.log_faults(log), "; ".join(er.log_faults(log))[:300])
one, _ = load(full, {})
two, log = load(full, {"RECOMP_ADD_LEAGUES": "1"})
check("a save with all its files: nothing new", "is new in this career" not in log)
check("and the same save", one and one == two)
m = without(full, {84}, bare)                                   # the count of the Dutch Cup, which its constructor leaves unset
check("the files of Holland are out", m >= 3, str(m))
data, log = load(bare, {"RECOMP_ADD_LEAGUES": "1", "RECOMP_TEST_COMP_BLOCKS": "187"})
again = os.path.join(work, "again.sav"); open(again, "wb").write(data)
for test in ({}, {"RECOMP_TEST_COMP_BLOCKS": "187"}):
    back, log = load(again, test)
    check("the save with a cup that waits for next season loads again" + (", whatever the memory held" if test else ""), back, log[-200:] if not back else "")
print("FAILED" if bad else "all ok")
shutil.rmtree(work)
sys.exit(bool(bad))
