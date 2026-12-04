# System improvement ideas

5 December 2026. Ideas for how the app runs: speed, crashes, saves, the server, the admin page, the checks. What
players get is in `ideas-features.md`.

Each idea says what it fixes, the reason, and a rough size (S: days, M: a week or two, L: more). Checked against the
code: none of these exists today. Most need no early access (players see no new feature); one that adds something
players see goes through the skill `early-access` as any feature.

## Speed and the engine

| Idea | What it fixes | Reason | Size |
|---|---|---|---|
| Engine in a Web Worker | the page freezes while the game works (a day of matches, a save) | web/README.md "Not yet": the engine runs on the page's main thread; a worker keeps the page's buttons, progress and the keyboard alive | L |
| Real Asyncify build on an iPad | the Safari engine is checked with the stand-in engine only | web/README.md "Not yet": its size, speed and memory on a real iPad are unknown | M |
| Measure speed per device | no numbers for how long loading, a game day and a save take on each kind of device | report them with the statistics (with consent), shown on the admin page; a slow device class shows before players complain | M |
| Faster first load | the first visit downloads the whole game | load the files a new game needs first and the rest while the player reads the first screens; measure before and after | M |

## Crashes and error reports

| Idea | What it fixes | Reason | Size |
|---|---|---|---|
| Group reports by cause | the same crash shows as many reports | a signature from the error text and the last log lines groups them; the admin page counts players per group and sets one state for the group | M |
| Tell the player when it is fixed | a player who sent a report hears nothing back | when a report goes to Fixed, the player's next visit (or an email, if they agreed) says it is fixed in this version | S |
| Replay a crash from its save | each crash is reproduced by hand | a report carries the save; a check loads it in the engine at the server (or CI), plays the days to the crash and says whether a new build still crashes | L |
| A bundle for "Ask Claude" | a report in the Ask Claude state is read by hand through the support token | a command that fetches the report, its log tail and save into a folder for a session, so a session starts from it in one step | S |

## Saves and storage

| Idea | What it fixes | Reason | Size |
|---|---|---|---|
| Check a save after each write | a save broken by a full disk or a closed tab shows only when loaded | read back its header and size after writing, and keep the older copy until it passes | M |
| Storage nearly full warning | the browser deletes or refuses data when its quota is spent | the page asks for persistent storage already; it can warn at 80% of the quota with what takes the space | S |
| Cloud Saves conflict | two devices change one save between syncs | show both (date, game date, device) and let the player keep one or both, instead of the newer winning | M |

## The server

| Idea | What it fixes | Reason | Size |
|---|---|---|---|
| Backups of the server's data | the accounts, report states and statistics are on one Fly volume | a nightly copy to Tigris, kept 30 days, and a tested restore | S |
| A check after each deploy | a deploy that breaks the page is found by players | `release.sh` ends with a check of the live site: the page loads, the engine starts, `/api/me` answers, the version is the new one | S |
| Security headers | the page sends no Content-Security-Policy | a CSP (scripts from the site and the payment provider only), and the other usual headers; check that Paddle and Google sign-in still work | S |
| Limits on every route | some routes have limits (share links), others not | one limiter per account and address for the routes that write | S |

## Checks and the code

| Idea | What it fixes | Reason | Size |
|---|---|---|---|
| Nightly long checks | the same-save and match checks run when someone remembers | a nightly CI run of the long checks on main, with a message when one fails | M |
| Screens in every language | a long text breaks a layout in one language only (the ⋯ on a phone) | a picture of each main screen in each of the ten languages at phone and desktop width, compared with the last good one | M |
| Name more functions of the map | about 5,300 functions are named; most patch addresses fall in unnamed ones (`patcher/`) | a sweep of the functions near the patch addresses first, so each patch feature starts from named code | M |
| Translations check on the admin page | a text missing in a language is found by CI only | the admin page lists the texts each language lacks, for Mike or a helper to fill | S |
