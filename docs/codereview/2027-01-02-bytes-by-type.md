# Review: claude/bytes-by-type @ b31fb514

2 January 2027, by the second reviewer. Base: main 95104648.

**Verdict: ready to merge**, with GitHub's Web workflow green on the merged head. No finding. It conflicts with claude/fewer-store-requests in one line (below).

**Read:** the whole diff; stats.mjs `flush`, `mergeStats`, `prune`, `summary`, `stop`; s3.mjs; the routes of server.mjs that send a file or a body; linkdownload.mjs;
privacy.html, Usage statistics.

## What was looked at hardest

- **Nothing of a person gets in.** What is kept is a key of a region (exactly three small letters, else `none`) and one of seven kinds, or of a part's name from the
  code and "reads" or "writes", with a number. Tried: names and addresses in made-up paths, in a query, and as the region (`1.2.3.4`, `__proto__`, two regions, other
  letters): the stored object has none of them. Signed out, the numbers are refused (401).
- **The count itself:** the same number as the client got, to the byte: one answer, two sent back to back on one connection, HEAD, 304, an error, a request cut
  in its body. Of a 30 MB file cut after 1 MB: 64 KB more than the client got.
- **Two machines and a failing store:** 200 random runs, two machines of this branch and one of main on one object, one in twenty reads and writes failing, each
  machine stopped and started again: every byte and every request once, in all 200. Main's server leaves the new counts as they are. A server killed
  outright loses what was not written: at most about ten minutes of bytes; the requests wait for the next write, so more of them can go.
- **What it costs:** one read and one write of the statistics object in ten minutes at most, a machine, when nothing else is written.
- **The size:** the bound is 60 regions a day for 90 days. At the very most 0.8 MB more in the object; with 12 regions in use about 0.17 MB.
- **Who asked the store:** a job's part goes with it through timers and other modules; each try counts where it leaves; `askedAs` keeps the client's answers as they are.
- **The privacy page:** I see no need for a change. A count a day by region and kind leads to no person, browser or account, and no id is made or kept for it.
  The words are the owner's in the end.

## Merging with claude/fewer-store-requests

Both add a name to the one line `SERVER_FILES` in web/server.mjs: a conflict for whoever merges second. **Both names must stay**
(`sentbytes.mjs`, `storeasked.mjs`, `storelists.mjs`): a server file missing from that list is missing from the image. Merged so here: `npm test` 2477 tests, 2470 passed, 0 failed, 7 skipped, and
early-check.mjs all ok, with both panels on a laptop and a phone.

## Small points (no answer needed)

- The bytes of the preview are in the same object, so in "Data sent" too; the panel of the requests says so, this one does not.
- Fly's health check sent between other requests back to back on one connection, without waiting, takes some of their bytes out of the count (66 KB of 299 in
  my try). Nothing known sends them so.
- An address written whole in the request line (`GET http://…/game/…`) counts as `page`. Browsers do not send that to a site.

## What can a player no longer see or do after it?

Nothing. The Link installer is now sent in pieces; the bytes are the same.

## Not run

The real store and Fly: the region header as Fly sends it, and the numbers against Fly's own bill.
