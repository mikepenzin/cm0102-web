"""months.py <cm0102_recomp> <game folder> <work folder> <results.tsv> <career nation: England|Holland> <start year>... [--days 1,8,15,31]

Which nations can be added in which month? For each start year: a new game with one nation and changing rules, played on holiday, and
saved around the 22nd of every month (or on --days) to the next June. To each of those saves the other nations' leagues are added in lots, as the page does it, with
every check, and the first load on the engine with the new-game steps (RECOMP_ADD_LEAGUES=1). One line a nation goes into the results at
once: career, day of the save, nation, "ok" or what is wrong. When a nation is at fault the others are measured once more without it. A line for "lot" is
a fault that no single nation could be named for: it counts for all of that lot. What is in the results is not measured again, so a stopped run goes on where it was. The work folder keeps the newest career only."""
import calendar
import datetime
import glob
import os
import re
import shutil
import struct
import subprocess
import sys

import savio

HERE = os.path.dirname(os.path.abspath(__file__))
LOTS = [["Belgium", "Croatia", "Denmark", "Germany", "Greece", "Holland", "Italy", "Northern Ireland", "Poland", "Portugal", "Scotland", "Spain", "Turkey", "Wales"],
        ["France", "Australia", "Argentina"]]
ARGENTINA_TO = 2003                              # later the next Copa Libertadores fails: refused, not measured
TARGET = (22,)                                   # --days 1,8,15,31: these instead, 31 for the last day of any month
HOLLAND = ["--click", "390 320", "--click", "390 430"]          # England off, Holland on, on Select League(s)


def today(save):
    d, y = struct.unpack_from("<hh", savio.Save(save).get("general.dat"), 3944)
    return datetime.date(y, 1, 1) + datetime.timedelta(d)


def next_day(day, days=TARGET):
    """The next of these days of a month. The 22nd alone is at least five days away."""
    y, m = day.year, day.month; gap = 5 if len(days) == 1 else 1
    while True:
        for d in days:
            goal = datetime.date(y, m, min(d, calendar.monthrange(y, m)[1]))
            if (goal - day).days >= gap: return goal
        y, m = (y, m + 1) if m < 12 else (y + 1, 1)


