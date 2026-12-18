"""Map database rows to save rows (prototype of the merge-leagues study, 2026-12-18).

Game creation keeps the clubs and people of the database in their order and drops the rest (database_trim_club_table
0x5267c0: kept clubs take the next slot, esi += 0x245, dropped ones 0 at 0x526e31; database_trim_staff_tables
0x524d70: the copy loop 0x525eb7..0x525f76 moves each kept row to the next free row). So a save's rows are a
subsequence of the database's, and a greedy walk in order maps them, by a key of fields game creation does not change."""
import struct

CLUB, STAFF = 581, 110
I = lambda b, o: struct.unpack_from("<i", b, o)[0]


def rows(b, n):
    return [bytes(b[i * n:(i + 1) * n]) for i in range(len(b) // n)]


def club_key(r):
    return (r[4:4 + 51].split(b"\0")[0], I(r, 0x53))      # name, nation


def subsequence_map(db_rows, save_rows, key):
    """{database row: save row} for save rows that are the database's in order; unmatched save rows are left out
    (rows the game added after creation)."""
    out, j = {}, 0
    dbk = [key(r) for r in db_rows]
    same = lambda a, b: a == b or (a[0] == b[0] and b[1] == -1)   # a club kept for its history loses its nation
    for i, r in enumerate(save_rows):
        k = key(r)
        jj = j
        while jj < len(dbk) and not same(dbk[jj], k):
            jj += 1
        if jj == len(dbk):
            continue                       # not from the database (or out of order): left to the caller
        out[jj] = i
        j = jj + 1
    return out


def staff_key(r):
    """first, second and common name ids: they are not renumbered (the name tables are whole in a save). Not the
    date of birth: the database has a placeholder (day 31 of 1900) for about a quarter of the kept people, and the
    new game gives them a date (seen on start.sav: 2,264 of 9,520 rows)."""
    return r[4:0x10]


def staff_key_db(r157):
    """The same key from a 157-byte row of Data/staff.dat (part A), offsets of the file format (database inventory
    3.1): names at +4, +8, +0xc and the date of birth at +0x10, as convert_staff copies them."""
    return r157[4:0x10]
