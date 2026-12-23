# Error reports by cause: comparison and design

The owner, 22 December 2026: an error report system like the one of his other project. That project is private: this
document names what such a system does, in our own words, and nothing of its code, texts or settings.

Today's code, read for this: `web/stats.mjs` (report, send, states, answers, errorsList, mergeStats), `web/server.mjs`
(`/api/report*`, `/api/admin/errors`, `/api/admin/report*`), `web/loader.js` (`fail`), `web/stats.js`, `web/report.js`,
`web/answers.js`, `web/admin.html` (Errors tab), `web/admin-tools.mjs`, `web/admin-actions.mjs`, `web/admin-mcp.mjs`.

## 1. Comparison

| Feature | The model | Ours today | Decision |
|---|---|---|---|
| Grouping by cause | Same kind, place and message with the varying parts blanked; count, people, first and last time, versions | The Errors tab groups by the exact message, six groups, no first time or versions. "memory access out of bounds" is one group whatever crashed | **Adapt**: our causes are game addresses, the original's file and line, and so on (section 2) |
| A state for a whole cause | Setting it sets every report of the cause | Only ticked reports, 100 a request | **Adapt**: a record for the cause, so a later report from an old tab takes its state too (section 3) |
| Fixed in a version | "In the live one" or "in the next one" | None | **Take**, and any version the server has run can be named |
| Opens again by itself | Only when the new report's version is known to have the fix; "can't tell" is a mark, not a reopening | None: each new report is Open, from an old tab too | **Take** (section 3) |
| History of states | The last state, who and when | The same | **Go further**: the last ten, as the task asks |
| Two servers, two admins | A database | Answers are safe (If-Match). States are not: two machines at one instant, the later write wins | **Fix**: states and causes are written as the answers are |
| Sender's own reports | A list with a plain state and the answer | Only the answers, in Help | **Take**, second branch, Club Legends first (section 5) |
| Notice to the owner | A message for each sent report, a daily limit | The same (`notify.mjs`, 30 a day) | **Have it**. **Add**: a notice when a fixed cause comes back, one a cause and version |
| Limits | A day's total and a person's | Sent: 200 a day a machine, 40 saves. Automatic: 3 a visit, no limit on the server | **Adapt**: at most 20 automatic reports a person and cause a day are stored (60 a person in all, the first of a cause always), the rest only counted. Sent: 20 a person a day, the text kept in the browser |
| Duplicates on the page | The same message once a visit | Not dropped | **Leave**: here a stop ends the game, so a second one is a second stop |
| List kept | All of 90 days | The last 200 of both kinds: automatic ones push out what people wrote | **Adapt**: the last 200 automatic and the last 200 sent |
| Admin filters | State, kind, version, search | State, sent, search, person | **Adapt**: add cause kind, "came back" and engine |
| Report detail | State, who set it, fix, answer, copy, download | Log, copy, download, save | **Adapt**: add the cause and the history |
| Problem or idea on sending | The sender chooses | The admin sets Feature request | **Leave**: one more question to a player who is stuck |
| Deletion after 90 days | Yes | Yes, with states and answers | **Have it**; causes go the same way |

## 2. Causes (`web/causes.mjs`, pure)

`causeOf({ message, where, log, sent, key })` gives `{ v, id, kind, label, known }`. `id` is a hash, `label` is scrubbed
(`redact.js`, then addresses of pages, hashes and numbers blanked), `v` is the number of the rules.

| Kind | Made of | Known |
|---|---|---|
| `box` | The original's error box: file and line | yes |
| `crash` | The class of the trap (Chrome, Firefox and Safari word it differently) and the first game function of the stack, `f_<address>`, with our own function above it when there is one | yes |
| `crash`, no game function in the log | The class of the trap only | **no** |
| `badcall` | The game address a bad call came from | yes |
| `memory` | "heap full"; the browser gave no more; the build's own heap: three causes | yes |
| `stop` | Sudden stops, one class | **no** |
| `device` | This browser cannot run the game, by the reason | yes |
| `page` | The box's title and text without what varies, and the page's file and function when a stack is there | yes |
| `note` | A report from Help: each its own | **no** |

