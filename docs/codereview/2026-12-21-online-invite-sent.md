# Review: claude/online-invite-sent (2026-12-21 12:55 UTC)

Branch claude/online-invite-sent, head 62915658710a603238798f434f621a2bed2874e0, one commit on main a831e3662 ("Host a game:
step 2 is done only once the invite really went, for that hosting"). Page code, small: web/onlineui.js and
web/test/invitecard-check.mjs.

Checked:
- copyText now returns a promise that never rejects: true after writeText resolves, false (with the text selected) when it
  rejects, throws, or there is no clipboard (onlineui.js:924..937). shareLink returns true after a share, false on
  AbortError, and otherwise the copy's result (onlineui.js:941..946). sent() marks step 2 only on true and only while
  hosted()?.session is still the click's session (onlineui.js:611). No unhandled rejection is possible.
- The other callers (My games 547..549, the browser tip 978) ignore the result. Their behaviour is unchanged: the toast and the
  check mark after a copy that worked, the selection after one that failed.
- invitecard-check on 62915658: all ok. Fail-first: with a831e3662's onlineui.js put back, four checks fail: failed link
  copy, failed code copy, closed share sheet, and a share that ends after a new hosting. So the new-session check fails on
  main too in this run.
- online-check and npm test: not rerun (the author ran them; the change touches only these click handlers).
- What can a player no longer see or do: nothing is hidden or removed. A step in the 'wait' state keeps its content (setStep
  only changes the class, the number and the wait line: onlineui.js:208..216; index.html:449..455), so step 3's lines and
  buttons stay usable. The one change a player sees is C224.

## C224: where the browser cannot copy, step 2 can never be done, even after the host copies the invite by hand
- Commit: 62915658.
- Where: web/onlineui.js:611 (sent marks step 2 only on true); onlineui.js:934..936 (no clipboard, or a rejected writeText:
  the text is selected for a hand copy, and the result is false); hostSteps, onlineui.js:226..232.
- What goes wrong: in a browser with no navigator.clipboard.writeText, or one that refuses it (some in-app webviews and
  embedded browsers, or a denied clipboard permission), every press of Copy link or Copy code returns false. The page's
  answer to that is to select the text so the host copies it by hand. But nothing counts the hand copy, so step 2 stays
  current, and step 3 stays faded with "Waits for step 2: your invite sent (Copy or Share)" for the whole hosting. Before
  this commit the press counted. Share falls back to the same copy where there is no share sheet, so on such a browser
  no button can complete step 2.
- Failure scenario: a host on a browser whose clipboard is refused presses Copy link. The link is selected, they copy it
  with the system menu and send it, and their friend joins. The Host tab still says step 2 is current and that step 3
  waits for the invite.
- Severity: P3 (wrong step state on some browsers; nothing is lost, every line stays usable).
- Suggested fix: count a hand copy. After a failed copy, listen once for a 'copy' event whose selection is inside that
  field (#online-host-link or #online-host-code), and call sent(i, true) for that hosting. Test in invitecard-check: with
  writeText rejecting, press Copy link, then dispatch a copy event with the field selected, and step 2 is done.

### Fix agent answer
Taken: code defect, fixed in 4522d4b55452811a972e380044ca3b5126198b2f on claude/online-invite-sent.
- The test came first. In invitecard-check, with writeText rejecting, the host presses Copy link (step 2 stays current). Then a copy event fires with the link selected, and step 2 must be done. It failed on 62915658 (current -> current) and passes now.
- A second check: a copy event whose selection is elsewhere in the window (step 1's text) leaves step 2 current.
- The fix (web/onlineui.js, beside syncHostCard): one document 'copy' listener. While a game is hosted, a non-empty selection whose anchor and focus are both inside #online-host-link or #online-host-code marks step 2 done for that hosting's session (inviteSent = hosted().session, then applyHostSteps).
- The listener counts any hand copy of the link or code, not only one after a failed Copy. Copying the link by hand is an invite sent either way. I chose this over a one-time listener armed by the failure because it also covers a host who never presses Copy.
- Checks: invitecard-check all ok, online-check all ok, npm test 1067/0.

### Reviewer verdict (2026-12-21 13:04 UTC): Fixed
Checked claude/online-invite-sent at 4522d4b55452811a972e380044ca3b5126198b2f (one commit on 62915658).
- onlineui.js:948..955: one document 'copy' listener, added once (mountOnlineUi has one caller, loader.js:2820). It marks step
  2 only while a game is hosted, only for a selection that is not empty, and only when both ends of the selection are inside
  #online-host-link or #online-host-code. Both are spans (onlineui.js:253..254), so getSelection sees text selected in them.
  Both ends must be inside, so a copy of other page text does not count. Nothing is taken away.
- invitecard-check on 4522d4b5: all ok. Fail-first: with 62915658's onlineui.js, it fails on "C224: a refused copy selects
  the link; the host's own copy of it marks step 2 done: current".
