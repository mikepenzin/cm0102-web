//! The relay app's `/v1` API (web/online.mjs; server/README.md, "API contract (version 1)").
//!
//! - `GET /v1/games/<code>`: the game, for the window (its name, host, whether it has a game password).
//! - `POST /v1/games/<code>/join` with `"client": "plain"`: the lobby checks the game password and that the host lets
//!   friends on the PC game in (plainPc), and gives a ticket that works once, within 60 s.
//! - The relay: `wss://…/v1/games/<code>/relay?role=manager&ticket=<ticket>`.

use serde::{Deserialize, Serialize};
use std::time::Duration;

/// The name the app gives at join. The relay checks it but keeps it nowhere; the game itself asks the friend's name.
pub const JOIN_NAME: &str = "CM01/02.app Link";

/// One game, as `GET /v1/games/<code>` gives it.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    pub code: String,
    pub name: String,
    pub host_name: String,
    #[serde(default)]
    pub version: String,
    #[serde(default)]
    pub database: String,
    #[serde(default)]
    pub season: i64,
    #[serde(default)]
    pub day: String,
    #[serde(default)]
    pub human_clubs: Vec<String>,
    #[serde(default)]
    pub free_seats: i64,
    #[serde(default)]
    pub managers_online: i64,
    #[serde(default)]
    pub password: bool,
}

/// What went wrong. `code` is the relay's error (web/online.mjs MESSAGES: wrong_password, too_many_attempts,
/// plain_not_allowed, unknown_game, host_not_connected, bad_ticket, relay_full, unavailable, …) or `network` when the
/// relay was not reached, or `bad_answer`. The window words each code itself.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct LobbyError {
    pub code: String,
    pub message: String,
    /// For `network`: the failure's kind (timeout, connect, dns, tls, proxy, other) and the deepest cause's text,
    /// with no address of the request in it. The window shows it under its words; the app's log keeps it.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl LobbyError {
    pub fn new(code: &str, message: impl Into<String>) -> Self {
        LobbyError {
            code: code.into(),
            message: message.into(),
            detail: None,
        }
    }
}

impl std::fmt::Display for LobbyError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{} ({})", self.message, self.code)
    }
}

impl std::error::Error for LobbyError {}

/// Text with no web address in it: a word holding `://` is left out (the request's address holds the game code).
fn no_address(t: &str) -> String {
    t.split_whitespace()
        .filter(|w| !w.contains("://"))
        .collect::<Vec<_>>()
        .join(" ")
}

