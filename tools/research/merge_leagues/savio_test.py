#!/usr/bin/env python3
"""python3 savio_test.py: the clubs and grounds that the season rules add after the database's rows."""
import os
import re
import struct
import unittest
from savio import RENAMED, Names, founded_elsewhere, add_names, club_numbers, countries, lent, lost_loans, lost_winners, new_news, renumber, same_people, seat, short_squads, to_register, unseated

HERE = os.path.dirname(os.path.abspath(__file__))
DB = [f"club {i}" for i in range(60)]

class Renumber(unittest.TestCase):
    def test_same_tables(self): self.assertEqual(renumber(DB, DB), list(range(60)))
    def test_added_clubs_by_name(self):
        self.assertEqual(renumber(DB + ["Toronto", "Adelaide", "Sydney"], DB + ["Adelaide", "Sydney", "New"])[60:], [None, 60, 61])
    def test_the_name_of_another_start_season(self):                           # a game of 2005 founds Queensland Roar, all others Brisbane Roar
        a, b = [x.encode() for x in DB + ["Adelaide United", "Brisbane Roar", "Sydney FC"]], [x.encode() for x in DB + ["Queensland Roar", "Drweca", "Adelaide United", "Sydney FC"]]
        self.assertEqual(renumber(a, b)[60:], [62, 60, 63])
        rows = b"".join(struct.pack("<83xii490x", nation, division) for nation, division in ((149, 134), (11, 151), (149, 134), (48, 134)))
        self.assertEqual(founded_elsewhere([4, 60, 61, 61], rows, b, a, {11, 149}), [2], "founded for one season alone: in no division of the next")
    def test_an_older_career_has_none(self): self.assertEqual(renumber(DB + ["Adelaide"], DB)[60:], [None])
    def test_a_name_changed_in_the_database_rows(self):                       # two clubs called Fenix, accents swapped
        a, b = list(DB), list(DB); b[20], b[21] = b[21], b[20]; b[30] = "a new name"
        self.assertEqual(renumber(a + ["Adelaide"], b + ["X", "Adelaide"]), list(range(60)) + [61])
    def test_a_name_twice_says_nothing(self): self.assertEqual(renumber(DB + ["United"], DB + ["X", "United", "United"])[60:], [None])

    def test_a_club_under_another_name_between_the_same_two(self):            # Queensland Roar, Brisbane Roar since 2009
        yes = lambda a, b: True
        self.assertEqual(renumber(DB + ["Adelaide", "Queensland", "Coast"], DB + ["X", "Adelaide", "Brisbane", "Coast"], same=yes)[60:], [61, 62, 63])
        self.assertEqual(renumber(DB + ["Adelaide", "Queensland", "Coast"], DB + ["Adelaide", "Coast"], same=yes)[60:], [60, None, 61])
        self.assertEqual(renumber(DB + ["Adelaide", "Lions", "Coast"], DB + ["Adelaide", "A", "B", "Coast"], same=yes)[60:], [60, None, 63], "one of two")
        self.assertEqual(renumber(DB + ["Adelaide", "Queensland", "Coast"], DB + ["Adelaide", "Brisbane", "Coast"])[60:], [60, None, 62], "the place alone says nothing")

def one_club(places, men):                                                       # club.dat of one club (or a list), staff.dat of [club, a player?, job]
    places = places if isinstance(places, list) else [places]
    club, staff = bytearray(b"\xff" * 581 * len(places)), bytearray(b"\xff" * 110 * len(men))
    for c, p in enumerate(places):
        for o, v in p.items(): struct.pack_into("<i", club, 581 * c + o, v)
    for v, (c, plays, job) in enumerate(men): struct.pack_into("<i", staff, 110 * v + 0x39, c); struct.pack_into("<i", staff, 110 * v + 0x61, v if plays else -1); staff[110 * v + 0x3d] = job
    return {"club.dat": club, "staff.dat": staff}

class News(unittest.TestCase):
    def test_the_next_places_of_the_ring(self):
        ring = lambda *n: bytes(22492) + struct.pack("<3i", *n)
        may = lambda a, b, *places: [new_news(ring(*a), ring(*b))(p) for p in places]; at = lambda slot: 4 + 223 * slot
        self.assertEqual(may((3, 3, 3), (4, 4, 4), at(3), at(4) - 1, at(4), at(2), 22503), [True, True, False, False, True])
        self.assertEqual(may((99, 100, 299), (1, 100, 301), at(99), at(0), at(1)), [True, True, False])
        self.assertEqual(may((3, 3, 3), (5, 4, 4), at(3), 22503), [False, False])

