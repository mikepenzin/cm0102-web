# Review: claude/online-pc-tested (2026-12-21 20:00 UTC)

Branch claude/online-pc-tested, head ad59384296e7394489587ee757b1726d1f83773d, four commits on main 91a7311b3:
- acc881ee: the page, in ten languages;
- 5e6fcc04: four committed mp4 files removed;
- 261bed3a: docs and the make-videos captions;
- ad593842: the Link app's window text, its README and the release notes in link-app.yml.

This is player-visible text and docs, so a light-to-normal pass. No findings.

Checked:
- The translations are cut right. For each of the nine languages (da, de, es, fr, it, nl, no, pt, sv), a script compared
  91a7311b3 with ad593842. The two replaced keys' new values are the old values with only the "untested" sentence taken off.
  The first sentence is kept word for word. Where a language worded the untested sentence two ways (da, fr, nl), the cut is
  still only that sentence. The lone key "Untested with real 3.9.68." is gone from all nine files, and no old key is left.
  i18n-check on ad593842: all ok.
- The code: pcExtraHtml (onlineui.js:280..282) asks for the new keys. The invite card drops only the untested line, and
  the Link download and the Windows line stay. No code reads the removed lines: there is no other use of the key, and in the
  Link window nothing in desktop/ uses #untested (only the .mark class is left in style.css).
- online-check on ad593842: all ok. It includes the new "no longer marked untested" check and the invite card's check that
  the download and the Windows line are still there.
- The mp4 removal: docs/web-port/2026-12-15-online-video/README.md says the films are not kept in git and how to make them
  again. The remaining references to online-*.mp4 name what make-videos.mjs writes. No video file is left on the branch.
- No "untested" or "not yet tried" about the PC game is left in web/, desktop/, .github/, docs/posts or docs/videos. The
  other "untested" lines are about phones and deploy tools, so they are not in scope.
- What can a player no longer see or do? They can no longer see the line that joining from the PC game is untested, on
  the Host tab, the invite card and the Link window. Every button and every step stays. This removal is the owner's own
  request, as the orchestrator reports it. The Link lines (ad593842, and the Link sentence of acc881ee's first key) say
  the Link route is tested too. That is for the owner to confirm: the orchestrator already holds them.

### Reviewer note (2026-12-21 20:00 UTC)
The orchestrator reports that the owner confirms both routes are tested: by address and with CM01/02.app Link. So the Link
lines (ad593842, and the Link key of acc881ee) are no longer held. This review already covered ad593842 as a whole, so it
stands: no findings at ad59384296e7394489587ee757b1726d1f83773d.
