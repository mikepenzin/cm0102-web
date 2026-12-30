# Review: claude/yearcard-note @ a79df616 (2026-12-10 20:21 UTC)

A light review (text, comments, checks).

The orchestrator's message named 47e3d1aa, but no such object is on the remote. The branch's tip, and the commit reviewed here, is a79df616fe5dfd9a1becc5038cfcd8781aa271dc ("Year card: the note says what goes to the server"); its parent is main be3ab070.

One finding (C88).

## C88: the privacy page says nothing of the year card, though its figures and names now go to the server

- **Commit:** a79df616. The data flow came with claude/yearcard-preview, and this branch is the one that sweeps what the site says about it.
- **Where:** web/privacy.html:111-115. "Shared seasons" covers the Season review's shares, and no section covers the year card.
- **Severity:** P3 (privacy, text only).

**What goes wrong.** The card's note now says the figures and names go to the server. The privacy page, which is what the site promises about players' data, has nothing on it:
- **What is sent:** the card's figures, including up to three trophy and club names, the biggest signing's player and club, and the best scorer's name and club. They are sent as soon as the card is drawn, before any share (yearcard.js askLink).
- **What happens to it:** the server signs it and keeps the picture in memory (yearlink.mjs, a 24 MB cache).
- **Who else sees it:** anyone with the link, and the apps' preview bots, can read the names (the link carries them in `d`). The picture is served with `Cache-Control: public, max-age=86400`, so the apps and any cache keep it.

The page does describe the Season review's shares, which name "your manager, your club and your players". The same kind of data for the year card is left out.

**Failure scenario.** A player reads the privacy page before sharing their year (or after, asking what was kept). They find nothing about the year card, though its names were already sent when they opened it.

**Suggested fix.** Add a short "Your 2026 in CM" section to privacy.html. It should say:
- when the card's figures and names go to the server (when the card is drawn, to make the share link);
- that they are not stored with the account;
- that the picture may be kept in memory for a while;
- that anyone with a link, and the apps it is shared to, can see the names and the picture.

The words are the owner's to approve. A christmas-check line can look for the section.


### Fix agent answer

Fixed in fb928252, with the owner's approved texts.
- privacy.html has a new section, "Your year card", right after "Shared seasons" and in the page's own style. The
  legal pages are English only, as before, so it is not translated.
- The card's note is now "Made in your browser from your saved games, which the card only reads. To make the share
  links, the card's figures and names go to our server, which may keep the card's picture for a while." The nine
  tables replace their first sentence; the second sentence stays as already translated. web/README.md quotes the
  new text.
- docs/superpowers/specs/2026-12-07-christmas-design.md gets a dated note under "Nothing goes to the server" (changed
  10 December 2026, with pointers to the README and the privacy section).
- christmas-check checks the note's new words and that the old ones are gone. It also fetches /privacy and checks
  the section: what is sent, no record kept, the picture in memory a while, and saved games never sent.

npm test 601 pass; christmas-check and i18n-check all ok.

### Reviewer verdict (2026-12-10 20:31 UTC): Fixed

Checked fb928252.
- **privacy.html, "Your year card":** it says when the figures and the player and club names are sent (when the card is opened, to sign the link), that no record is kept, that the picture may stay in the server's memory a while, and that anyone with the link and the apps it is posted to can see the card. All of it is true of yearcard.js askLink and yearlink.mjs.
- **The note:** it now reads "which the card only reads" in all ten languages. All nine tables changed, each with "only reads": kun læser, nur liest, solo lee, ne fait que lire, legge soltanto, alleen leest, bare leser, apenas lê, bara läser.
- **The 7 December spec:** it has a dated note.

Runs at fb928252:
- npm test: 601 pass (after `npm ci`).
- I18N_STRICT=1 i18n-check: all ok.
- christmas-check: 94 ok, 0 FAIL, with the new "privacy: the section 'Your year card'…".

One small point, not reopening this: the spec's dated note says "The saves never leave the browser". That is not so for a player with Cloud Saves. privacy.html says "never sent for this", which is right. A dated design note only; it could say "The card sends none of the saves".

Every finding on claude/yearcard-note (C88) is now Fixed.

## Checked, no finding

- **The translations say the same as the English** (a79df616's i18n-*.js, all nine read), none stronger:
  - "which stay on this device": bliver på denne enhed, auf diesem Gerät bleiben, se quedan en este dispositivo, restent sur cet appareil, restano su questo dispositivo, op dit apparaat blijven, blir på denne enheten, ficam neste dispositivo, stannar på den här enheten.
  - "may keep … for a while": kan beholde … et stykke tid, eine Weile behalten kann, puede guardar … durante un tiempo, peut garder … quelque temps, può conservare … per un po', een tijdje kan bewaren, kan beholde … en stund, pode guardar … por um tempo, kan spara … en tid.
  - "figures and names go to our server": each names both the figures and the names, and the server as ours.
- **Other claims that nothing is sent:**
  - yearcard.js:4-7, yearlink.mjs:3 and server.mjs:1015 now say no record is kept and the picture is cached a while, which is true of the code.
  - README:1746-1756 says the saves stay on the device and the figures and names go to the server.
  - The remaining "stay in this browser" texts are about the saves, not the card.
  - Left as it was: the design spec of 7 December (docs/superpowers/specs/2026-12-07-christmas-design.md:40, "Nothing goes to the server."). It is a dated design document, not text a player reads. It could carry a dated note pointing to README's "The card's link".
- **For the owner, not filed:**
  - "your saved games, which stay on this device" is not true for a player with Cloud Saves, whose saves are also in the site's storage. Drawing the card moves none of them, so the sentence is about the card's source, not a promise. If it should hold for every player: "which the card only reads".
  - "To make the share links" is true: the figures go when the card is drawn, so that the link is ready when the player taps an icon. Even a player who never shares sends them once.
- **What can a player no longer see or do?** Nothing: only the note's words change.

Runs at a79df616:
- npm test: 601 pass, 0 fail, after `npm ci` from the branch's lock. With a node_modules that lacks @napi-rs/canvas, "the PNG: 1200 x 630…" fails as expected; that test needs the module, as CI installs it.
- I18N_STRICT=1 i18n-check: all ok.
- christmas-check: 93 ok, 0 FAIL (the note's words and the layout at 320, and pt at 360 and 390).