class Squad(unittest.TestCase):                                                  # C460: the 50 places are +0xd7..+0x19f; +0xbf.. are chairman, directors, manager, assistant
    PLAYER = (0, True, 11)
    def test_a_player_gets_a_place_of_the_squad(self):
        club = one_club({0xd7: 0}, [])["club.dat"]
        seat(club, 0, [0, 1]); self.assertEqual(struct.unpack_from("<2i", club, 0xd7), (0, 1)); self.assertEqual(club[0xbf:0xd7], b"\xff" * 24)
        club = one_club({0xd7 + 4 * i: 100 + i for i in range(49)}, [])["club.dat"]
        seat(club, 0, [1]); self.assertEqual(struct.unpack_from("<2i", club, 0x19b), (1, -1))
        with self.assertRaisesRegex(ValueError, "no place in the squad of club 0 for 2 players"): seat(club, 0, [1, 2, 3])
    def test_in_the_squad_of_another_club_alone(self):
        here, there = self.PLAYER, (1, True, 11)
        self.assertEqual(unseated(one_club([{0xd7: 0}, {0xd7: 1}], [here, here])), [1])
        self.assertEqual(unseated(one_club([{0xd7: 0}, {0xd7: 0}], [there])), [], "lent by club 0 to club 1, which his row names")
        self.assertEqual(unseated(one_club([{0xd7: 0}, {}], [there])), [0], "lent, and not in the squad of the club he plays for")
    def test_a_player_without_one(self):
        self.assertEqual(unseated(one_club({0xd7: 0, 0xcf: 1, 0xdb: 1, 0x19f: 2}, [self.PLAYER, (0, True, 12), (0, False, 6)])), [])
        self.assertEqual(unseated(one_club({0xbf: 0, 0x19f: 1}, [self.PLAYER] * 2)), [0, 1])
        self.assertEqual(unseated(one_club({0xbf: 0, 0xd7: 0}, [self.PLAYER])), [0], "a player is no chairman")
        self.assertEqual(unseated(one_club({0x19f: 0}, [(0, True, 8)])), [], "a coach who played once keeps his player row")
    def test_out_on_loan(self): self.assertEqual(lent(one_club({0x19b: 0, 0xbf: 1}, [(7, True, 11)] * 2)), {0: [0]})

class Save(dict):                                                               # as much of a save as the names need
    put = dict.__setitem__

def save(clubs, held, nations=426):                                                          # the tables' clubs, and those that the save holds
    row = lambda n: n.encode().ljust(79, b"\0")
    lng = struct.pack("<8i", len(clubs) + nations, *[0] * 7) + b"".join(map(row, clubs + ["a nation"] * nations)) + b"the rest"
    index = bytes(1943) + struct.pack(f"<i{len(held) + nations}i", len(held) + nations, *map(clubs.index, held), *range(len(clubs), len(clubs) + nations))
    return Save({**{f"{l}.lng": lng for l in ("eng", "ger")}, "stadium.dat": b"", "club.dat": bytes(581 * len(held)), "nat_club.dat": bytes(581 * nations), "index.dat": index})

class AddNames(unittest.TestCase):
    def test_a_club_of_another_season(self):
        donor, career = save(DB + ["Adelaide", "Dergview", "Glebe"], ["club 3", "Dergview", "Adelaide", "Glebe"]), save(DB + ["Adelaide"], ["club 4"])
        self.assertEqual(club_numbers(donor, career), [3, -1, 60, -1])
        add_names(donor, career, [1, 3])
        self.assertEqual(club_numbers(donor, career), [3, 61 + 426, 60, 62 + 426], "after the national teams, which keep their numbers")
        for l in ("eng.lng", "ger.lng"):
            self.assertEqual(struct.unpack_from("<i", career[l]), (63 + 426,)); self.assertEqual(career[l][-8:], b"the rest")
        add_names(save(DB + ["Topolovac"], ["Topolovac"]), career, [0])           # leagues added once more
        self.assertEqual(Names(career).clubs[-3:], [b"Dergview", b"Glebe", b"Topolovac"])

    def test_the_place_between_two_names_is_no_proof(self):                       # Iraklis Psachna got the name and the ground of NK Dugopolje, January 2011
        donor = save(DB + ["San Diego", "Iraklis", "Dergview"], ["San Diego", "Iraklis", "Dergview"])
        self.assertEqual(club_numbers(donor, save(DB + ["San Diego", "Dugopolje", "Dergview"], ["club 4"])), [60, -1, 62], "a name of no club of the career")
        held = save(DB + ["San Diego", "Dugopolje", "Dergview"], ["club 4", "Dugopolje"])
        self.assertEqual(club_numbers(donor, held), [60, 61, 62], "a club of the career, of the same country")
        rows = bytearray(held["club.dat"]); struct.pack_into("<i", rows, 581 + 0x53, 48); held.put("club.dat", bytes(rows))
        self.assertEqual(club_numbers(donor, held), [60, -1, 62], "a club of another country")

    def test_the_count_of_national_teams_is_the_data_sets_own(self):              # C433: 231 nations in the data of 2021 and 2026
        career = save(DB + ["Adelaide"], ["club 4", "Adelaide"], 462); names = Names(career).clubs
        self.assertEqual(names[60:], [b"Adelaide"], "no row of a nation is taken for a club")

