"""Which code of the original writes a team's number into a save: one table for all 715 calls of fwrite (0x945ce6) and zwrite
(0x932e10), docs/research/2026-12-23-add-leagues-numbers.md.

A save's map (savemap.py) says which call wrote which bytes. A call is named by the address after it. NUMBERS has the calls whose
rows hold a team as a plain number: the game does not turn it into a pointer at a load, so a save with moved ids (engine option of
the raised save) does not show it. save_sites.txt has every other call: `none`, or `pointer` (a raised save shows those). A call in
neither is refused: nothing is guessed.

A number moves only when it is a national team's (from the count of clubs on), so a column that can only be a club is here too."""
import fnmatch
import os
import struct
import sys

I = lambda b, o: struct.unpack_from("<i", b, o)[0]
# A match kept as a record (31 bytes, 0x448110: two teams at +0x11 and +0x15) stands in a club's records at these places, and in the
# records by age (63 bytes, 0x4a1fb0) at +0x20 of each; the last two are the other club of a fee record (41 bytes, 0x448550: +28).
CLUB_RECORDS = [35, 39, 70, 74, 105, 109, 142, 146, 173, 177, 204, 208, 235, 239, 266, 270, 456, 460, 684, 688, 747, 751, 815, 856]
COMP_RECORDS = [1, 15, 23, 31, 58, 62, 93, 97, 134, 138, 165, 169, 199, 223, 247, 271, 300, 348, 352, 387, 422, 453, 485, 540, 544,
                603, 607]
TEAM_OF_THE_YEAR = [16 + 25 * k for k in range(18)]          # 0x8b0199: +0x5e of the object, its rows from +0x4e
# News items (223 bytes: type, flag, 50 slots from +5): {type: slots}, from the items of 333 saves. In some other kinds one slot
# means a team or something else; those are not here, so an old item of theirs can name another national team (its text only).
NEWS = {0x1: (7, 8), 0x10: (0, 5, 6), 0x1d: (0, 7, 8), 0x20: (4,), 0x21: (4,), 0x24: (6, 7), 0x25: (1, 10), 0x2c: range(7, 15),
        0x3e8: (0, 8, 9), 0x3e9: (8, 9, 15, 16, 17), 0x7d0: (6, 9, 10, 11), 0x7d1: (7,), 0x7d2: (30, 31, 34), 0xbd9: (1,),
        0xbdd: (4, 31, 42), 0xbdf: (4, 21), 0x138c: (7, 28), 0x1770: (5,), 0x1787: (5,)}


def news(row): return [5 + 4 * j for j in NEWS.get(I(row, 0), ())]


def staff_history(row):
    """0x86e0b0 reads a row by its kind (+12): the team at +8, a national side at +13 of a kind 6, the two teams of a final."""
    return [8] + {6: [13], 3: [25, 29], 7: [29, 33]}.get(row[12], [])