- Both engines keep the game's function names, so a crash in JSPI and in Asyncify has one id. Without an address
  nothing is claimed.
- `known: false` is a class, not a cause: it is listed and counted, but takes no state and no fix. Its reports are set
  one by one or ticked, as today. So two faults with the same text are never closed together.
- A report sent from an error box joins the cause of that box.

**Old reports.** The list entry of a new report gets its cause when it comes. An old entry gets it the first time an
admin asks for the list: from its message, or, when the address is in the log only, from its file, at most 24 files a
request; the result is kept in the entry. Nothing is read at a start, and 200 entries are done after a few looks.

**Counts.** `stats.json` gets `causes: { id: { days } }` (kind and label come from the reports), merged between machines as the day counts are,
so a count is right beyond the 200 listed. Days older than 90 go; at most 500 causes.

## 3. States, fixes and coming back

`reports/causes.json`: `{ id: { history: [{ state, at, by, fix?, auto? }] } }`, the last ten, the last one counts.
`reports/states.json` stays as it is; the last ten states of a report are in `reports/history.json`, which only the new
server writes (a server of before writes a line of `states.json` whole and would drop them; it may run beside this one). **The newest decision wins**: a report's own
state when it was set after the cause's, else the cause's, else Open. All states set until now stay valid as they are.

`reports/versions.json`: what the server really ran. Each start adds its release, engine versions and game version with
the time it was first seen, live and on the preview apart (their order differs). A `fix` names one of them:

- `live` or `preview`: in the version that site runs now; `next`: in the next live one; or a release or an engine version of the list.
  Anything else is refused.
- A report's version **has** the fix, **lacks** it, or **can't be told**. By the release when the report says it, else by
  its engine: an engine that ran before and after the fix can't be told. An engine built before the fixed one lacks it.
- *Has it* and newer than the decision: the cause opens again (`auto`, in the history, with the version). Reports
  covered before keep their state.
- *Lacks it* (an old tab): takes the state Fixed. Nothing opens.
- *Can't be told*, or fixed with no version: stays Fixed, marked "reported again", and the admin page shows it
  under Open too, so that it is seen.
- No fix, No need to fix, Feature request, Ask Claude: a new report takes the cause's state.

Every file is written with If-Match (`web/sharedfile.mjs`, the way the answers have today, for all four files): a
write that another came before reads again and applies its change again, three times, else it says so (503).

## 4. Admin page, support token, admin MCP

- Errors tab: "Causes", with "Messages that come most" folded under it: kind, title, count, people, first and last time, versions, marks
  (came back, reported again), a state with "fixed in", the history. A click filters the list, as now. The list, ticking,
  answers and dialog stay.
- `GET /api/admin/errors` answers as before plus `cause`, `back`, `again` on a report and a `causes` list; `PUT` also takes
  `{ cause, state, fixedIn? }`. The support token has the same two methods as now.
- Admin MCP: `investigate` gives causes, `set_states` takes a cause with a fix. No new tool. A label can hold a sender's
  words, so it is under `untrusted` (C225); ids, kinds, counts and marks are the server's.

## 5. What a player will see (second branch, Club Legends first, `my-reports`)

In Help, under "Answers to your reports", **Your reports**: each report they sent, its day, the start of what they wrote,
its state, and whether it has an answer (the answers stay in the list above). Words: *Received* (Open, Ask Claude), *Fixed*, *Fixed in the next update* (named version not
live yet), *Noted as an idea* (Feature request), *Closed* (No fix, No need to fix). Automatic reports are not listed. The
answers stay for everyone, as now.

Signed in: the account's own, from the session. Signed out: the ones with that browser's random id, sent only when the
statistics are allowed, as the answers do. No address takes a report's key or anyone's email. The server checks the early
access day too.

## 6. The owner's answers (22 December 2026)

Yes to all four: the five words a player sees for a state; the page's release in automatic reports, with a line in the
privacy page whose words he sees before the main site; 20 sent reports a person a day, with a clear message and nothing
written lost; a notice to his webhook when a fixed cause comes back, one for a cause and release, nothing personal in it.
Everything runs on the preview only until he says so, so it works beside the live site's older server on one store
(web/README.md, "Causes of error reports").