class Countries(unittest.TestCase):                                                # the data sets are told apart by their countries
    rows = lambda *names: {"nation.dat": b"".join((bytes(4) + n.encode("latin1")).ljust(290, b"\0") for n in names)}
    def test_a_country_that_the_game_renamed_is_the_same(self):                    # a career without changing rules keeps Yugoslavia
        rows = Countries.rows
        self.assertEqual(countries(rows("Yugoslavia", "Turkey")), countries(rows("Serbia and Montenegro", "T\xfcrkiye")))
        self.assertNotEqual(countries(rows("Montenegro", "Turkey")), countries(rows("Mongolia", "Turkey")))
    def test_the_names_are_the_engines(self):
        src = open(os.path.join(HERE, "../../../src/recomp_rt/win/season_intl_rules.c")).read()
        table = re.findall(r'^    \{(\d+), "([^"]*)", ((?:"[^"]*" ?)+),', src[src.index("season_intl_renames[] = {"):src.index("season_intl_rename_count =")], re.M)
        name = lambda c: re.sub(r'\\x([0-9a-f]{2})', lambda m: chr(int(m[1], 16)), c.replace('" "', "").strip('" '))
        self.assertEqual([(old, name(new)) for _, old, new in table], RENAMED); self.assertEqual(len(table), 7)

def person(names, date, nation, club, plays=True, mark=0):
    r = bytearray(110); r[4:16] = struct.pack("<3i", *names); r[16:20] = struct.pack("<hh", *date); r[26:30] = struct.pack("<i", nation)
    r[0x39:0x3d] = struct.pack("<i", club); r[0x61:0x65] = struct.pack("<i", 0 if plays else -1); r[0x6d] = mark
    return bytes(r)
crew = lambda *people: {"staff.dat": b"".join(people) + bytes(16 * 110)}

class People(unittest.TestCase):                                                  # C432
    HUGHES = (4, 5, -1)
    def test_a_namesake_is_not_the_person(self):                                  # Stephen Hughes of Rangers, born 1982; the career has those of 1984 and 1976
        career = crew(person(self.HUGHES, (10, 1984), 61, 3), person(self.HUGHES, (20, 1976), 61, 4))
        self.assertEqual(same_people(crew(person(self.HUGHES, (30, 1982), 161, 9)), career), {})
    def test_two_namesakes_each_find_their_own_row(self):
        a, b = person(self.HUGHES, (10, 1984), 61, 3), person(self.HUGHES, (20, 1976), 61, 4)
        self.assertEqual(same_people(crew(b, a), crew(a, b)), {0: 1, 1: 0})
    def test_a_date_that_a_new_game_drew_again(self):
        self.assertEqual(same_people(crew(person((1, 2, -1), (10, 1980), 61, 3)), crew(person((1, 2, -1), (200, 1971), 61, 8))), {0: 0})
    def test_the_club_tells_two_apart_whose_dates_were_drawn_again(self):
        donor = crew(person((1, 2, -1), (10, 1980), 61, 3), person((1, 2, -1), (11, 1981), 61, 4))
        self.assertEqual(same_people(donor, crew(person((1, 2, -1), (1, 1960), 61, 24), person((1, 2, -1), (2, 1961), 61, 23)), lambda c: c + 20), {0: 1, 1: 0})
    def test_nobody_is_taken_twice(self):
        one = person((1, 2, -1), (10, 1980), 61, 3)
        self.assertEqual(same_people(crew(one, one), crew(one)), {0: 0})

