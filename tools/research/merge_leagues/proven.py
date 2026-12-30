#!/usr/bin/env python3
"""proven.py [--check]: writes web/addleaguesmonths.js, the months in which the page may add a nation, from the results of months.py
(docs/research/2026-12-24-add-leagues-by-month.tsv). A month is open for a nation when it was measured and every run of that month
was right; a career that was refused before any run says nothing; a fault of a whole lot ("lot") closes its month for all. Careers of England count for every other nation, and those of
Holland for England. --check: writes nothing, exit code 1 when the file is not what the results give."""
import collections, os, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")
RESULTS = os.path.join(ROOT, "docs", "research", "2026-12-24-add-leagues-by-month.tsv")
OUT = os.path.join(ROOT, "web", "addleaguesmonths.js")


def months(lines):
    """{nation: {year: "......+++..+", January first}} of the lines "career, day, nation or lot, result"; years without an open month left out."""
    rows = [x.rstrip("\n").split("\t") for x in lines if x.strip()]
    broken = {day[:7] for _, day, nation, _ in rows if nation == "lot"}
    runs = collections.defaultdict(list)
    for _, day, nation, result in rows:
        if not result.startswith("refused"): runs[nation, day[:7]].append(result == "ok")
    out = {}
    for (nation, month), right in sorted(runs.items()):
        if nation == "lot" or month in broken or not all(right): continue
        year, m = int(month[:4]), int(month[5:])
        row = out.setdefault(nation, {}).setdefault(year, ["."] * 12); row[m - 1] = "+"
    return {n: {y: "".join(r) for y, r in ys.items()} for n, ys in out.items()}


def text(table):
    head = ("// Made by tools/research/merge_leagues/proven.py from docs/research/2026-12-24-add-leagues-by-month.tsv: do not edit.\n"
            "// The months, January first, in which a nation was added to test careers and every check was right (+). Any other is refused.\n"
            "export const MONTHS = {\n")
    key = lambda n: n if n.isalpha() else f"'{n}'"
    return head + "".join(f"  {key(n)}: {{ " + ", ".join(f"{y}: '{r}'" for y, r in sorted(ys.items())) + " },\n" for n, ys in sorted(table.items())) + "};\n"


if __name__ == "__main__":
    new = text(months(open(RESULTS, encoding="utf-8")))
    if "--check" in sys.argv:
        same = os.path.exists(OUT) and open(OUT, encoding="utf-8").read() == new
        print("ok" if same else "web/addleaguesmonths.js is not what the results give: run proven.py"); sys.exit(not same)
    open(OUT, "w", encoding="utf-8").write(new); print("written", len(new), "bytes")
