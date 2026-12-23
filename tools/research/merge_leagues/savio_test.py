#!/usr/bin/env python3
"""python3 savio_test.py: the clubs and grounds that the season rules add after the database's rows."""
import unittest
import struct
from savio import Names, add_names, club_numbers, renumber

DB = [f"club {i}" for i in range(60)]

class Renumber(unittest.TestCase):
    def test_same_tables(self): self.assertEqual(renumber(DB, DB), list(range(60)))
    def test_added_clubs_by_name(self):
        self.assertEqual(renumber(DB + ["Toronto", "Adelaide", "Sydney"], DB + ["Adelaide", "Sydney", "New"])[60:], [None, 60, 61])
    def test_an_older_career_has_none(self): self.assertEqual(renumber(DB + ["Adelaide"], DB)[60:], [None])
    def test_a_name_changed_in_the_database_rows(self):                       # two clubs called Fenix, accents swapped
        a, b = list(DB), list(DB); b[20], b[21] = b[21], b[20]; b[30] = "a new name"
        self.assertEqual(renumber(a + ["Adelaide"], b + ["X", "Adelaide"]), list(range(60)) + [61])
    def test_a_name_twice_says_nothing(self): self.assertEqual(renumber(DB + ["United"], DB + ["X", "United", "United"])[60:], [None])

    def test_a_club_under_another_name_between_the_same_two(self):            # Queensland Roar, Brisbane Roar since 2009
        self.assertEqual(renumber(DB + ["Adelaide", "Queensland", "Coast"], DB + ["X", "Adelaide", "Brisbane", "Coast"])[60:], [61, 62, 63])
        self.assertEqual(renumber(DB + ["Adelaide", "Queensland", "Coast"], DB + ["Adelaide", "Coast"])[60:], [60, None, 61])
        self.assertEqual(renumber(DB + ["Adelaide", "Lions", "Coast"], DB + ["Adelaide", "A", "B", "Coast"])[60:], [60, None, 63], "one of two")

class Save(dict):                                                               # as much of a save as the names need
    put = dict.__setitem__

def save(clubs, held):                                                          # the tables' clubs, and those that the save holds
    row = lambda n: n.encode().ljust(79, b"\0")
    lng = struct.pack("<8i", len(clubs) + 426, *[0] * 7) + b"".join(map(row, clubs + ["a nation"] * 426)) + b"the rest"
    index = bytes(1943) + struct.pack(f"<i{len(held) + 426}i", len(held) + 426, *map(clubs.index, held), *range(len(clubs), len(clubs) + 426))
    return Save({**{f"{l}.lng": lng for l in ("eng", "ger")}, "stadium.dat": b"", "club.dat": bytes(581 * len(held)), "index.dat": index})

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

if __name__ == "__main__": unittest.main()