class Registered(unittest.TestCase):                                              # C444
    @staticmethod
    def save(played, *clubs, size=25):                                            # clubs of (nation, competition, registered players), nations played
        rows, nations, staff = bytearray(581 * len(clubs)), bytearray(290 * 4), []
        for n in played: nations[290 * n + 0x11c] = 2
        for c, (nation, comp, marked) in enumerate(clubs):
            struct.pack_into("<i", rows, 581 * c + 0x53, nation); struct.pack_into("<i", rows, 581 * c + 0x1db, comp)
            staff += [person((k, c, 0), (1, 1980), 1, c, mark=2 if k < marked else 0) for k in range(size)]
        return {"club.dat": bytes(rows), "nation.dat": bytes(nations), **crew(*staff)}
    def test_the_careers_own_clubs_may_wait_for_their_day(self):                  # Arsenal in August
        career = self.save([1], (1, 326, 0), (2, 326, 1)); self.assertEqual(short_squads(career, career), [])
    def test_every_added_club_in_a_cup_has_its_players_registered(self):          # Dinamo Zagreb in September 2020, alone in its round and not known in the career
        career = self.save([1], (1, 326, 0), (2, 326, 0), (3, 328, 0))
        self.assertEqual(short_squads(career, self.save([1, 2], (1, 326, 0), (2, 326, 13), (3, 328, 0))), [(1, 13)])
        self.assertEqual(short_squads(career, self.save([1, 2], (1, 326, 0), (2, 326, 25), (3, 328, 0))), [])
    def test_a_club_of_few_players_with_all_of_them_registered_is_no_fault(self): # Bangor City, 13 players in an ordinary new game of 2015 too
        career = self.save([1], (1, 326, 0), (2, 328, 0), size=13)
        self.assertEqual(short_squads(career, self.save([1, 2], (1, 326, 0), (2, 328, 13), size=13)), [])
        self.assertEqual(short_squads(career, self.save([1, 2], (1, 326, 0), (2, 328, 12), size=13)), [(1, 12)])
    def test_the_whole_squad_is_asked_not_only_the_newcomers(self):               # Barcelona on 22 July 2001: 17 players in the career, none registered, 11 newcomers
        men = [(k, 100 + k, k in (0, 1, 2, 3), 0) for k in range(28)]
        self.assertEqual(sorted(to_register(men)), [1, 2, 3] + list(range(6, 28)))
    def test_who_is_registered_stays_and_counts(self):
        self.assertEqual(to_register([(0, 1, True, 2), (1, 1, True, 2), (2, 50, True, 0), (3, 40, True, 0), (4, 60, False, 0)]), [2, 4, 3])
        self.assertEqual(to_register([(k, 1, False, 2) for k in range(25)] + [(30, 200, True, 0)]), [])
        self.assertEqual(to_register([(0, 200, False, 0x10)]), [])               # played for another club in Europe this season (0x85aba1)
    def test_the_conference_league_registers_nobody(self):
        self.assertEqual(short_squads(self.save([1], (2, 456, 0)), self.save([1, 2], (2, 456, 0))), [])

def squads(*lists):                                                               # club rows with these people in their lists
    b = bytearray(b"\xff" * 581 * len(lists))
    for c, men in enumerate(lists):
        for k, v in enumerate(men): struct.pack_into("<i", b, 581 * c + 0xd7 + 4 * k, v)
    return bytes(b)

class Loans(unittest.TestCase):                                                   # C445
    STAFF = crew(person((1, 0, 0), (1, 1980), 1, 0), person((2, 0, 0), (1, 1980), 1, 1), person((3, 0, 0), (1, 1980), 1, 1, plays=False))["staff.dat"]
    OLD = {"club.dat": squads([0, 1, 2], [1, 2]), "staff.dat": STAFF}             # player 1 belongs to club 0 and plays for club 1; 2 is a coach
    def test_who_is_out_on_loan(self): self.assertEqual(lent(self.OLD), {0: [1]})
    def test_a_club_that_lost_its_man(self):
        self.assertEqual(lost_loans(self.OLD, {"club.dat": squads([0], [1, 2]), "staff.dat": self.STAFF}), [(0, 1)])
        self.assertEqual(lost_loans(self.OLD, {"club.dat": squads([0, 1], [1, 2]), "staff.dat": self.STAFF}), [])

class Winners(unittest.TestCase):                                                 # C443
    row = staticmethod(lambda comp, year, club: struct.pack("<iih4i", 0, comp, year, club, -1, -1, -1))
    def test_a_winner_that_the_new_save_lacks(self):
        comps = bytearray(0x6b * 2); struct.pack_into("<i", comps, 0x5d, 9); struct.pack_into("<i", comps, 0x6b, 1); struct.pack_into("<i", comps, 0x6b + 0x5d, 9)
        donor = {"club_comp.dat": bytes(comps), "club_comp_history.dat": self.row(0, 2000, 5), "nation_comp_history.dat": self.row(1, 1999, 6) + self.row(1, 1998, 7) + self.row(400, 1998, 3)}
        new = {"club_comp_history.dat": self.row(0, 2000, 15), "nation_comp_history.dat": b""}
        ids = {5: 15, 6: 16, 7: -1, 3: 13}                                        # club 7 is not in the career: its row is left out on purpose
        self.assertEqual(lost_winners(donor, new, {9}, ids), [(1, 1999)])
        new["nation_comp_history.dat"] = self.row(1, 1999, 16)
        self.assertEqual(lost_winners(donor, new, {9}, ids), [])

if __name__ == "__main__": unittest.main()
