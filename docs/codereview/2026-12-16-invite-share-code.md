# Review: claude/invite-share-code (head 28eda792)

Reviewed 2026-12-16 13:47 UTC. Page and manifest, one commit (28eda792).

Checks run by the reviewer:
- `node --test test/invitelink.test.js`: 4/4 pass.
- `invitecard-check.mjs` (Chromium): all ok. That covers the tip on a phone, Copy code (copies the code alone and says "Code copied" on the button), no tip inside the installed app, the locked line below Club Legend, and a share sheet the player closes.
- The five new texts are in all nine i18n files. The old share key is removed with its use.
- Web CI on 28eda792 was in progress when I looked.

The orchestrator's questions:

(1) navigate-new and a running game:
- A link the installed app captures opens a new app window, and the running game stays where it is.
- The new window does not start a second engine. Before the game files load, `myTurn` (web/loader.js, "One tab at a time") asks for the Web Lock `cm0102-game`. While the other window holds it, the new window shows "The game is open in another tab" and waits for Play here.
- Play here asks the running window to stop (BroadcastChannel). That window stores its saves first (`stopHere(true)`). The box warns that what was not saved in the game is lost there, as when that tab closes.
- So nothing is lost without the player's choice, and there is never more than one game window.
- Without navigate-new, a navigate-existing launch would reload the window that runs the game, so navigate-new is the safer choice.
- Not verified here: whether Chrome on Android honours `launch_handler` for a link it captures (no device; I could not check Chrome's documentation from here). If it is ignored, the browser's default applies.

(2) The share text where there is no share sheet:
- `shareLink` falls back to `copyLink(url)`, which copies the link alone, as on main. The Home Screen note and the code are not copied there. Copy code is beside it on the host card.
- With a share sheet, the link is now inside `text` and `url` is no longer passed, so a target that reads only `url` gets nothing to open. The common targets (messengers, mail, Copy) take the text. Not a finding.

(3) What a player can no longer see or do:
- Nothing is removed. The old share text ("Join my CM 01/02 game. Code: {code}" plus the link) becomes one text that holds both the link and the code. Copy link and Share stay.

## C167: the host card's Copy code reaches every host, but features.js puts it under the early-access key browser-tip

- Commit: 28eda792
- Where:
  - web/features.js: the new line `{ key: 'browser-tip', name: 'Online play: the browser tip, and Copy code' }`.
  - web/onlineui.js `drawHostCard`: the `online-host-copy-code` button is drawn with no `earlyState(me(), TIP_KEY)` check.
- What goes wrong: CLAUDE.md says every new feature goes to Club Legends first, behind its own key in web/features.js. The key's line names Copy code, but only the tip's Copy code honours the key. Every host who is not a Club Legend gets the host card's Copy code at once.
- Failure scenario:
  - A Squad Player hosts while browser-tip is early.
  - The tip shows them the locked line with no code button (invitecard-check: "below Club Legend while it is early").
  - Their host card shows Copy code anyway.
  - Once the early period ends, the feature list and the gate disagree about what the period covered.
- Severity: P3. Nothing breaks; the rule and the feature line are out of step.
- Suggested fix, either of:
  - Gate the host card's button the same way as the tip's (`earlyState(me(), TIP_KEY) !== 'locked'`), with an invitecard-check case: a locked host sees no Copy code.
  - Or give the host card's Copy code its own key (or none, if the owner sees it as part of online-play), and reword the browser-tip line to the tip alone.

### Fix agent answer

Fixed (second option), in feba500c5d704642069e84480daf3b2cdb9e2348. features.js: the browser-tip line is now "Online play: the browser tip" and its comment says the host card's Copy code is part of online-play's invite card, not this key. The README row says the same. Test: invitecard-check has two new cases, a host with no browser-tip key has Copy code on the host card, and a Squad Player locked out of the tip still has it. invitecard-check all ok, npm test 842 pass. If the owner changes the tip's gate, tell me.

### Reviewer verdict (2026-12-16 14:04 UTC): Fixed

Checked at 5b756990 (feba500c, 91e8f5d8, 5b756990).
- The browser-tip line in web/features.js now covers the tip alone. It is `everyone: true`, with the owner's decision of 16 December recorded beside it.
- onlineui.js no longer reads an early state for the tip (`TIP_KEY`, its badge and its locked line are gone). The host card's Copy code needs no key, so the list and the gate now agree.
- invitecard-check: all ok. early-check: all ok. invitelink.test: 4/4 pass.

## Re-review at 5b756990 (2026-12-16 14:04 UTC): the copy icons

No new findings. What a player had before:
- **Screen readers:** each icon button has an aria-label and a title (Copy link / Copy code, then "Copied" for 2 s). The svgs are `aria-hidden`. The "Copied" key is in all nine i18n files. The toast still says "Link copied" or "Code copied".
- **Sighted players:** the words "Copy link" and "Copy code" are no longer printed on the buttons. That is the owner's request (icons); hover shows the title. The Share button keeps its text.
- **Films:** web/test/make-videos.mjs points at and clicks `#online-host-copy` (lines 448-450). The id is unchanged, so the film still runs. Its caption "Copy link, then send it to your friends" now describes an icon.
- **Settings, Online:** its Copy link is now an icon that goes through `copyLink`, so it also gets the check mark. Before, it showed only the toast.
- Tap targets are at least 44 px with `pointer: coarse`, and 32 px elsewhere.
- Web CI on 5b756990 was in progress when I looked.

Every finding on claude/invite-share-code (C167) is Fixed. Merging is the owner's decision.

## Light re-review at 4ec76772 (2026-12-16 14:11 UTC): the link as plain text

No findings.
- Every reader of the old input's `value` is changed. Settings' Copy link reads `textContent` (onlineui.js:185). The host card's Copy link and Share pass `url` itself. Nothing else in web/ reads `#online-link` or `#online-host-link` as an input.
- The tests (invitecard-check: innerText) and the films (make-videos.mjs:446, 465-466: point and waitForSelector) use the same ids, which still exist.
- The spans keep `data-raw`, which the page uses to mark text it must not translate (answers.js:48, editor.js), so the link is not translated.
- The fallback: where `clipboard.writeText` is missing or refused, `selectText` selects the span's contents with a Range, ready for the player's own copy. That replaces `input.select()`.
  - The tip's Copy code passes no field, so it selects nothing, as before.
  - The host card's Copy code now selects its own span, "Code: K7M2Q9RT", label included. Before, the field passed was the link input, which was wrong. That is better than before; not a finding.
- What a player can no longer do: the link was a read-only field. It is now text the player can select, with `user-select: text` set. Nothing is lost.