# {address after the call: (bytes of a row, columns or a function of the row, what)}
NUMBERS = {
    0x452220: (907, CLUB_RECORDS, "club records, this season"), 0x4523c2: (907, CLUB_RECORDS, "club records, all time"),
    0x4ac681: (118, [0], "competition: season's teams"), 0x4ac814: (45, [8], "competition: season's players"),
    0x4ac921: (617, COMP_RECORDS, "competition: records of the season"),
    0x4ac9aa: (617, COMP_RECORDS, "competition: records of all time"), 0x4ace12: (28, [0], "competition: runs carried over"),
    0x57c5e9: (5, [0], "European finals: seeds"), 0x92f169: (5, [0], "World Cup: seeds"),
    0x5804d6: (79, [12, 16], "European qualifying: kept results"), 0x91af59: (79, [12, 16], "World Cup qualifying: kept results"),
    0x5ac1ac: (79, [12, 16], "fixtures"), 0x5ac1ec: (79, [12, 16], "fixtures"), 0x5ac22d: (79, [12, 16], "fixtures"),
    0x5af51e: (15, [7, 11], "ties whose legs are looked at again (0x5ab6a5)"),
    0x62b456: (48, [18, 22], "injuries: the match (0x631dcd, 0x631de1)"), 0x62b5d3: (17, [9], "illnesses: the club (0x62e98d)"),
    0x68ebc2: (38, [14], "board: vacancies"), 0x68ecc7: (6, [2], "board: departures (0x69b650)"),
    0x68eed1: (4, [0], "board: ultimatums"), 0x72af94: (12, [0, 4], "match stats, this season"),
    0x59b427: (359, [8], "finances: the row's own team"), 0x82e99d: (4, [0], "all teams, the best reputation first"),
    0x72b779: (23, [12], "media"), 0x72b6e2: (25, [4], "media: outbursts (0x733a60)"),
    0x776d60: (18, [0], "national teams: qualified"), 0x787dd8: (223, news, "news, slots by kind"),
    0x87004b: (210, [74, 94, 114], "managers: spells (0x86fc5f, 0x869c5b, 0x869bdd)"),
    0x8af8dd: (517, TEAM_OF_THE_YEAR, "team of the year"),
    0x417794: (14, [4], "award shortlists (0x4178a0)"), 0x8be22e: (80, [4], "contracts of transfers to come"),
    0x418e3b: (17, [4], "absences"), 0x4dc54f: (80, [4], "contracts"), 0x4dc718: (111, [4], "contract offers"),
    0x4dc7f2: (111, [4], "contract offers"), 0x4dc4a7: (21, [8], "contract talks (0x4ca191)"),
    0x5c976a: (20, [8, 12, 16], "friendlies asked for"), 0x7ad91f: (26, [4], "retirements"),
    0x83b3df: (8, [4], "shortlists"), 0x84c737: (68, range(4, 68, 4), "simulated leagues"),
    0x8bdab5: (37, [16, 20], "past transfers"), 0x8bdc8a: (13, [4, 8], "sell-on clauses"), 0x8bdd42: (13, [1, 5], "fee instalments"),
    0x8bddf0: (13, [9], "appearance money"), 0x8bde9e: (13, [9], "international appearance money"),
    0x7b26a9: (4, [0], "scouts: the club to watch (0x7b3e20)"),
    0x7b2b6e: (20904, [0] + [4 + 418 * p + 41 * k + 10 for p in range(50) for k in range(10)],
               "scouts: the report on it, and the other team of each match (0x7bd322, 0x7bd5f3)"),
    0x8e5b4d: (65, [8], "transfer offers"), 0x569d0e: (17, [4], "disputes (0x56a030)"), 0x7f81b8: (17, [0], "scout requests"),
}
# The other team of a scouted match stands there with a minus when the match is of one kind (0x7bd5eb).
NEGATIVE = {0x7b2b6e}
# Parts packed from a file of the temp folder that the save did not write: {pattern: (start, row, columns)}; None: no team in it.
# A list kept in a file (FILE_LLIST, 0x58e280) has the row as in the save and the place of the next one, 4 bytes, after it.
PARTS = {
    "comp records history.tmp": (0, 623, [c + 2 for c in COMP_RECORDS]),
    "club records history.tmp": (0, 913, [c + 2 for c in CLUB_RECORDS]),
    "past_team_awards.tmp": (0, 521, TEAM_OF_THE_YEAR), "past_year_awards.tmp": (0, 78, [22, 46, 70]),
    "match_stats_matches.tmp": (0, 3450, [0, 4]), "staff history.tmp": (0, 57, staff_history),
    "injury_history.tmp": (0, 48, [18, 22]), "fixtures_*.tmp": (4, 79, [12, 16]), "transfers_*.tmp": (0, 37, [16, 20]),
    "club league history.tmp": None, "club cup history.tmp": None, "club history.tmp": None, "ban_history.tmp": None,
    "player stats history.tmp": None, "human events*.tmp": None, "computer events*.tmp": None, "bosman_season.dat": None,
    "bosman_rules.dat": None, "bosman_marks.dat": None, "bosman_player_log.dat": None,         # our own parts (season.c add_parts): no national team in them
    "bosman_real_players.dat": None, "bosman_squads.dat": None,
    "bosman_teams.dat": None,             # the squad selection presets: a national side is there by its place among them (presets_store.h)
    "*.lng": None, "Friendly Cup_*.tmp": None, "Friendly League_*.tmp": None,
}


