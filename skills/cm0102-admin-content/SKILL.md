---
name: cm0102-admin-content
description: Manage database ZIPs, background sets and early access.
---

# Manage database ZIPs, background sets and early access.

Connect to the intended CM Admin environment with admin:read. Use the minimum identifying data needed.

## Execution order

View title cards or thumbnails with `panel_image`. Read `databases`, `backgrounds` and `early`. For each requested file call `upload`, PUT the bytes using the same authenticated client, then use the slot ID in `database` or `background`. Use `opening` for a UTC date or null to open now.

## Evidence

Check size, digest, target ID and publication state. Never open permanent restrictions. Recheck final metadata. For cards, stop on no progress.

## Confirmation

Require an explicit request and admin:write. Show the exact preview and expiry to the human. They must open the approval URL themselves and check the target. Never approve for them. Check `operation` and reread the record. If an outcome is uncertain, do not retry. After a failed batch, read the per-item stages and cleanup in `operation`, and preview only the uploads it never read.

## Example

Preview adding a 2001 database available immediately.

## Output

Give the processed count, failed files, card status, publication and UTC opening date.
