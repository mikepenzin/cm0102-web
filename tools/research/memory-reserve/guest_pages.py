"""Native (Linux, root for pagemap): a new game, the Player & Staff Search (full_player_search on), then holiday for n days;
samples the guest memory's touched 4 KB pages per region every 10 s from /proc/<pid>/pagemap (memory-reserve.md, section 2).
Usage: guest_pages.py <program> <game> <days> <out> [all]"""
import sys, os, subprocess, time, struct, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "tests", "smoke")); sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "tests", "fixtures"))
import smoke_run as s, fixtures
prog, game, days, out = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
allg = len(sys.argv) > 5
steps = [x for x in s.STEPS if "dump" not in x and "quit" not in x]
if allg:
    k = steps.index("2500 click 705 572"); steps[k:k + 1] = fixtures.ALL_LEAGUES
    k = steps.index("1000 click 155 163"); steps[k:k + 3] = fixtures.ALL_TEAM
    steps = [x + " 1500000" if x in ("wait typing", "wait first-news") else x for x in steps]
k = steps.index("wait first-news" + (" 1500000" if allg else "")) + 1
steps[k:k] = [s.SEARCH_STEPS[0], s.SEARCH_STEPS[1], "1000 click 190 302 | 239 349", s.SEARCH_STEPS[3]] + ["30000 click 359 573", "wait screen:0x7881e0"]
steps = s.scaled_steps("widescreen", out, s.without_intro_click(steps) + ["99000000 quit"])
user, home = os.path.join(out, "user"), os.path.join(out, "home"); os.makedirs(user); os.makedirs(home)
open(os.path.join(user, "settings.txt"), "w").write("display = widescreen\nfaster_days = on\ndatabase = 3.9.68\nfull_player_search = on\n" + ("changing_rules = on\n" if allg else "changing_rules = off\n"))
env = dict(os.environ, HOME=home, SDL_VIDEODRIVER="dummy", SDL_AUDIODRIVER="dummy", RECOMP_NO_BOX="1", RECOMP_USER_DIR=user,
           RECOMP_FIXED_CLOCK="1", RECOMP_SAVE_AFTER_DAYS=days, RECOMP_SCRIPT="; ".join(steps))
p = subprocess.Popen([prog, "--game", game, "-seed", "1"], env=env, stdout=subprocess.DEVNULL, stderr=open(os.path.join(out, "stderr.txt"), "w"))
R = [("image", 0, 0x10000000), ("stack", 0x10000000, 0x11000000), ("host gap", 0x11000000, 0x50000000), ("zone", 0x50000000, 0x60000000),
     ("static", 0x60000000, 0x62000000), ("gap", 0x62000000, 0x70000000), ("heap", 0x70000000, 0x100000000)]
samples = []; t0 = time.time()
def sample():
    base = None
    for line in open(f"/proc/{p.pid}/maps"):
        a, b = [int(x, 16) for x in line.split()[0].split("-")]
        if b - a == (1 << 32) + 0x10000: base = a
    if base is None: return None
    res = {}; top = 0
    with open(f"/proc/{p.pid}/pagemap", "rb") as pm:
        for name, lo, hi in R:
            pm.seek((base + lo) // 4096 * 8); data = pm.read((hi - lo) // 4096 * 8)
            n = 0
            for i in range(0, len(data), 8):
                if data[i + 7] & 0x80 or data[i + 7] & 0x40:   # present or swapped
                    n += 1
                    if name == "heap": top = lo + (i // 8 + 1) * 4096
            res[name] = round(n * 4096 / 1048576, 1)
    res["heap_top_touched"] = hex(top)
    return res
while p.poll() is None:
    time.sleep(10)
    try:
        r = sample()
        if r: r["t"] = round(time.time() - t0); samples.append(r); print(json.dumps(r), flush=True)
    except Exception as e: print("sample", e, flush=True)
json.dump(samples, open(os.path.join(out, "samples.json"), "w"))
print("exit", p.returncode, os.path.exists(os.path.join(user, s.SAVE_NAME)))