def none():
    """{address after the call: `none` or `pointer`} of save_sites.txt."""
    out = {}
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "save_sites.txt")) as f:
        for line in f:
            if line.strip() and line[0] != "#":
                a = line.split(None, 2)
                out[int(a[0], 16)] = a[1]
    return out


def part(name):
    for pattern, how in PARTS.items():
        if fnmatch.fnmatchcase(name, pattern): return True, how
    return False, None


def document():
    """The list of docs/research/2026-12-23-add-leagues-numbers.md: python3 save_sites.py."""
    rows = []
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "save_sites.txt")) as f:
        for line in f:
            if line[0] != "#": a = line.strip().split(None, 2); fn, _, why = a[2].partition(": "); rows.append((int(a[0], 16), a[1], fn, why))
    print("| Address | Bytes a row | A team as a plain number at | What |\n|---|---|---|---|")
    for site, (size, cols, what) in sorted(NUMBERS.items()):
        at = "by the row's kind" if callable(cols) else ", ".join(f"+{c}" for c in cols[:30]) + (f" and so on, {len(cols)} in all" if len(cols) > 30 else "")
        print(f"| {site:#x} | {size} | {at} | {what} |")
    print("\n| Part that a save copies from a file | Bytes a row, from | A team as a plain number at |\n|---|---|---|")
    for name, how in PARTS.items():
        at = "none" if how is None else "by the row's kind" if callable(how[2]) else ", ".join(f"+{c}" for c in how[2])
        print(f"| {name} | {'' if how is None else f'{how[1]}, {how[0]}'} | {at} |")
    for kind, title in (("pointer", "A team as a pointer"), ("none", "No team"), ("other", "Not a part of a save")):
        print(f"\n{title}:\n\n| Address | Function | Why |\n|---|---|---|")
        for site, k, fn, why in rows:
            if k == kind: print(f"| {site:#x} | {fn} | {why} |")


def page():
    """web/leaguessites.js: the same tables for the page."""
    fn = {news: "'news'", staff_history: "'history'"}
    cols = lambda c: fn[c] if callable(c) else "[" + ", ".join(map(str, c)) + "]"
    kinds = none(); hexes = lambda k: ", ".join(f"{x:#x}" for x in sorted(kinds) if kinds[x] == k)
    return "\n".join([
        "// Made by tools/research/merge_leagues/save_sites.py --page > web/leaguessites.js: do not edit. What each table is, and where it comes",
        "// from, stands there.",
        "export const NUMBERS = new Map([", *(f"  [{s:#x}, [{size}, {cols(c)}]]," for s, (size, c, _) in sorted(NUMBERS.items())), "]);",
        f"export const NEGATIVE = new Set([{', '.join(map(hex, sorted(NEGATIVE)))}]);",
        "export const NEWS = {" + ", ".join(f"{k:#x}: [{', '.join(map(str, v))}]" for k, v in NEWS.items()) + "};",
        "export const PARTS = [", *(f"  ['{n}', {'null' if h is None else f'[{h[0]}, {h[1]}, {cols(h[2])}]'}]," for n, h in PARTS.items()), "];",
        f"export const NONE = new Set([{hexes('none')}]);", f"export const POINTER = new Set([{hexes('pointer')}]);", ""])


if __name__ == "__main__":
    if sys.argv[1:] == ["--page"]: sys.stdout.write(page())
    else: document()
