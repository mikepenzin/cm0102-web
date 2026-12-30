#!/usr/bin/env python3
"""python3 national_ids_test.py: which numbers in a save are a national team (C429, C430, C431, C433), on small invented parts."""
import collections
import struct
import unittest

import national_ids
import save_sites
from savemap import Write, flat

CLUBS, NATIONAL = 50, 462
I4 = lambda *v: struct.pack(f"<{len(v)}i", *v)
Member = collections.namedtuple("Member", "name")


class Save(dict):
    @property
    def members(self): return [Member(n) for n in self]


class Map:
    def __init__(self, parts, whole=()): self.parts, self.whole = parts, list(whole)


def save(**parts): return Save({"club.dat": bytes(581 * CLUBS), "nat_club.dat": bytes(581 * NATIONAL), **{k.replace("__", "."): v for k, v in parts.items()}})
def row(size, **at): b = bytearray(size); [b.__setitem__(slice(int(k[1:]), int(k[1:]) + 4), I4(v)) for k, v in at.items()]; return bytes(b)


class Places(unittest.TestCase):
    def test_club_records(self):                                                  # C429: rows of 907 at 0x452220, teams at +35 and +856
        b = I4(1) + row(907, c35=CLUBS + 461, c856=CLUBS) + row(907, c35=CLUBS + 462, c40=CLUBS + 3)
        s = save(club_records=b); m = Map({"club_records": [Write(0, 0x5AC130, 4, 1), Write(4, 0x452220, 907, 2)]})
        self.assertEqual(national_ids.places(s, m), {"club_records": [4 + 35, 4 + 856]}, "neither a number past the last national team nor another column")

    def test_a_chance_match_in_a_kept_result_is_nothing(self):                    # C430: only the rows that the save writes as such are read
        b = I4(1) + row(79, c12=CLUBS + 9, c16=CLUBS + 1) + row(79, c12=CLUBS + 9, c16=CLUBS + 1)
        s = save(euro=b); m = Map({"euro": [Write(0, 0x58047C, 4, 1), Write(4, 0x5804D6, 79, 1), Write(83, 0x689643, 79, 1)]})
        self.assertEqual(national_ids.places(s, m), {"euro": [4 + 12, 4 + 16]})

    def test_an_unknown_write_stops_it(self):                                     # C431: no guess about a part
        with self.assertRaises(national_ids.Unknown): national_ids.places(save(x=bytes(8)), Map({"x": [Write(0, 0x123456, 8, 1)]}))
        with self.assertRaises(national_ids.Unknown): national_ids.places(save(x=bytes(906)), Map({"x": [Write(0, 0x452220, 906, 1)]}))

    def test_an_unknown_part_stops_it(self):
        with self.assertRaises(national_ids.Unknown): national_ids.places(save(x__tmp=bytes(8)), Map({}, ["x.tmp"]))

    def test_a_competition_under_its_old_name(self):                              # the game reads the file of its present name only
        s = save(**{"New Cup_98__tmp": bytes(4), "Old Cup_98__tmp": bytes(11621)})
        self.assertEqual(national_ids.places(s, Map({"New Cup_98.tmp": [Write(0, 0x58047C, 4, 1)]}, ["Old Cup_98.tmp"])), {})

    def test_a_scouted_match_with_a_minus(self):
        b = bytearray(20904); b[14:18] = I4(-(CLUBS + 5)); b[0:4] = I4(CLUBS + 2)
        self.assertEqual(national_ids.places(save(x=bytes(b)), Map({"x": [Write(0, 0x7B2B6E, 20904, 1)]})), {"x": [0, 14]})

    def test_the_final_of_a_national_side_in_a_staff_history(self):
        self.assertEqual(save_sites.staff_history(bytes(12) + b"\3" + bytes(44)), [8, 25, 29])
        self.assertEqual(save_sites.staff_history(bytes(57)), [8])


class Pointers(unittest.TestCase):
    def test_a_save_with_raised_ids_shows_them(self):
        a, b = save(x=I4(7, CLUBS + 200, 3)), save(x=I4(7, CLUBS + 1200, 3))
        self.assertEqual(national_ids.pointers(a, b), {"x": [4]})

    def test_any_other_difference_stops_it(self):
        with self.assertRaises(national_ids.Unknown): national_ids.pointers(save(x=I4(7)), save(x=I4(1007)))


class Compare(unittest.TestCase):
    def test_every_team_is_the_same_and_garbage_is_not_one(self):
        m = lambda: Map({"x": [Write(0, 0x72AF94, 12, 2)]}); old = save(x=I4(CLUBS + 4, 9, 0, CLUBS + NATIONAL + 2, 1, 0))
        new = lambda first: Save({**save(x=I4(first, 9, 0, CLUBS + NATIONAL + 2, 1, 0)), "club.dat": bytes(581 * (CLUBS + 10))})
        self.assertEqual(national_ids.compare(old, m(), new(CLUBS + 14), m())[1], [])
        self.assertEqual(len(national_ids.compare(old, m(), new(CLUBS + 13), m())[1]), 1)


    def test_a_past_seasons_file_that_the_new_save_writes_itself(self):
        r = row(79, c12=CLUBS + 9); old = save(fixtures_2007__tmp=I4(1) + r); new = save(fixtures_2007__tmp=I4(1) + r)
        m = Map({"fixtures_2007.tmp": [Write(0, 0x5AC130, 4, 1), Write(4, 0x5AC1EC, 79, 1)]})
        self.assertEqual(national_ids.compare(old, Map({}, ["fixtures_2007.tmp"]), new, m), (1, []))


class Table(unittest.TestCase):
    def test_a_call_is_in_one_table_only(self):
        self.assertEqual(set(save_sites.none()) & set(save_sites.NUMBERS), set())
        for site, (size, cols, _) in save_sites.NUMBERS.items():
            if not callable(cols): self.assertTrue(all(0 <= c <= size - 4 for c in cols), hex(site))

    def test_writes_that_leave_a_gap(self):
        with self.assertRaises(ValueError): flat([Write(0, 1, 4, 1), Write(8, 1, 4, 1)])


if __name__ == "__main__": unittest.main()
