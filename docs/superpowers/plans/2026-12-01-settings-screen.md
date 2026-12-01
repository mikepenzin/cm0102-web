# Settings screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One Settings screen (Account and Options tabs) that holds the page's settings and the game's options; Help keeps only help.

**Architecture:** The Account dialog (`#account`) becomes the Settings dialog: a tab bar, the Account panel (account.js as it is) and a new Options panel (settings.js). Language, Colours and Statistics move out of Help into Options with their ids, so their code stays. The game's options go through two new engine functions (web_options.c): the page reads the values and asks for a change; the runtime holds a change and applies it the next time the game waits for the player (user32.c idle_rest), through the same apply as the game's options box (options_screen.c).

**Tech Stack:** C runtime (Emscripten), plain ES modules, Playwright checks with the stand-in engine.

**Spec:** docs/superpowers/specs/2026-12-01-settings-screen-design.md

## Global Constraints

- settings.txt only through options_set (keeps the player's lines, temporary file and rename).
- A change from the page does exactly what the same change in the game's box does, applied when the game next waits for the player.
- Every text a player reads in ten languages (web-languages skill); the game's box stays English.
- web-checks skill before the push.
- Remember window and Save folder are not on the page; Best attributes is the page's Colours row.
- Help keeps **Colours** as a shortcut to that row (supporter emails name Help, Colours): one control, its access rules
  unchanged; it lands on the choice or its access line, checked on a narrow phone (settings-check).

## Review Focus

- A change made while a day is processed or a match plays is held, not applied mid-work.
- Opening Settings before the game started shows "Start the game to change its options", no rows, no engine call.
- Every place that opened Account (sign-in links, draw, membership, early-access lines) opens the Account tab.
- Help no longer has Language, Colours or Statistics, and texts that pointed to "Help, Statistics" say Settings.
- The game's box and the page agree after a change from either side (the page asks the engine at each open).

---

### Task 1: Engine: read and change options from the page

**Files:**
- Modify: `src/recomp_rt/win/options.c`, `options.h` (`options_find(name)`, `options_check(id, value)`)
- Modify: `src/recomp_rt/win/options_screen.c` (`options_screen_apply(id, word)`: the box's own apply, used by its click and by the page)
- Create: `src/recomp_rt/win/web_options.c` (`rt_web_options`, `rt_web_option`, `web_options_idle`)
- Modify: `src/recomp_rt/win/user32.c` (idle_rest calls `web_options_idle()` when the game waits: widget 0xffff, no buttons, no queued input)
- Test: `tests/options/test_options.c` (options_find, options_check)

**Interfaces:**
- Produces: `const char *rt_web_options(void)`: lines `name=value` of every option, a held value in place of the file's; `int rt_web_option(const char *name, const char *value)`: 1 held, 0 refused.

- [ ] Write the test: options_find("uncapped_attributes") is OPT_UNCAPPED_ATTRIBUTES, unknown -1; options_check accepts "on", refuses "maybe"; neither changes a value. Run, see it fail to build.
- [ ] Implement options_find and options_check; run options_test: ok.
- [ ] Move the box's apply into options_screen_apply (options_set, the old value back on a failed write, the log line, win_sharp_picture_changed); its click calls it.
- [ ] web_options.c: hold (id, word) per option; web_options_idle applies the held ones through options_screen_apply; rt_web_options writes the lines (held value first). Build the native program and options_test.
- [ ] Commit.

### Task 2: Page: the Settings dialog

**Files:**
- Modify: `web/index.html` (the `#account` dialog: title Settings, a tab bar Account/Options, `#account-panel` with the old body, `#settings-options` panel; the gear button `#settings-open` next to Help; Language, Colours, Statistics blocks moved from Help into the Options panel under "This page"; a Help line with a link that opens Settings; "Help, Statistics" texts say "Settings")
- Create: `web/settings.js` (`mountSettings({ module, isRunning, log })`: tabs, open(tab), the game group)
- Modify: `web/account.js` (open() selects the Account tab; the Close button is the dialog's one)
- Modify: `web/loader.js` (mount settings; the engine's state for the game group)
- Modify: `web/test/fake-emscripten.js` (`_rt_web_options`, `_rt_web_option`, the stand-in's own option values)

**Interfaces:**
- Consumes: Task 1's two functions, through `M.ccall`.
- Produces: `settings.open('account' | 'options')`.

The game group's rows, in the box's order and groups (options_screen.c rows), with the box's notes: Screen: Display mode (widescreen/classic, "When the page loads again"), Sharp picture, All sound ("When the page loads again"), Attribute colours, Condition colours, Foreign colours, Match columns, Attribute groups. Game: Space to continue, Shortcut keys, Clickable names, Team views, Full player search, Faster holidays, Save backups, Changing rules. Network: Online play. Squads: Squad numbers 1 to 99, Attributes above 20, School: wonderkids only. A change shows "Applies when the game next waits for you" until Settings opens again.

- [ ] Write web/test/settings-check.mjs first (below), run it: fails (no gear).
- [ ] Build the dialog, settings.js, account.js and loader.js changes; run settings-check: passes.
- [ ] Commit.

### Task 3: Texts, checks that moved, docs

- [ ] web-languages: i18n-delta, translate the new texts (a helper with the brief), table checks, I18N_STRICT test, i18n-check sweep.
- [ ] Update the checks that used Help for Language, Colours or Statistics (grep web/test for help-lang, help-colours, help-stats, "Help, Statistics") and those that open Account; run the web-checks skill's list.
- [ ] web/README.md: Settings section; Help section trimmed.
- [ ] Commit and push.

## settings-check.mjs (Task 2's test)

With the stand-in engine and demo-site: the gear opens the dialog on Options; the Account button opens it on Account
with the account body; Help has no #help-lang, #help-colours, #help-stats; before the start the game group says
"Start the game to change its options"; after the start the rows show the stand-in's values; switching "Attributes
above 20" calls `rt_web_option("uncapped_attributes", "on")` and the row shows on with the held note; Language from
Settings changes the page's language; no page errors.
