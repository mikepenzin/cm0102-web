# Review: claude/online-save-screen-stall (2026-12-21 20:34 UTC)

Branch claude/online-save-screen-stall, head de57bbcdf86720b564499b8371cda70c41505bba, five commits on main 91a7311b:
bfb94370 (failing test), e0b300f1 (page log), 96a919d4 (the fix), 2549d408 (reload-resume script), de57bbcd
(investigation). Full review: it touches engine code, saves and online play. No findings. Notes below; one item is open, as
the author says too.

## 1. The original's two addresses, and where the redraw can run
- Auto Save, cm0102.exe 3.9.68. At 0x7617d5..0x7617d8 it calls save_game_data(path, 0x16). At 0x7617e0..0x7617e2 there is
  "test eax,eax; je 0x7617f6". At 0x7617e4..0x7617ec: push ebp (0, as the stores at 0x761814 show), push 1,
  mov ecx,0xb74450, call 0x802d00. So redraw_screen(1, 0) runs on 0xb74450 after a good save only. The failure path
  (0x7617f6..0x761848) clears 0xdd7134 and 0xdd7138 and shows its own error screens (0x826a60, 0x826ce0).
- Save Game: 0x76286e..0x762877 is the same call, push 0, push 1, ecx 0xb74450, call 0x802d00.
- net_session.c web_save passes args {1, 0} with ecx = 0xb74450. rt_callback's args[0] is the first stack argument, as
  {path, SAVE_FLAGS} shows for 0x82e430, so this is the original's call. The Cpu is saved and put back around it, as in
  assistant.c and best_xi.c.
- What 0x802d00 does with (1, 0):
  - It returns at once when the current channel's display has +0x12f53d set (0x802d0d..0x802d27).
  - Otherwise it writes opcode 9 into the packet (0x802da4..0x802dae).
  - It goes over the 16 channels (0x802dcb..0x802e9b). An active remote channel gets the packet sent (0x77ac30, 0x802e1d).
    A local channel gets it played here (0x564080, 0x802e05), because the second argument is 0 (the jne at 0x802def).
  - So it is all active channels, the host's own included. The comment's "(all channels, remote only)" is not right: with
    0 as the second argument the local channel is drawn too. The code does what the original does; only the comment's
    words are off.
- Where it can run: only net_session_screen_idle, at the screen loop's poll (user32.c:1687, SCREEN_LOOP_POLL). There it runs
  only when leave_save_may lets the save run: hosting, a human turn, not in the day's work, a season game on, not unwinding.
  That is where the host could press Save Game itself, and the original redraws there in the same way. So:
  - in match processing and the day's work it cannot run;
  - with a menu or dialog of the screen open, it runs only at the screen loop's poll, as Save Game would;
  - a guest who is joining or leaving gets the opcode 9 only once its channel word (+0x380a) is above 0. That is the
    original's rule after an Auto Save.
- Not run by me: an online save with a dropdown open, or with a guest in Waiting For Players. The author lists these as not
  covered too.

## 2. A failed save, and the last good one
- web_save gives the page what save_game_data returned. save_online passes it to net_web_online_saved, and
  reloadpause.saved(ok = false) keeps state.files of the last good save (reloadpause.js:57..63).
- reloadpause.test.js: 9 of 9 pass on de57bbcd. The new test fails on 91a7311b's reloadpause.js. phonehost.test.js passes.
- On the original's save, which I read for this: with option flag 0x20000000 (as in the browser: the test makes a save
  fail through /user/temp_save_file.sav), the save writes "temp_save_file" (0xa81cf4) first. It deletes and renames the
  target only at the end (0x82f5ca..0x82f684, DeleteFileA through 0x94643a, then 0x945ba4). So a failure while writing
  leaves "<game> (online).sav" whole, as the author's --failing run shows.
- Two early refusals delete the target itself before anything is written: 0x82e65d..0x82e668 (sets 0xdd7134) and
  0x82e68d..0x82e694 (sets 0xdd7138), both "push esi" with esi = the target path. They depend on 0x7a1820 (GetVersionEx)
  and 0x7a1710 (GlobalMemoryStatus, in MB) under option flag 0x40000000. Our runtime answers those with fixed, large
  values, so this should not happen in the browser. If it ever did, the online file named in the resume note would be gone.
  That is not new with this branch, and not a finding. A later guard could check that the online file still exists before
  "Resume your online game" is offered.

## 3. A real 3.9.68 guest
Nothing new goes on the wire. Opcode 9 is the original's own redraw packet. It is sent by the original's function, through
the same send (0x77ac30), as a 3.9.68 host sends after its Auto Save and after Save Game. A real guest's joiner loop
(0x7fdc00; the flag +0x12f551 at 0x7fdef1) is the code the browser guest runs translated. That is why the author's browser
guest shows the stall and the fix; a real guest should show both the same way. No run covered a real guest.

## 4. Does it explain the report
- The box, the full bar, and the mouse doing nothing until a screen is built: yes. Code and runs agree.
- "The guest seemed to work meanwhile": still open. One account fits the code. A guest whose input was already on its way
  when the save started gets a new screen from the host's answer. A new screen sets +0x12f551 again (0x567439..0x567494),
  so that guest goes on while one who sat still does not. There is no log of that evening to say which.

## 5. browser_reload_resume.mjs (2549d408)
The one change adds yearInvite: false to the stand-in files.json. loader.js:2577 reads it, and it turns off only the
"Your 2026 in CM" card and pill (yearInviteStep). No check of the script is changed or removed. It weakens nothing.

## 6. What can a player no longer see or do
Nothing is taken away. The box now goes after the save, as in the original, and a failed save is no longer reported as
saved. Changes a player can notice:
- A failed online save is no longer offered as the career to resume.
- A phone host's failed save on leaving the page is logged as failed.
Both are corrections. The save interval and the box during the save are unchanged.

## Checks
- Read: every changed line; the original's 0x7617c0..0x761850, 0x762850..0x762880, 0x802d00..0x802eab, and
  0x82e430..0x82f710 (the save).
- Run on de57bbcd: reloadpause.test.js and phonehost.test.js (22 pass), and the fail-first of the new reloadpause test.
- Not rerun: npm test, page-check, online-check, phonehost-check, browser_online_save.mjs, browser_reload_resume.mjs and
  gcc -E. These are the author's runs: engine builds, real data.
- The owner asked for no merge or deploy without their yes.
