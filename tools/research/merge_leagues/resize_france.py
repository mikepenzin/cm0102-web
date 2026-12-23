"""resize_france.py <in.sav> <out.sav>: France's First Division has 18 clubs in 2001 and 20 later (0x5bc2b0), and the
donor's divisions are those of 2001. For a career of a later season the two best clubs (reputation, +0x80) of the Second
Division, of the National and of the CFA go up. PROTOTYPE, stage 2: the page needs this per nation, or a refusal."""
import struct
import sys

import savio

s = savio.Save(sys.argv[1])
b = bytearray(s.get("club.dat"))
I = lambda o: struct.unpack_from("<i", b, o)[0]
clubs = [k for k in range(0, len(b), 581) if I(k + 0x53) == 70]
for up, below in ((11, 12), (12, 13), (13, 357)):
    best = sorted((k for k in clubs if I(k + 0x57) == below), key=lambda k: -struct.unpack_from("<h", b, k + 0x80)[0])[:2]
    for k in best:
        struct.pack_into("<i", b, k + 0x57, up)
        print(bytes(b[k + 4:k + 40]).split(b"\0")[0].decode("latin1"), below, "->", up)
    clubs = [k for k in clubs if k not in best]
s.put("club.dat", b)
s.save(sys.argv[2])
