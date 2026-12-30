# The admin connector's consent page goes on to Claude: claude/admin-consent-redirect b7c53934

Reviewed 23 December 2026 against main 0de7b57d.

**Verdict: ready to merge. No finding.** Not tried with claude.ai itself, by the author or by me: the first Connect on the preview is that test.

## The questions asked

- **Where the code can leak.** It was in the `Location` header and is now in a page of ours, `no-store`, for the time of one jump. In Chromium
  the page leaves no entry in the history: Back from the other site leads to the consent page. The callback gets `Referer` with the site's
  address only, no path and no code, and no cookie of ours. The server's log has no code (the author's test). The code is still good for 60 seconds, once, and
  only with the client's own verifier.
- **The target.** Still the address that was registered and shown on the consent page, kept with the ticket; nothing of the POST can change it. Only
  https, or http on the own machine, can be registered, so no `javascript:` address reaches the link. The address starts without a quote, so the
  refresh reads it whole, and `escape` covers `& < > " '`.
- **One use of the ticket.** `claim` still comes before the code is made. A second press gets 409 in words and no code.
- **Deny** goes the same way with `access_denied` and the state.
- **The approval page.** Its form is answered by the same address with a page, on every way out; there is no redirect left in the file, so not the same trap.
- **The words.** Only for a ticket that is unknown, old or used, and on the approval page only after the admin's identity was checked. Status codes as before.

What can an admin no longer see or do? Nothing found.

## What was run

- The 53 unit tests of `admin-mcp*.test.js` and `admin-mcp-check.mjs`: all pass.
- My own probe in Chromium, with a callback on another site that redirects to a third: one press on Allow (consent, POST 200, callback, third site), Back
  after it, a double click on Allow (arrives, with one code), and the headers that the callback gets.

CI on this head: unit tests and Angular green, five browser groups still running when this was written.

## Not tested

claude.ai, Safari, Firefox. A browser that is set to stop pages from going on by themselves shows the link "Continue to Claude".
