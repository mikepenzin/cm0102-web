# Review: claude/online-video-minutes (light pass, 2026-12-21 20:06 UTC)

Branch claude/online-video-minutes, head 10848d72233f36c52dcc61924788fb764e65d44f, one commit on main ad593842. It changes
only web/test/make-videos.mjs: two captions of the online-pc-address film go from 2 to 10 minutes, and there is a new wait
that fails the recording unless the card says "within 10 minutes". No findings.

The 10 minutes, checked against the code at 10848d72:
- The relay: onlinepc.mjs:33 sets ARM_SECONDS = 600. armSecondsOf (onlinepc.mjs:38..42) returns it when no value is given,
  and otherwise keeps the value between 120 and 1800. The live relay passes CM_ONLINE_PC_ARM_SECONDS (online.mjs:810..813).
  web/deploy/README.md:567 gives 10 minutes as the default, and :552 shows how to change it with a secret. The film's local
  relay (video-site.mjs createOnline, pc: { address, arm, proxyProto }) passes no armSeconds, so it arms for 600 s.
- The page: pcMinutes (onlineui.js:662) is max(2, floor(armSeconds / 60)), so 600 s gives 10. That n fills step 3's title
  "In the PC game, within {n} minutes" and its lines (onlineui.js:702..710). On the invite card step 3 is inside
  ol#online-invite-pc (onlineui.js:882, 887), so the new wait on that element reads the same n.
- The guard: if the live relay's secret is ever set to something else and the film is recorded against it, the wait stops
  the recording instead of letting the captions disagree. The captions hold a fixed "10", so this guard is the right check.
- Not run: the recording itself (it needs the live engine files; the author ran node --check only).
- What can a player no longer see or do: nothing; recording script only.

### Reviewer note (2026-12-21 20:07 UTC)
A correction to the guard line above. The film is never recorded against the live relay: its lobby and relay are the local
ones made by video-site.mjs. So what the wait really catches is a change to the default (onlinepc.mjs ARM_SECONDS) or to
pcMinutes that the captions have not followed. The conclusion is the same: no findings.
