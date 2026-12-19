# Marketing notes: rules for the channel and its videos

Kept with the plan (plan.md). The owner's rules, as passed on by the orchestrator, newest last.

## Every YouTube description
- Carries the Buy me a coffee line, word for word, in every description (the owner, 19 December 2026):
  `Like it? Buy me a coffee: https://buymeacoffee.com/cm0102`
- Ends with the channel's footer: unofficial fan project, not affiliated with Sports Interactive, SEGA, Eidos or Square Enix;
  Championship Manager is a trademark of Square Enix; the music line ("Matchday Manager", made with Suno).
- Links to the site as https://cm0102.app (never the old fly.dev address).
- Any price or "members only" claim is read from the code (`cloud.mjs` price, `editor.js` access, `scout.js`), never from memory.
  A feature with an opening day ahead says "Club Legends first, everyone from <date>" (the live /api/me `early.features`).

## Every video
- The site's logo on the first and last card; the slogan card just before the end logo:
  "The legendary game. Right in your browser." (the constant `SLOGAN_TEXT` in `web/test/videos-compose.mjs`).
- Music: the repo's "Matchday Manager" takes (`web/test/video-music/`).
- A new game made for the recording (manager Sam Demo, `web/test/make-video-save.mjs`), never a player's save.
- Members-only parts are marked "Members only" on screen and in the description.
- Every upload is unlisted first; the owner makes it public. No video, save or screenshot of the game goes into git.
- Checked on a captured frame for every caption (does the screen match the words?) before it is handed over.
