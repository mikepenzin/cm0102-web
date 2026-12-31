# A save goes to its place on the store's own condition: claude/cloud-save-conditional 98fd7b83

Reviewed 23 December 2026, 98fd7b83 against claude/replaced-version-menu 9edd5be8, which it stands on. CI on it is green.

**Verdict: ready to merge after replaced-version-menu. No finding.** Two things for the deploy, below.

## What was run

Two devices with the page's own sync against the real server code and the stand-in store. In each run something happens at the
nth request to the store, for every n until the upload is over.

| Case | Places | A version lost |
| --- | --- | --- |
| Each answer lost in turn, or each request failed before it was done; once, or from there on for good; direct and through the server; a new save, a next version, one over another device's | 320 | 0 |
| Another device's whole sync falls there, on a second server with this code; the store honours the condition | 100 | 0 |
| The same on a store without the rename, or one that does not look at the condition | 162 | 35, the gap that the investigation names |
| This branch on one server, main's code on the other (ad737bea, its server and its page) | 66 | 13, all by main's code, below |

- Lost answers leave no save double, but for one case that is meant: when the copy of the other device's version cannot be
  made, the page keeps both saves.
- The write went through, its answer was lost once or three times, and another device saved over it before the next try (new and next
  version, one and two servers): every version is in the cloud or kept.
- A name taken meanwhile, on two servers: both saves are there.
- A store that refuses although nothing changed (a region that is behind): nothing is lost. The save goes up at that sync or a
  later one, and one needless "(other device)" copy of the version before can stay.

## Read

- Tigris's pages, today: the rename keeps the content, the ETag and the metadata; its conditions are checked in the rename itself;
  If-Match with nothing there is 404; a second try after a rename that went through is 404. The code takes each of these as it is
  written there. Not tried on the real bucket: the server's own question at the first upload (`renameHonours`) does that, and its log
  line tells the answer and the bucket's location.
- The names: "Career (other device).sav" changed on two devices now gives "(other device 2)". Names made before are still known.
- What can a player no longer see or do? Nothing found.

## One region or two

In one region, or with a single-region or multi-region bucket, the condition closes the gap between two servers. With a global
or dual-region bucket and servers in Frankfurt and Amsterdam, Tigris lets the condition look at a state that is behind: then the
gap is smaller than today but still there. I found no case where this code does worse there than main's. The investigation and the
README say the same.

## For the deploy

1. **While one server still runs main's code, its half of the gap stays open.** Run: a player saves on the preview (this code) between the
   look and the write of an upload on the main site (main's code): the main site writes over it, unseen (3 places). The other
   direction is closed. So a preview with this code beside the main site without it protects only the preview's uploads; the main site
   needs it too. The "Still open" list of the investigation can say so.
2. **Read the log line after the first upload** on each server: "moves a file only to a free name, or over the version named". The other
   line, "does not move files on a condition", means that uploads are copied as today, with today's gap. It asks again after an hour.

The other 10 places of that row are the main site's page of today: its later save goes over the other device's on purpose, and its
server keeps no copy yet (that comes with replaced-version-kept).

An old page still open: nothing breaks. Its later save goes over another device's without the word that makes the server keep that
one, as on the main site today. That ends when the page is loaded again.

## Not tested

The real bucket; data sets (the turn only, as the branch says); a browser (CI's cloud group is green).
