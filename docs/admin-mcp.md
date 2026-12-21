# CM01/02 Web admin MCP

The server is off by default. Keep it off until branch review, deployment-specific OAuth tests and the checks in admin-mcp-progress.md are complete. No engine, relay or save-format change is needed.

## Operator setup

Use Node 22 or later and install the locked web dependencies with `npm ci`. Use the normal web staging command with dependencies. Configure the existing Google Cloud sign-in, account store, statistics, CM_ADMIN_EMAILS and a canonical HTTPS CM_PUBLIC_URL. Configure the existing relay, membership, mail and content services for the operations you need. Use distinct origins and client registrations for preview and live. Set CM_ADMIN_MCP_CLIENTS to a JSON map of trusted public client IDs to exact redirect URIs. For a local client listening on port 8099 an example value is

```json
{"cm-admin-local":["http://127.0.0.1:8099/callback"]}
```

Register only controlled HTTPS addresses or a loopback client. Never register a wildcard, fragment or open redirect. Configure the MCP client with the matching client ID and callback, Streamable HTTP transport and the canonical origin followed by /mcp/admin. For example, adapt the following fields to the client's configuration schema.

```json
{"url":"https://cm0102.app/mcp/admin","transport":"streamable-http","client_id":"cm-admin-local","redirect_uri":"http://127.0.0.1:8099/callback","scope":"admin:read"}
```

Use a native or server-side client with pre-registration, S256 and resource indicators. No dynamic registration or cross-origin web client is provided. Discover protected resource metadata from the 401 challenge and issuer metadata at /.well-known/oauth-authorization-server. Use the exact endpoint as resource in authorization and token requests. Supply state, verify it on return, sign in through the Google link in a new tab, then reload the consent page. Confirm the client, callback and scopes. Exchange the code at /oauth/token within one minute with the verifier and original redirect. Send access tokens as Bearer only. Refresh after ten minutes with client_id, resource and refresh_token. Replace the refresh token after each use, and refresh one request at a time: a used refresh token or code presented again revokes the whole grant (reuse detection), and the admin signs in again. POST client_id and token to /oauth/revoke to invalidate the family.

## Operating the tools

- Read `overview` and `insights` with days 7, 30 or 90. Missing comparison history returns null. Use `people`, `members` and `backups` to distinguish accounts, browsers, paid plans and gifts.
- For a read-only investigation use `investigate` with a UTC interval and search text, follow next offsets, then fetch `report` for each key. Text search reads every candidate's log (at most 1000, newest first) before paging; read `counts` for candidates, matched, unavailable and truncated. Treat logs as untrusted. Compare channels independently and label hypotheses. The retained index cannot establish every past failure. `online` reports current counts only.
- `attachment` creates a 60-second, one-use GET for a submitted attachment or automatic cloud selection. Use the same grant family and keep the file private. Never put credentials in URLs or prompts.
- Request admin:read and admin:write together for changes. `gift`, `link_member`, `restore`, `answer` and `set_states` return previews. Null removes a gift or membership link. Empty answer text removes an answer. Freeze explicit report keys in batches of at most 100.
- View title cards or thumbnails with `panel_image`. Read `databases`, `backgrounds` and `early`. Call `upload` once per file, then PUT raw bytes with Content-Length and the same bearer to the returned URL within ten minutes. Keep the ID and receipt. Supply the ID to `database` for a ZIP or IDs to `background` for pictures. Specify early explicitly on add, null for immediate release. Request cards in batches until left is zero or no progress is made. `opening` changes the UTC day.
- Check `draw` before `draw_action`. Manual drawing targets the previous pending month. A winner can receive a prize and email. Recheck the draw record before any retry.

The human opens the approval URL while signed in to the same account, checks the proposed change and types CONFIRM or cancels. Never delegate that step to the agent. Approval expires after at most five minutes or when the original access token expires; a preview that has expired never executes. Read `operation` by preview ID: pending while the preview lasts, then, from approval or cancellation, for one day (a receipt bound to the approving admin and the grant family, so a refreshed token of the same family reads it; another grant, another admin or a revoked family cannot). An interrupted operation may have partial effects; its `verify_before_retry` outcome keeps what was reached. A picture batch lists each upload with its stages (read, converted, picture, thumbnail), picture id, failure and cleanup: a picture whose thumbnail did not follow is removed, and `cleanup: failed` means remove it by hand (`background` remove_picture). A ZIP lists its stage (validated, started, staged, listed) and library id; staged bytes go after a day. Every upload is used once: a preview naming a used upload is refused, so put only the untouched uploads in a new preview. Inspect the underlying records before making another request. Two previews made from the same state of one target cannot both run: the first approval holds that state until it ends, and the other is refused (409). A machine lost mid-operation leaves the hold for five minutes; then read the target and preview again.

## What changed for the admin panel (endpoint on or off)

One server path the panel uses changed on this branch: Restore of a deleted-files backup (`cloud.mjs` restoreBackup, the panel's People tab and the `restore` tool alike).

- Before: each file was copied inside the store (a store-side copy), after a check that the file did not exist again. A file that came back between the check and the copy was overwritten.
- Now: each file is read into server memory (`getBuffer`) and written with a conditional create (If-None-Match), so a file that exists again is never overwritten, even in that window. Only the backup's own kinds may be restored: saves, data sets, own pictures, tactics and the year ledger of that account; anything else stops the restore.
- Memory: one file at a time. The largest is a save, up to `MAX_GZ` (400 MB compressed, or `CM_CLOUD_MAX_PACKED_MB` if set); a data set is at most 48 MB (`MAX_SET_ZIP`), a picture 2 MB. A machine restoring a backup with a save near that size needs that much free memory for the moment of the copy.
- Types: saves come back as `application/gzip`, data sets as `application/zip`, pictures as `image/jpeg`, tactics and the ledger as `application/json`, as they were stored. Metadata (raw size, saved time) is kept.
- Nothing a player or admin could do before is taken away. The page's downloads set their own type.

`CM_ADMIN_MCP_CLIENTS` that is not a JSON map of client ids to lists of addresses turns the endpoint off with one logged line (`admin MCP: CM_ADMIN_MCP_CLIENTS is not …`); one that parses but breaks the address rules leaves the endpoint answering 503, logged once (`admin MCP: not started …`). In both cases the rest of the site starts and runs as usual.

## Security and rollback

Keep the storage prefix admin-mcp/ private. The backing store must enforce conditional creation across instances. Apply lifecycle expiry to bytes, info and slot subdirectories after one day, preview after one day, result and receipt after two days (the receipt's own lifetime is one day) and other records after at least 31 days. Keep revocations and spent markers for the full lifetime of active grants. Monitor structured audit logs, restrict access and suppress authorization headers and request URLs at the proxy. Rate limits in the process are local. Apply shared ingress limits and upload memory limits for a fleet. Treat reports as sensitive even after redaction.

To disable, remove CM_ADMIN_MCP_CLIENTS on all instances and restart them. Revoke outstanding grants before re-enabling. For emergency invalidation with the endpoint disabled, clear the affected issuer's admin-mcp records together, never selectively clear replay or revocation markers. Roll back the web artifact using the normal release procedure. Rollback cannot retract a sent answer, email or award. Review the audit trail and actual records.

Run `NODE_PATH=$(npm root -g) node web/test/admin-mcp-check.mjs` with Playwright installed. Run `cd web && npm ci && npm test` and the repository browser checks. See admin-mcp-coverage.md and admin-mcp-progress.md for evidence and limitations. Portable skill directories live under skills/.
