#!/usr/bin/env python3
"""Makes the names of the clubs of the season lists (src/recomp_rt/win/season_club_names_table.c).

Usage:
    python3 -I tools/seasons/make_club_names.py            write the table
    python3 -I tools/seasons/make_club_names.py --check    exit 1 when the table is not that of its sources

A season list (make_clubs.py) names a club as the database of its own season does. A new game that starts in that
season with the data of another year can hold the club under another name: "Zenith St. Petersburg" of the 2004 list is
"Zenit St. Petersburg" in the data from September 2008. The table gives each club of a list the names that it has:
    - in the lists of the other seasons, by its real name;
    - in cup_field_same.tsv and club_names_same.tsv (nation, the names of one club with " | " between them; read by
      hand). A name of a row that is itself the real name of a list brings the names of that list.
club_names_not.tsv takes out a name that is another club (nation, real name in the lists, name, why). A name that
another club has in a season in which both are in the lists of the nation is taken out too.
season_clubs.c reads the table last, for a listed club that it finds in no other way.
"""
import collections
import csv
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parents[1] / "src/recomp_rt/win/season_club_names_table.c"
sys.path.insert(0, str(HERE))
import make_clubs  # noqa: E402

# The first word of the names of a nation's divisions.
WORDS = {"Argentina": "Argentine", "Australia": "Australian", "Belgium": "Belgian", "Brazil": "Brazilian",
         "Croatia": "Croatian", "Denmark": "Danish", "England": "English", "Finland": "Finnish", "France": "French",
         "Germany": "German", "Greece": "Greek", "Holland": "Dutch", "Italy": "Italian", "Japan": "Japanese",
         "Northern Ireland": "Northern", "Norway": "Norwegian", "Poland": "Polish", "Portugal": "Portuguese",
         "Republic of Ireland": "Irish", "Russia": "Russian", "South Korea": "Korean", "Spain": "Spanish",
         "Sweden": "Swedish", "Turkey": "Turkish", "United States": "American", "Wales": "Welsh"}


def fail(text):
    raise SystemExit("make_club_names.py: " + text)


def rows(name):
    with open(HERE / name, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE))


def literal(raw):
    return '"' + "".join("\\%03o" % b if b < 32 or b > 126 or chr(b) in '"\\?' else chr(b) for b in raw) + '"'


def names():
    """{(word, real name): the names}"""
    lists = make_clubs.build()[0]
    data = collections.defaultdict(set)                                 # (word, real) -> its names in the lists
    seasons = collections.defaultdict(set)                              # (word, real) -> its seasons
    holder = collections.defaultdict(set)                               # (season, word, name) -> the real names
    for season, division, _, club, real in lists:
        word = division.split()[0]
        if word not in WORDS.values():
            fail(f"{division}: no nation for its first word")
        data[word, real].add(club)
        seasons[word, real].add(season)
        holder[season, word, club].add(real)
    same = collections.defaultdict(set)
    for file in ("cup_field_same.tsv", "club_names_same.tsv"):
        for r in rows(file):
            group = {make_clubs.plain(n.replace("\\t", "\t")) for n in r["names"].split(" | ")}
            if file == "club_names_same.tsv" and not any((WORDS[r["nation"]], n) in data for n in group):
                fail(f"{file}: {r['names']}: no list has one of these as a real name")
            for n in group:
                same[WORDS[r["nation"]], n] |= group
    out, apart = {}, []
    for (word, real), own in data.items():
        found = own | {real}
        for n in list(found):
            for other in same.get((word, n), ()):
                found |= {other} | data.get((word, other), set())
        for n in sorted(found - {real}):
            both = [s for s in seasons[word, real] if holder.get((s, word, n), {real}) - {real}]
            if both:
                found.discard(n)
                apart.append((word, real, n, min(both)))
        out[word, real] = found
    for r in rows("club_names_not.tsv"):
        key = WORDS[r["nation"]], make_clubs.plain(r["club"])
        name = make_clubs.plain(r["name"])
        if name not in out.get(key, ()) or not r["why"]:
            fail(f"club_names_not.tsv: {r['club']} does not have the name {r['name']}, or the row has no reason")
        out[key].discard(name)
    return {k: v for k, v in out.items() if v != {k[1]}}, apart


def text():
    table, _ = names()
    out = ["/* Made by tools/seasons/make_club_names.py from the season lists, cup_field_same.tsv, club_names_same.tsv and",
           " * club_names_not.tsv. Do not edit. */", '#include "season_clubs.h"', "",
           "const SeasonClubNames season_club_names[] = {"]
    for (word, real), found in sorted(table.items(), key=lambda x: (x[0][0], make_clubs.game_bytes(x[0][1]))):
        raw = b"\t".join(sorted(make_clubs.game_bytes(n) for n in found if "\t" not in n and len(n) <= make_clubs.LIMIT))
        out.append('    {"%s", %s, %s},' % (word, literal(make_clubs.game_bytes(real)), literal(raw)))
    out += ["};", "const int season_club_names_count = (int)(sizeof season_club_names / sizeof season_club_names[0]);", ""]
    return "\n".join(out)


def main():
    made = text()
    if "--check" in sys.argv[1:]:
        if not OUT.exists() or OUT.read_text(encoding="ascii") != made:
            fail(f"{OUT.name} is not the file of its sources: run make_club_names.py")
        return
    OUT.write_text(made, encoding="ascii")
    for word, real, name, season in names()[1]:
        print(f"{word}: {real} is not {name}: both are in the lists of {season}")


main()
