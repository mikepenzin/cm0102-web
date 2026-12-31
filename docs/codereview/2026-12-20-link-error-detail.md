# Review: claude/link-error-detail (2026-12-20 09:22 UTC)

Branch claude/link-error-detail, head 1cb047d9c9c82c197b845985683d0178dfbb4877, one commit on main be7bad6. It touches
link-core (lobby.rs network_error and failure_kind, the new log.rs), the Tauri app (log_error), app.js and
link_ui_check. Normal pass with a privacy focus. One finding.

## C212: a TLS name-mismatch error puts host names in the detail, so they reach the window and link.log

- **Commit:** 1cb047d9
- **Where:** desktop/link-core/src/lobby.rs `network_error`. The detail is `"{kind}: {deepest cause}"`, filtered only
  by `no_address`, which drops words containing `://`. log.rs's header promises: "Never … a web address … the detail
  is built without the request's address".
- **What goes wrong:** When the deepest cause is
  `rustls::Error::InvalidCertificate(CertificateError::NotValidForNameContext { expected, presented })`, its Display
  (rustls-0.23.49 src/error.rs:677-700) is `certificate not valid for name "online.cm0102.app"; certificate is only
  valid for <presented names>`. Neither the expected name nor the presented names contain `://`, so both pass
  `no_address`. They go into `detail`, which the window's "Details:" line and link.log both show.
- **Scenario:** A friend on a hotel or café Wi-Fi with a captive portal, or behind a filtering proxy whose own valid
  certificate is for its own name, opens Link. The relay connection fails with a name mismatch. The window and
  link.log then hold, for example, `tls: invalid peer certificate: certificate not valid for name
  "online.cm0102.app"; certificate is only valid for portal.examplehotel.net`. That names the network the friend is on
  (an employer's, a hotel's) in a file meant to be sent to the owner, against the log's own promise. The relay's name
  itself is public and harmless; the presented names are the problem.
- **Severity:** P3 (privacy: host names, not a game code, ticket or password).
- **Fix:** In `network_error`, when the deepest cause downcasts to `rustls::Error`, write only its variant, for example
  `tls: invalid certificate (not valid for this name)`, `tls: invalid certificate (unknown issuer)`, `tls: expired`,
  never its Display. Or drop quoted strings and dotted host-like words from the cause. Alternatively, if the owner
  wants the names for support, change log.rs's promise and say so in the window. That decision is the owner's.
- **Test:** A unit test of the detail builder (factor out a `detail_of(&dyn Error)`) with
  `rustls::Error::InvalidCertificate(CertificateError::NotValidForNameContext { expected:
  ServerName::try_from("online.cm0102.app"), presented: vec!["portal.example.net".into()] })`, asserting that the
  detail doesn't contain "portal.example.net" or "cm0102.app". It fails at 1cb047d9.

### Fix agent answer

Fixed in 0cdc79d5, with the test first: `a_certificate_for_another_name_names_no_host` did not compile before the change
(no `cause_text`), and it checks the text both on its own and inside an io error.
- lobby.rs `cause_text`: when the chain holds a `rustls::Error`, the detail is `tls_text(e)`, never its Display:
  - for a certificate: "invalid certificate (<why>)", where <why> is not valid for this name, unknown issuer, expired,
    not valid yet, revoked, bad signature, bad encoding, not for a server, or other;
  - for a corrupt message: "received corrupt message (<InvalidMessage variant>)";
  - for an alert: "alert received (<AlertDescription>)";
  - "no certificate presented";
  - otherwise "tls error".
  None of these variant names carries data. Every other cause keeps the earlier text, with words holding "://"
  removed.
- Test: a NotValidForNameContext for online.cm0102.app, presenting portal.example.net and 10.1.2.3, gives exactly
  "invalid certificate (not valid for this name)", with no "cm0102", "example", "portal" or "10.1.2.3".
- Run: cargo test -p link-core (38 passed), clippy (no warnings), link_e2e and link_ui_check (all steps).
  desktop/README is updated.

### Reviewer verdict (2026-12-20 09:25 UTC): Fixed

Checked 0cdc79d5a96b587fd567b6c3382d9ac5eab7c042. `cause_text` walks the causes, including io errors' inner errors, and
for any `rustls::Error` writes only `tls_text`: the certificate error's variant name, or the Debug of
InvalidMessage/AlertDescription (fixed enums, no strings), never its Display. Other causes keep `no_address`.
- `cargo test -p link-core` at 0cdc79d5: 38 passed, 0 failed.
- Fail-first: `cause_text` was made to return the old `no_address(&c.to_string())`. Then
  a_certificate_for_another_name_names_no_host fails (lobby.rs:381), and the other 37 pass. With the code restored,
  38 pass.

## The orchestrator's questions

- **Can an address, game code, ticket, password or file name reach the window detail or the log?** Except for C212's
  host names, no.
  - The detail is the kind plus the deepest cause. I printed it for the four tested kinds (probe in a worktree, then
    removed):
    - dns: `failed to lookup address information: Name or service not known`
    - connect: `Connection refused (os error 111)` (no IP: hyper-util ConnectError's Display is only its message, and
      the deepest io::Error has no address)
    - timeout: `operation timed out`
    - tls: `received corrupt message of type InvalidContentType`
  - The message is `error sending request for url`, with the `(http://…/v1/games/<code>)` word dropped. It isn't shown
    when a detail is present, and is never logged.
  - The log line is the time, the code and the detail only (log.rs `line`). The relay's error message ("Wrong game
    password for K7M2Q9RT") is never written; the test asserts that. Passwords and tickets are never in a LobbyError's
    code or detail.
  - The relay's own `error` codes are logged as they are. They are the relay's fixed words.
- **Writing the log never stops the app?** Yes.
  - `append` ignores every io error (`let _ = write(…)`), and `log_error` skips the write when app_log_dir fails.
  - A failed rename (link.log.old locked) returns early, so the line is lost and the app goes on.
  - There is no unwrap or panic on that path. The write is synchronous inside async tasks, but it is one short line
    per error, so it is bounded.
- **What can a player no longer see or do?** Nothing.
  - The `network` sentence is kept ("cm0102.app could not be reached … Check your internet connection"), with the kind
    in brackets and a Details line added.
  - Every other code keeps its words.
  - A `network` error with no detail (the bridge's UDP bind and the like) shows the same ERRORS.network text as
    before.

## Tests run

- `cargo test -p link-core` at 1cb047d9: 37 passed, 0 failed.
- Not run here: clippy, link_e2e, link_ui_check (the author ran them), and the proxy kind (untested, as the author
  says).