/// The next cause. An `io::Error` that wraps another error gives that error itself: its own `source()` skips a level
/// (hyper-rustls wraps the rustls error in two io errors).
fn cause<'a>(
    c: &'a (dyn std::error::Error + 'static),
) -> Option<&'a (dyn std::error::Error + 'static)> {
    match c
        .downcast_ref::<std::io::Error>()
        .and_then(|io| io.get_ref())
    {
        Some(inner) => Some(inner as &(dyn std::error::Error + 'static)),
        None => c.source(),
    }
}

/// The kind of a failure to reach the relay: timeout, connect, dns, tls, proxy or other.
fn failure_kind(e: &reqwest::Error) -> &'static str {
    if e.is_timeout() {
        return "timeout";
    }
    let mut kind = None;
    let mut next: Option<&(dyn std::error::Error + 'static)> = Some(e);
    while let Some(c) = next {
        let text = c.to_string().to_ascii_lowercase();
        if c.downcast_ref::<rustls::Error>().is_some() {
            return "tls";
        }
        if text.starts_with("dns error") {
            return "dns";
        }
        if text.contains("proxy") || text.contains("tunnel") {
            kind = Some("proxy");
        }
        next = cause(c);
    }
    kind.unwrap_or(if e.is_connect() { "connect" } else { "other" })
}

/// A TLS failure by its kind only. Its own text can name hosts (the names a certificate was for), so it is never used
/// (review C212).
fn tls_text(e: &rustls::Error) -> String {
    use rustls::CertificateError as C;
    match e {
        rustls::Error::InvalidCertificate(c) => {
            let why = match c {
                C::NotValidForName | C::NotValidForNameContext { .. } => "not valid for this name",
                C::UnknownIssuer => "unknown issuer",
                C::Expired | C::ExpiredContext { .. } => "expired",
                C::NotValidYet | C::NotValidYetContext { .. } => "not valid yet",
                C::Revoked => "revoked",
                C::BadSignature => "bad signature",
                C::BadEncoding => "bad encoding",
                C::InvalidPurpose | C::InvalidPurposeContext { .. } => "not for a server",
                _ => "other",
            };
            format!("invalid certificate ({why})")
        }
        rustls::Error::InvalidMessage(m) => format!("received corrupt message ({m:?})"),
        rustls::Error::AlertReceived(a) => format!("alert received ({a:?})"),
        rustls::Error::NoCertificatesPresented => "no certificate presented".into(),
        _ => "tls error".into(),
    }
}

/// The text of a failure's cause, with no web address or host in it.
fn cause_text(c: &(dyn std::error::Error + 'static)) -> String {
    let mut next = Some(c);
    while let Some(e) = next {
        if let Some(t) = e.downcast_ref::<rustls::Error>() {
            return tls_text(t);
        }
        next = cause(e);
    }
    no_address(&c.to_string())
}

/// `network`, with the kind and the deepest cause ([`LobbyError::detail`]). No address of the request in either.
fn network_error(e: &reqwest::Error) -> LobbyError {
    let mut deepest: &(dyn std::error::Error + 'static) = e;
    while let Some(c) = cause(deepest) {
        deepest = c;
    }
    let message = no_address(&e.to_string());
    let cause = cause_text(deepest);
    LobbyError {
        code: "network".into(),
        message,
        detail: Some(format!("{}: {}", failure_kind(e), cause)),
    }
}

/// The relay's error body, `{"error", "message"}`, or a general one for its status.
pub fn error_from_body(status: u16, body: &str) -> LobbyError {
    #[derive(Deserialize)]
    struct E {
        error: String,
        #[serde(default)]
        message: String,
    }
    match serde_json::from_str::<E>(body) {
        Ok(e) => LobbyError {
            code: e.error,
            message: e.message,
            detail: None,
        },
        Err(_) => LobbyError::new(
            if status >= 500 {
                "unavailable"
            } else {
                "bad_answer"
            },
            format!("status {status}"),
        ),
    }
}

#[derive(Clone)]
pub struct Lobby {
    base: url::Url,
    http: reqwest::Client,
}

impl Lobby {
    /// base: the relay app, for example https://online.cm0102.app (http:// for a local test).
    pub fn new(base: &str) -> Result<Lobby, LobbyError> {
        Lobby::with_timeout(base, Duration::from_secs(20))
    }

    /// The same with another time limit for each request (the tests).
    pub fn with_timeout(base: &str, timeout: Duration) -> Result<Lobby, LobbyError> {
        let base = url::Url::parse(base)
            .map_err(|_| LobbyError::new("bad_request", "not a web address"))?;
        if !matches!(base.scheme(), "http" | "https") {
            return Err(LobbyError::new("bad_request", "not a web address"));
        }
        let http = reqwest::Client::builder()
            .timeout(timeout)
            .user_agent(concat!("CM01/02.app Link/", env!("CARGO_PKG_VERSION")))
            .build()
            .map_err(|e| network_error(&e))?;
        Ok(Lobby { base, http })
    }

    fn url(&self, path: &str) -> url::Url {
        let mut u = self.base.clone();
        u.set_path(path);
        u
    }

    async fn answer<T: for<'de> Deserialize<'de>>(
        r: Result<reqwest::Response, reqwest::Error>,
    ) -> Result<T, LobbyError> {
        let r = r.map_err(|e| network_error(&e))?;
        let status = r.status().as_u16();
        let body = r.text().await.map_err(|e| network_error(&e))?;
        if !(200..300).contains(&status) {
            return Err(error_from_body(status, &body));
        }
        serde_json::from_str(&body)
            .map_err(|_| LobbyError::new("bad_answer", "the answer was not understood"))
    }

    /// The game with this code, or `unknown_game`.
    pub async fn game(&self, code: &str) -> Result<Game, LobbyError> {
        #[derive(Deserialize)]
        struct A {
            game: Game,
        }
        let a: A = Self::answer(
            self.http
                .get(self.url(&format!("/v1/games/{code}")))
                .send()
                .await,
        )
        .await?;
        Ok(a.game)
    }

    /// A plain ticket for one connection to the relay. The lobby checks the game password here.
    pub async fn join(&self, code: &str, password: Option<&str>) -> Result<String, LobbyError> {
        #[derive(Deserialize)]
        struct A {
            ticket: String,
        }
        let mut body = serde_json::json!({ "client": "plain", "name": JOIN_NAME });
        if let Some(p) = password.filter(|p| !p.is_empty()) {
            body["password"] = p.into();
        }
        let a: A = Self::answer(
            self.http
                .post(self.url(&format!("/v1/games/{code}/join")))
                .json(&body)
                .send()
                .await,
        )
        .await?;
        Ok(a.ticket)
    }

    /// The relay address of a human manager with this ticket.
    pub fn relay_url(&self, code: &str, ticket: &str) -> String {
        let mut u = self.url(&format!("/v1/games/{code}/relay"));
        let ws = if self.base.scheme() == "https" {
            "wss"
        } else {
            "ws"
        };
        let _ = u.set_scheme(ws);
        u.query_pairs_mut()
            .append_pair("role", "manager")
            .append_pair("ticket", ticket);
        u.to_string()
    }
}

#[cfg(test)]
mod failure_kinds {
    use super::*;
    use tokio::io::AsyncWriteExt;
    use tokio::net::TcpListener;

    /// What the window and the log get for a failure: code network, a kind, and no address of the request.
    fn check(e: &LobbyError, kind: &str) {
        assert_eq!(e.code, "network");
        let d = e.detail.as_deref().expect("a detail");
        assert!(d.starts_with(&format!("{kind}: ")), "{d}");
        for leak in ["://", "K7M2Q9RT", "/v1/"] {
            assert!(!d.contains(leak), "{d}");
            assert!(!e.message.contains(leak), "{}", e.message);
        }
    }

    #[tokio::test]
    async fn refused() {
        let l = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = l.local_addr().unwrap().port();
        drop(l);
        let e = Lobby::new(&format!("http://127.0.0.1:{port}"))
            .unwrap()
            .game("K7M2Q9RT")
            .await
            .unwrap_err();
        check(&e, "connect");
    }

    #[tokio::test]
    async fn no_such_name() {
        let e = Lobby::new("http://no-such-host.invalid")
            .unwrap()
            .game("K7M2Q9RT")
            .await
            .unwrap_err();
        check(&e, "dns");
    }

    /// A server that answers a TLS hello with plain text: what a proxy or filter in the way often does.
    #[tokio::test]
    async fn tls() {
        let l = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = l.local_addr().unwrap().port();
        tokio::spawn(async move {
            let (mut c, _) = l.accept().await.unwrap();
            let _ = c.write_all(b"HTTP/1.1 403 Forbidden\r\n\r\n").await;
            tokio::time::sleep(Duration::from_secs(1)).await;
        });
        let e = Lobby::new(&format!("https://127.0.0.1:{port}"))
            .unwrap()
            .game("K7M2Q9RT")
            .await
            .unwrap_err();
        check(&e, "tls");
    }

    #[tokio::test]
    async fn timeout() {
        let l = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = l.local_addr().unwrap().port();
        tokio::spawn(async move {
            let _c = l.accept().await.unwrap(); // never answers
            tokio::time::sleep(Duration::from_secs(10)).await;
        });
        let e = Lobby::with_timeout(
            &format!("http://127.0.0.1:{port}"),
            Duration::from_millis(300),
        )
        .unwrap()
        .game("K7M2Q9RT")
        .await
        .unwrap_err();
        check(&e, "timeout");
    }

    /// Review C212: a certificate for another name (a captive portal, a filtering proxy) names its hosts in its text.
    /// The detail keeps only what kind of TLS failure it was.
    #[test]
    fn a_certificate_for_another_name_names_no_host() {
        use rustls::pki_types::ServerName;
        let e =
            rustls::Error::InvalidCertificate(rustls::CertificateError::NotValidForNameContext {
                expected: ServerName::try_from("online.cm0102.app").unwrap(),
                presented: vec!["portal.example.net".into(), "10.1.2.3".into()],
            });
        let t = cause_text(&e);
        assert_eq!(t, "invalid certificate (not valid for this name)");
        for leak in ["cm0102", "example", "10.1.2.3", "portal"] {
            assert!(!t.contains(leak), "{t}");
        }
        let io = std::io::Error::new(std::io::ErrorKind::InvalidData, e);
        assert_eq!(
            cause_text(&io),
            "invalid certificate (not valid for this name)",
            "inside an io error too"
        );
    }

    #[test]
    fn a_relay_error_has_no_detail() {
        assert_eq!(
            error_from_body(403, r#"{"error":"wrong_password"}"#).detail,
            None
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn relay_address() {
        let l = Lobby::new("https://online.cm0102.app").unwrap();
        assert_eq!(
            l.relay_url("K7M2Q9RT", "1.a-b.p.x_y"),
            "wss://online.cm0102.app/v1/games/K7M2Q9RT/relay?role=manager&ticket=1.a-b.p.x_y"
        );
        let l = Lobby::new("http://127.0.0.1:8099").unwrap();
        assert!(l
            .relay_url("K7M2Q9RT", "t")
            .starts_with("ws://127.0.0.1:8099/v1/games/K7M2Q9RT/relay?"));
        assert!(Lobby::new("ftp://x").is_err());
    }

    #[test]
    fn errors() {
        let e = error_from_body(
            403,
            r#"{"error":"wrong_password","message":"Wrong password"}"#,
        );
        assert_eq!(e.code, "wrong_password");
        assert_eq!(error_from_body(502, "<html>").code, "unavailable");
        assert_eq!(error_from_body(404, "").code, "bad_answer");
    }

    #[test]
    fn game_fields() {
        let g: Game = serde_json::from_str(
            r#"{"code":"K7M2Q9RT","name":"Sunday","hostName":"Matt","version":"0.8.1","database":"Original",
                "season":2001,"day":"2001-07-01","humanClubs":["Leeds"],"awayClubs":[],"freeSeats":3,
                "managersOnline":1,"pingMs":0,"password":true}"#,
        )
        .unwrap();
        assert_eq!(g.host_name, "Matt");
        assert!(g.password);
    }
}
