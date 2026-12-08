# Buy Me a Coffee post, Tuesday 8 December 2026

What's new since the 6 December post. Paste the title and the text into a new post. Visibility: public. No pictures
this time: the Create club and Create player tabs need the game's own files to show a real squad, and nothing from a
player's save may go in a post. The days when everyone gets each thing are the live site's early access days of
8 December (/api/me); if one moves on the admin page, change it here before posting.

---

**Title:** What's new: create your own club, a History appearances option and a few fixes

Hi everyone,

Another busy few days, and again a lot of it started with one of you. Thank you for the reports and the ideas. 💚

**🏟 Create your own club** (Club Legends first)
Ever wanted to put your own club into the game? In Squad Hub, open a data set and you'll find two new tabs.

*Create club* takes over a club of any league. You pick its style (professional, semi-professional, amateur or
youth-driven), give it a name, a ground and kit colours, and the game makes a squad of new players for it. Don't like
one of them? Make him again, or make the whole squad again.

*Create player* lets you make a single new player by hand: names, nation, positions, ability and attributes, and the
club he joins.

One of you asked for this, and a supporter is already testing it with us. Thank you! 🙌

**📋 History appearances** (a new option)
On Player History, a player's appearances can now show as one number, or league games only. Starts (subs) stays the
default, so nothing changes unless you want it to. You'll find it in Settings, Patches.

**🔧 Also fixed**
- The player profile with Large text no longer needs a scrollbar for its attributes when the attribute groups are off.
  Everything fits in one view again, as one of you told us it used to.
- Some saves stopped on a day when a club's reply to a contract offer came for a person who wasn't in that offer. The
  game now leaves that reply out and plays on.
- If your browser can no longer read one of your saved games (it happens when a file the browser pointed to has
  changed or gone), Saved games now says so by name and lets you remove it, instead of the game stopping. Upload a
  copy to bring it back.

**Who has what, and when**
- Everyone, now: the fixes above.
- Club Legends now, everyone from these days:
  - 21 December: History appearances
  - 22 December: Create your own club (the Create club and Create player tabs)

Club Legends get to try things first and tell us what's broken. Everything reaches everyone a week or two later.

Which club would you make first? Tell us in the comments, we'd love to hear. ⚽

See you on the touchline,
The CM 01/02 Web team

---

Sources (for the team, not for the post):

- Create your own club, Create player: web/features.js `own-club`; web/README.md lines 1088-1112 (Create club, Create
  player); commits 8b508c0, 392791e, cc1d9d0, e34bdcd, 55eae8d. Days: live /api/me 2026-12-08, own-club 2026-12-22.
- History appearances: web/features.js `history-appearances`; web/settings.js lines 61-62 (Starts (subs), Total, League
  only; the post says "one number, or league only"); commit 75a6f47. Live day 2026-12-21.
- Profile scrollbar: 74ea9b5 (groups.c, profile_fit_run: Large text, groups off), merged in 4541dcc, on main.
- Contract reply crash: 66e92d9 / cad097c (handle_player_accepted_terms 0x8c2180), merged 998018c, "as deployed to the
  main site" in 994e325.
- Unreadable saves: b444ea2, e6f6459 (web/README.md lines 226-240). The code is about Chromium records pointing to
  files; it is NOT an iPad / cleared-storage fix, so the post does not say iPad.
- Left out on purpose: pause on injury levels (preview), Christmas, the preview site, Paddle, account and deletion
  internals, What's new panel and the Help version line (not checked as live-visible).