def numbers(save):
    b = bytes(savio.Save(save).get("nation.dat")).replace("Türkiye".encode("latin1"), b"Turkey\0")
    return {b[k + 4:k + 55].split(b"\0")[0].decode("latin1"): k // 290 for k in range(0, len(b), 290)}


def faults(fixtures, others, names):
    """{nation or "lot": what is wrong} from the output of check_fixtures.py and of the other checks; names: {number: nation}."""
    out = {}
    for n, text in re.findall(r"^nation (\d+) today \S+; faults (.*)$", fixtures, re.M): out[names[int(n)]] = "ok" if text.strip() == "none" else text.strip()
    for n in names.values(): out.setdefault(n, "no answer of check_fixtures")
    for text in others:                                                          # a nation that a check names is at fault itself
        for n in re.findall(r"nation (\d+): (?!the same)", text):
            if int(n) in names: out[names[int(n)]] = text
    if others: out["lot"] = "; ".join(others)
    return out


class Run:
    def __init__(self, program, game, work, results, days=TARGET):
        self.days = days
        self.program, self.game, self.work, self.results = os.path.abspath(program), os.path.abspath(game), os.path.abspath(work), os.path.abspath(results)
        os.makedirs(self.work, exist_ok=True)

    def do(self, *cmd, env=None, node=False):
        r = subprocess.run(["node" if node else sys.executable, *map(str, cmd)], cwd=HERE, env=dict(os.environ, RECOMP_TURBO="6", **(env or {})), capture_output=True, text=True, errors="replace")
        return r.returncode, (r.stdout + r.stderr).strip()

    def at(self, name): return os.path.join(self.work, name)

    def done(self):
        try: return {tuple(x.split("\t")[:3]) for x in open(self.results, encoding="utf-8").read().splitlines()}
        except FileNotFoundError: return set()

    def say(self, career, day, found):
        with open(self.results, "a", encoding="utf-8") as f: f.writelines(f"{career}\t{day}\t{n}\t{' '.join(t.split())[:300]}\n" for n, t in found.items())

    def drop(self, new, old):
        """A career of a month is some 25 MB: it goes when the next one stands."""
        if os.path.exists(new) and os.path.getsize(new) and os.path.exists(old): os.remove(old)

    def play(self, save, days, out):
        """The save after so many days, or an error. A save made on holiday goes on by itself: its name says so."""
        code, text = self.do("run.py", self.program, self.game, save, self.at("play"), days, "--stall", 8)
        if code: raise RuntimeError(text.splitlines()[-1] if text else f"code {code}")
        os.replace(self.at("play/samesave.sav"), out)

    def add(self, save, day, names, number):
        """{nation or "lot": result} of one lot added to this save."""
        ids = [number[n] for n in names]; donor = self.at(f"donor-{day.year}-{'-'.join(map(str, ids))}.sav")
        if not os.path.exists(donor):
            code, text = self.do("engine_runs.py", self.program, self.game, "donor", ",".join(map(str, ids)), day.year, "on", donor)
            if code: return {"lot": "donor: " + text[-250:]}
        plain, raised, a, b, new = (self.at(x) for x in ("plain.sav", "raised.sav", "clubs.sav", "people.sav", "new-HOLIDAY.sav"))
        for step in (("add_clubs.py", plain, donor, a, raised, *ids), ("add_people.py", donor, a, b, *ids)):
            code, text = self.do(*step)
            if code: return {"lot": f"{step[0]}: {text[-250:]}"}
        code, text = self.do("add.mjs", b, new, os.path.join(self.game, "Data"), *names, env={"DONOR": donor, "MEASURING": "1"}, node=True)
        if code: return {"lot": "add.mjs: " + next((x for x in text.splitlines() if x.startswith("Error")), text[-250:])}
        code, text = self.do("run.py", self.program, self.game, new, self.at("load"), 0, "--stall", 5, env={"RECOMP_ADD_LEAGUES": "1", "RECOMP_SAVE_MAP": "1"})
        if code: return {"lot": "load: " + (text.splitlines() or ["?"])[-1]}
        loaded, others = self.at("load/samesave.sav"), []
        for step in (("check_people.py", "--career", plain, new), ("check_squads.py", plain, new, loaded), ("check_clubs.py", plain, new, *ids), ("check_lists.py", new), ("check_masking.py", new), ("check_places.py", plain, donor, new),
                     ("check_winners.py", donor, new, *ids), ("check_round.py", new, loaded, donor), ("national_ids.py", plain, plain + ".map", loaded, loaded + ".map"),
                     ("check_divisions.py", loaded, donor, *ids)):
            code, text = self.do(*step)
            if code: others.append(f"{step[0]}: " + " | ".join(x.strip() for x in text.splitlines() if "none" not in x and "the same" not in x)[:250])
        again = self.at("again-HOLIDAY.sav"); shutil.copyfile(loaded, again)             # what no check of its bytes says: that the game loads it again
        code, text = self.do("run.py", self.program, self.game, again, self.at("again"), 0, "--stall", 5)
        if code: others.append("loaded again: " + (text.splitlines() or ["?"])[-1])
        return faults(self.do("check_fixtures.py", new, loaded, donor, *ids)[1], others, dict(zip(ids, names)))

    def year(self, career, year):
        first, end = self.at(f"{career}-{year}.sav"), self.at(f"{career}-{year}.done")
        if os.path.exists(end): return
        if not os.path.exists(first):
            code, text = self.do("make_game.py", self.program, self.game, first, "--set", "changing_rules=on", "--season", year, *([] if career == "England" else HOLLAND), env={} if career == "England" else {"ONE": "1"})
            if code or not os.path.exists(first): raise RuntimeError("make_game: " + text[-250:])
        save, day = first, today(first); number = numbers(first)
        lots = [[n for n in lot if n != career] for lot in (LOTS if career == "England" else [["England"]])]
        kept = sorted(glob.glob(self.at(f"{career}-{year}-*-HOLIDAY.sav")), key=today)      # a stopped run goes on from its newest career
        while day < datetime.date(year + 1, 6, 10):
            if kept: out, kept = kept[-1], []
            else:
                goal = next_day(day, self.days); out = self.at(f"{career}-{year}-{goal:%m%d}-HOLIDAY.sav")
                self.play(save, (goal - day).days, out)
            if save != first: self.drop(out, save)
            save, day, done, ready = out, today(out), self.done(), False
            for lot in lots:
                lot = [n for n in lot if n != "Argentina" or day.year <= ARGENTINA_TO]
                if all((career, str(day), n) in done for n in lot) or (career, str(day), "lot") in done and not any((career, str(day), n) in done for n in lot): continue
                if not ready:
                    code, text = self.do("engine_runs.py", self.program, self.game, "career", save, self.at("plain.sav"), self.at("raised.sav"))
                    if code: self.say(career, day, {"lot": "career: " + text[-250:]}); break
                    ready = True
                no = {n: text for n in lot for code, text in [self.do("refuse.mjs", save, n, env={"MEASURING": "1"}, node=True)] if code}      # by the date alone
                self.say(career, day, {n: "refused: " + t for n, t in no.items()})
                rest = [n for n in lot if n not in no]; found = self.add(save, day, rest, number) if rest else {}
                named = {n for n in rest if found.get(n, "ok") != "ok"}
                if "lot" in found and named and len(named) < len(rest):              # the others once more, without the ones at fault
                    again = self.add(save, day, [n for n in rest if n not in named], number)
                    found = {n: found[n] for n in named} | again
                self.say(career, day, found)
        self.drop(save, first); open(end, "w").close(); os.remove(save)


if __name__ == "__main__":
    days = TARGET
    if "--days" in sys.argv: i = sys.argv.index("--days"); days = tuple(map(int, sys.argv[i + 1].split(","))); del sys.argv[i:i + 2]
    if len(sys.argv) < 7: sys.exit(__doc__)
    run = Run(*sys.argv[1:5], days=days)
    if sys.argv[5] not in ("England", "Holland"): sys.exit(__doc__)
    for y in map(int, sys.argv[6:]):
        try: run.year(sys.argv[5], y)
        except RuntimeError as e: print(sys.argv[5], y, "stopped:", e, flush=True)
