# Remove Paddle: review (2026-12-07 20:11 UTC)

Branch: claude/remove-paddle @ f24c7446 (61d7700 and two merges of main, ab178af). No findings.

The checks: npm test 422 pass, 0 fail; I18N_STRICT=1 i18n-check all ok; cloud-check all ok (124 ok lines). That
includes "nothing to buy on this server: said so, no buy button" and "no payment provider's script loads".

What the orchestrator asked about:
- **Buy Me a Coffee, gifts, prizes and hand-set plans: unchanged.** planOf (cloud.mjs) loses only the Paddle branch:
  `paid` now starts null, and the membership, the gift (grants/ or a.given), the prize and isAdmin are read as before.
  A hand-set plan was `(subOn && !a.paddle)` and is now `subOn`. That is the same for every record without a
  paddle field. A record with one (none had a running subscription, the owner says) now counts as hand-set, at the
  same level (squad).
  - /api/me keeps until and cancelAt for a membership. It drops only manage and ref.
  - deleteAccount keeps the Buy Me a Coffee 409.
  - The coffee webhook and the sweep are not touched.
- **No route or page path still expects Paddle.** git grep -i "paddle|billing/portal|.manage|user.ref|offer.paddle"
  over web/ finds only the tests that assert Paddle is gone and the two README notes. The routes
  /api/paddle/webhook and /api/billing/portal are gone; the page has no caller of either. An old page still open
  reads offer.paddle as undefined and falls through to the coffee or link path.
- **No Buy Me a Coffee: "not on sale" works.** offer() is { price, free: false, url: upgradeUrl }. With no
  CM_UPGRADE_URL, buyable() is false in account.js and scout.js. The dialog says "Membership is not on sale yet." with
  no button (cloud-check :426). The Scout opens for everyone, as on main where nothing is sold.

What a player can no longer see or do: buy through Paddle's checkout, and "Manage subscription" (Paddle's portal).
The owner decided this (no one had a subscription). With only CM_UPGRADE_URL set (a link, no Buy Me a Coffee), the
buy button now stands alone. Before, it carried "Renews every month… Payment by Paddle.", which was wrong for a link
anyway. The live site sells through Buy Me a Coffee, so players see no change there.
