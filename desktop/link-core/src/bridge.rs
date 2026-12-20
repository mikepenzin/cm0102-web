//! The game's LAN side (research, section 9, steps 2, 3 and 5).
//!
//! The standard game finds a game with its list question and joins with a TCP connection to the address of the row
//! (or one typed in Join Network Game). The app:
//!
//! 1. Answers the list question with the invited game only ([`list::list_answer`]). It also sends that answer to the
//!    game's own list sockets every [`ANSWER_EVERY`], unasked: the game takes an answer at any time (0x77b092), and
//!    this works even where the question's broadcast does not reach the app. The game binds one list socket to each
//!    address its `~net.out` gives (0x8aec05; [`crate::netout`]), which on a PC with several adapters can be any of
//!    them, so the answer goes to every own address, always from the first one: the game lists each sender address
//!    once (0x77b145), so the friend sees one row, at an address the app listens on.
//! 2. Takes the game's TCP connection on the computer's own addresses, port 6667. Only from the computer itself:
//!    another computer on the network could otherwise use the friend's place in the game.
//! 3. For each connection: a plain ticket from the lobby (the password check's ticket when it is still fresh), the
//!    relay's WebSocket as a human manager, and the bytes both ways as they are. The relay reads no bytes and keeps
//!    the game's own 4-byte length framing in the stream (server/README.md, "Relay").
//! 4. Tells the window what happens ([`Event`]): the host is away and back (`{"t":"away"}`, `{"t":"back"}`), the
//!    host left (close 4000), the host removed the friend (4003), the connection broke.

use crate::addrs;
use crate::list;
use crate::lobby::{error_from_body, Game, Lobby, LobbyError};
use futures_util::{SinkExt, StreamExt};
use serde::Serialize;
use std::net::{Ipv4Addr, SocketAddr, SocketAddrV4};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream, UdpSocket};
use tokio::sync::mpsc;
use tokio::task::{JoinHandle, JoinSet};
use tokio_tungstenite::tungstenite::protocol::frame::coding::CloseCode;
use tokio_tungstenite::tungstenite::protocol::CloseFrame;
use tokio_tungstenite::tungstenite::{self, Message};

pub const ANSWER_EVERY: Duration = Duration::from_secs(2);
/// A text `ping` keeps a quiet connection open (the relay answers `pong`).
pub const PING_EVERY: Duration = Duration::from_secs(25);
/// The ticket of the password check is used for the first connection while it is this young (it works 60 s).
pub const TICKET_FRESH: Duration = Duration::from_secs(45);
/// The game writes a packet as five sends (a 4-byte length, one byte at a time, then the body; 0x77ac30). Bytes that
/// come within this time go in one frame.
pub const BATCH_WAIT: Duration = Duration::from_millis(4);
/// At most this many bytes in one frame (the relay closes a human manager's frame over 64 KiB).
pub const BATCH_MAX: usize = 16 * 1024;

/// What the window shows. Serialised as `{"event": "<name>", …}`.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(tag = "event", rename_all = "camelCase")]
pub enum Event {
    /// Ready for the game. `addresses`: where the game can join by typing (Join Network Game).
    Waiting {
        addresses: Vec<String>,
        /// Windows only: the own addresses the game finds for itself (its `~net.out` reading, [`crate::netout`]).
        /// Empty: the game's list cannot work on this computer, and the friend types an address instead.
        #[serde(rename = "gameSees", skip_serializing_if = "Option::is_none")]
        game_sees: Option<Vec<String>>,
    },
    /// The game's list asked, and got the invited game.
    ListAnswered,
    /// The game connected to the app.
    GameConnected,
    /// The relay took the connection: the friend is in the game.
    Joined,
    /// The host has paused the game (a phone host switched apps).
    HostAway,
    HostBack,
    /// A connection ended. `reason`: host_left, kicked, game_left (the friend's game closed it), connection_lost.
    Ended {
        reason: String,
    },
    /// A join failed: the relay's error code (lobby.rs) and its message.
    Error {
        code: String,
        message: String,
        /// For `network`: the kind and the cause ([`crate::lobby::LobbyError::detail`]).
        #[serde(skip_serializing_if = "Option::is_none")]
        detail: Option<String>,
    },
}

pub type Events = mpsc::UnboundedSender<Event>;

pub struct Config {
    pub lobby: Lobby,
    pub code: String,
    pub password: Option<String>,
    pub host_name: String,
    pub game_name: String,
    /// Where the game's TCP connection is taken: the computer's own addresses, port 6667.
    pub listen: Vec<SocketAddrV4>,
    /// Where the list question is heard (0.0.0.0:6667 on Windows), or None: the answer goes out unasked only.
    pub list_port: Option<SocketAddrV4>,
    /// Where the answer goes unasked: the game's list sockets (each of the computer's addresses, port 6667).
    pub answer_to: Vec<SocketAddrV4>,
    /// Answered unasked too, but only from [`Config::answer_from`]: the computer's 169.254.x addresses, where the app
    /// does not listen. From any other socket the system picks the source, and the row would be at an address the
    /// friend cannot join (review C211).
    pub answer_only_from_first: Vec<SocketAddrV4>,
    /// Where every answer is sent from (the first own address, any port; never port 6667, the game's), so the game
    /// shows one row. None, or a failed bind: from the socket that hears the question.
    pub answer_from: Option<SocketAddrV4>,
    /// Read `ipconfig` as the game does, to tell the window when the game's list cannot work (Windows only).
    pub check_game_view: bool,
    /// Who may connect: the computer's own addresses.
    pub allowed_peers: Vec<Ipv4Addr>,
    /// The ticket of the password check, and when it came.
    pub first_ticket: Option<(String, Instant)>,
}

impl Config {
    /// The app's set-up on this computer, for a game the lobby gave.
    ///
    /// The list question is heard on 0.0.0.0:6667 on Windows only. There a later bind of the game to its own address
    /// and the same port still works (a bind to one address beside one to all addresses is allowed without
    /// SO_REUSEADDR), and the app binds with no option, so it never takes the port from the game. On Linux and Mac
    /// that later bind would fail, and the game would have no list at all, so there the answer goes out unasked only.
    pub fn for_this_computer(
        lobby: Lobby,
        game: &Game,
        password: Option<String>,
        first_ticket: Option<(String, Instant)>,
    ) -> Config {
        let mut c = Config::for_addresses(
            lobby,
            game,
            password,
            first_ticket,
            addrs::local_ipv4(),
            crate::GAME_PORT,
            cfg!(windows).then(|| SocketAddrV4::new(Ipv4Addr::UNSPECIFIED, crate::GAME_PORT)),
        );
        c.also_answer(&addrs::link_local_ipv4());
        c.check_game_view = cfg!(windows);
        c
    }

    /// The set-up for the given own addresses (the first is the one the system picks for the internet) and port.
    pub fn for_addresses(
        lobby: Lobby,
        game: &Game,
        password: Option<String>,
        first_ticket: Option<(String, Instant)>,
        own: Vec<Ipv4Addr>,
        port: u16,
        list_port: Option<SocketAddrV4>,
    ) -> Config {
        Config {
            lobby,
            code: game.code.clone(),
            password,
            host_name: game.host_name.clone(),
            game_name: game.name.clone(),
            listen: own.iter().map(|a| SocketAddrV4::new(*a, port)).collect(),
            list_port,
            answer_to: own.iter().map(|a| SocketAddrV4::new(*a, port)).collect(),
            answer_only_from_first: vec![],
            answer_from: own.first().map(|a| SocketAddrV4::new(*a, 0)),
            check_game_view: false,
            allowed_peers: own,
            first_ticket,
        }
    }
}

impl Config {
    /// Answers the list on these addresses too, at the listen port, without listening or sending from them: the
    /// computer's 169.254.x addresses, where the game's `~net.out` reading can put a list socket ([`crate::netout`]).
    pub fn also_answer(&mut self, extra: &[Ipv4Addr]) {
        let port = self
            .answer_to
            .first()
            .or(self.listen.first())
            .map_or(crate::GAME_PORT, |a| a.port());
        for a in extra {
            let to = SocketAddrV4::new(*a, port);
            if !self.answer_to.contains(&to) && !self.answer_only_from_first.contains(&to) {
                self.answer_only_from_first.push(to);
            }
        }
    }

    /// The computer's addresses the game's own address reading is checked against: every address answered.
    pub fn game_view_targets(&self) -> Vec<Ipv4Addr> {
        self.answer_to
            .iter()
            .chain(&self.answer_only_from_first)
            .map(|a| *a.ip())
            .collect()
    }
}

/// Checks the game password: a plain ticket, or the relay's error. The ticket goes to [`Config::first_ticket`].
pub async fn check(
    lobby: &Lobby,
    code: &str,
    password: Option<&str>,
) -> Result<(String, Instant), LobbyError> {
    lobby
        .join(code, password)
        .await
        .map(|t| (t, Instant::now()))
}

struct Shared {
    lobby: Lobby,
    code: String,
    password: Option<String>,
    allowed: Vec<Ipv4Addr>,
    first: Mutex<Option<(String, Instant)>>,
    events: Events,
}

impl Shared {
    fn say(&self, e: Event) {
        let _ = self.events.send(e);
    }
    fn fresh_ticket(&self) -> Option<String> {
        match self.first.lock().ok()?.take() {
            Some((t, at)) if at.elapsed() < TICKET_FRESH => Some(t),
            _ => None,
        }
    }
}

/// Runs until the task is dropped (the window's Stop, or the app closes): drops every connection with it.
/// Fails at once only when no TCP address can be taken (`port_in_use`, `no_network`).
pub async fn run(cfg: Config, events: Events) -> Result<(), LobbyError> {
    if cfg.listen.is_empty() {
        return Err(LobbyError::new(
            "no_network",
            "this computer has no network address",
        ));
    }
    let mut listeners = Vec::new();
    for a in &cfg.listen {
        if let Ok(l) = TcpListener::bind(a).await {
            listeners.push(l);
        }
    }
    if listeners.is_empty() {
        return Err(LobbyError::new(
            "port_in_use",
            "port 6667 is in use on this computer",
        ));
    }
    let addresses = listeners
        .iter()
        .filter_map(|l| l.local_addr().ok())
        .map(|a| a.ip().to_string())
        .collect();
    let game_sees = if cfg.check_game_view {
        let own = cfg.game_view_targets();
        tokio::task::spawn_blocking(addrs::ipconfig_text)
            .await
            .ok()
            .flatten()
            .map(|t| {
                crate::netout::game_sees(&t, &own)
                    .iter()
                    .map(|a| a.to_string())
                    .collect()
            })
    } else {
        None
    };
    let udp = match cfg.list_port {
        Some(a) => match UdpSocket::bind(a).await {
            Ok(s) => s,
            Err(_) => UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0))
                .await
                .map_err(|e| LobbyError::new("network", e.to_string()))?,
        },
        None => UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0))
            .await
            .map_err(|e| LobbyError::new("network", e.to_string()))?,
    };
    // A failed bind (an address that went away): the answers go from the socket that hears the question.
    let from = match cfg.answer_from {
        Some(a) => UdpSocket::bind(a).await.ok(),
        None => None,
    };
    let shared = Arc::new(Shared {
        lobby: cfg.lobby,
        code: cfg.code,
        password: cfg.password,
        allowed: cfg.allowed_peers,
        first: Mutex::new(cfg.first_ticket),
        events,
    });
    shared.say(Event::Waiting {
        addresses,
        game_sees,
    });

    let mut tasks = JoinSet::new(); // dropped with this future: every listener and its connections end
    for l in listeners {
        tasks.spawn(accept_loop(l, shared.clone()));
    }
    answer_loop(
        udp,
        from,
        list::list_answer(&cfg.host_name, &cfg.game_name),
        cfg.answer_to,
        cfg.answer_only_from_first,
        shared,
    )
    .await;
    Ok(())
}

async fn answer_loop(
    udp: UdpSocket,
    from_socket: Option<UdpSocket>,
    answer: [u8; list::ACK_LEN],
    to: Vec<SocketAddrV4>,
    only_from_first: Vec<SocketAddrV4>,
    shared: Arc<Shared>,
) {
    // From the socket that hears the question only to an address the app listens on: elsewhere the system picks the
    // source, and the row would be at an address the friend cannot join (review C211).
    let listened = |ip: &Ipv4Addr| shared.allowed.contains(ip);
    let mut every = tokio::time::interval(ANSWER_EVERY);
    let mut buf = [0u8; 2048];
    let mut told: Option<Instant> = None;
    loop {
        tokio::select! {
            r = udp.recv_from(&mut buf) => match r {
                Ok((n, from)) => {
                    if list::is_list_request(&buf[..n]) {
                        let sent = match &from_socket {
                            Some(s) => s.send_to(&answer, from).await.is_ok(),
                            None => false,
                        };
                        let fallback = matches!(from, SocketAddr::V4(f) if listened(f.ip()));
                        if !sent && fallback {
                            let _ = udp.send_to(&answer, from).await;
                        }
                        if told.is_none_or(|t| t.elapsed() > Duration::from_secs(5)) {
                            told = Some(Instant::now());
                            shared.say(Event::ListAnswered);
                        }
                    }
                }
                // Windows reports an unasked answer that found no socket as an error of the next receive (10054).
                Err(_) => tokio::time::sleep(Duration::from_millis(20)).await,
            },
            _ = every.tick() => {
                for a in &to {
                    let sent = match &from_socket {
                        Some(s) => s.send_to(&answer, a).await.is_ok(),
                        None => false,
                    };
                    if !sent {
                        let _ = udp.send_to(&answer, a).await;
                    }
                }
                if let Some(s) = &from_socket {
                    for a in &only_from_first {
                        let _ = s.send_to(&answer, a).await;
                    }
                }
            }
        }
    }
}

async fn accept_loop(l: TcpListener, shared: Arc<Shared>) {
    let mut sessions = JoinSet::new();
    loop {
        let Ok((tcp, peer)) = l.accept().await else {
            tokio::time::sleep(Duration::from_millis(50)).await;
            continue;
        };
        let own = matches!(peer, SocketAddr::V4(p) if shared.allowed.contains(p.ip()));
        if !own {
            continue; // dropped: only the friend's own game joins
        }
        while sessions.try_join_next().is_some() {}
        sessions.spawn(session(tcp, shared.clone()));
    }
}

/// The relay's error before the WebSocket opens (its JSON body), or `network`.
fn relay_error(e: tungstenite::Error) -> LobbyError {
    match e {
        tungstenite::Error::Http(r) => {
            let body = r
                .body()
                .as_ref()
                .map(|b| String::from_utf8_lossy(b).into_owned())
                .unwrap_or_default();
            error_from_body(r.status().as_u16(), &body)
        }
        e => LobbyError::new("network", e.to_string()),
    }
}

async fn session(tcp: TcpStream, shared: Arc<Shared>) {
    let _ = tcp.set_nodelay(true);
    shared.say(Event::GameConnected);
    let ticket = match shared.fresh_ticket() {
        Some(t) => t,
        None => match shared
            .lobby
            .join(&shared.code, shared.password.as_deref())
            .await
        {
            Ok(t) => t,
            Err(e) => {
                return shared.say(Event::Error {
                    code: e.code,
                    message: e.message,
                    detail: e.detail,
                })
            }
        },
    };
    let ws = match tokio_tungstenite::connect_async(shared.lobby.relay_url(&shared.code, &ticket))
        .await
    {
        Ok((ws, _)) => ws,
        Err(e) => {
            let e = relay_error(e);
            return shared.say(Event::Error {
                code: e.code,
                message: e.message,
                detail: e.detail,
            });
        }
    };
    shared.say(Event::Joined);
    let reason = pump(tcp, ws, &shared.events).await;
    shared.say(Event::Ended {
        reason: reason.into(),
    });
}

/// Ends its task when dropped.
struct Owned<T>(JoinHandle<T>);
impl<T> Drop for Owned<T> {
    fn drop(&mut self) {
        self.0.abort();
    }
}

/// Reads what the game sent: one read, and what follows within BATCH_WAIT. 0 at the end of the stream.
pub async fn read_batch<R: AsyncRead + Unpin>(
    rd: &mut R,
    buf: &mut [u8],
) -> std::io::Result<usize> {
    let mut n = rd.read(buf).await?;
    if n == 0 {
        return Ok(0);
    }
    let until = tokio::time::Instant::now() + BATCH_WAIT;
    while n < buf.len() {
        match tokio::time::timeout_at(until, rd.read(&mut buf[n..])).await {
            Ok(Ok(0)) | Err(_) => break, // the end comes with the next read
            Ok(Ok(k)) => n += k,
            Ok(Err(_)) => break,
        }
    }
    Ok(n)
}

fn close_reason(code: Option<CloseCode>) -> &'static str {
    match code.map(u16::from) {
        Some(4000) | Some(4004) => "host_left",
        Some(4003) => "kicked",
        Some(1000) => "game_left",
        _ => "connection_lost",
    }
}

/// Bytes both ways until one side ends. Returns the reason for [`Event::Ended`].
pub async fn pump<S, T>(tcp: T, ws: S, events: &Events) -> &'static str
where
    T: AsyncRead + AsyncWrite + Send + 'static,
    S: futures_util::Sink<Message, Error = tungstenite::Error>
        + futures_util::Stream<Item = Result<Message, tungstenite::Error>>
        + Send
        + 'static,
{
    let (mut rd, mut wr) = tokio::io::split(tcp);
    let (mut sink, mut stream) = ws.split();
    let (out, mut out_rx) = mpsc::channel::<Message>(64);

    // One writer to the relay: the game's bytes, the pings and the close, in order.
    let mut writer = Owned(tokio::spawn(async move {
        while let Some(m) = out_rx.recv().await {
            let last = matches!(m, Message::Close(_));
            if sink.send(m).await.is_err() || last {
                break;
            }
        }
    }));
    let game_out = out.clone();
    let (left, game_left) = tokio::sync::oneshot::channel::<()>();
    let _from_game = Owned(tokio::spawn(async move {
        let mut buf = vec![0u8; BATCH_MAX];
        loop {
            match read_batch(&mut rd, &mut buf).await {
                Ok(n) if n > 0 => {
                    if game_out
                        .send(Message::Binary(buf[..n].to_vec().into()))
                        .await
                        .is_err()
                    {
                        return;
                    }
                }
                _ => {
                    // The friend's game closed its connection (Leave, or the program ended).
                    let _ = game_out
                        .send(Message::Close(Some(CloseFrame {
                            code: CloseCode::Normal,
                            reason: "".into(),
                        })))
                        .await;
                    let _ = left.send(());
                    return;
                }
            }
        }
    }));
    let ping_out = out.clone();
    let _pings = Owned(tokio::spawn(async move {
        loop {
            tokio::time::sleep(PING_EVERY).await;
            if ping_out.send(Message::Text("ping".into())).await.is_err() {
                return;
            }
        }
    }));

    // After the game left, the relay answers the close; without an answer the connection ends after 3 s.
    let gone = async move {
        if game_left.await.is_err() {
            std::future::pending::<()>().await;
        }
        tokio::time::sleep(Duration::from_secs(3)).await;
    };
    tokio::pin!(gone);
    let reason = loop {
        let next = tokio::select! {
            m = stream.next() => m,
            _ = &mut gone => break "game_left",
        };
        match next {
            Some(Ok(Message::Binary(b))) => {
                if wr.write_all(&b).await.is_err() {
                    let _ = out
                        .send(Message::Close(Some(CloseFrame {
                            code: CloseCode::Normal,
                            reason: "".into(),
                        })))
                        .await;
                    break "game_left";
                }
            }
            Some(Ok(Message::Text(t))) => {
                let v: serde_json::Value = serde_json::from_str(t.as_str()).unwrap_or_default();
                match v.get("t").and_then(|t| t.as_str()) {
                    Some("away") => {
                        let _ = events.send(Event::HostAway);
                    }
                    Some("back") => {
                        let _ = events.send(Event::HostBack);
                    }
                    _ => {} // pong
                }
            }
            Some(Ok(Message::Close(f))) => break close_reason(f.map(|f| f.code)),
            Some(Ok(_)) => {}
            Some(Err(_)) | None => break "connection_lost",
        }
    };
    // The game reads what came, then the end of its connection (as when the host closes it on a LAN).
    let _ = wr.flush().await;
    let _ = wr.shutdown().await;
    // Let the close (or the answer to the relay's close) reach the relay.
    let _ = out.try_send(Message::Close(None));
    drop(out);
    let _ = tokio::time::timeout(Duration::from_secs(1), &mut writer.0).await;
    reason
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::duplex;

    #[tokio::test]
    async fn batch_takes_the_five_sends_of_one_packet() {
        let (mut game, mut app) = duplex(1 << 16);
        let w = tokio::spawn(async move {
            // send_packet 0x77ac30: four 1-byte sends of the length, then the body.
            for b in 3u32.to_le_bytes() {
                game.write_all(&[b]).await.unwrap();
                tokio::task::yield_now().await;
            }
            game.write_all(b"abc").await.unwrap();
            game
        });
        let mut buf = vec![0u8; BATCH_MAX];
        let mut got = Vec::new();
        while got.len() < 7 {
            let n = read_batch(&mut app, &mut buf).await.unwrap();
            assert!(n > 0);
            got.extend_from_slice(&buf[..n]);
        }
        assert_eq!(got, [3, 0, 0, 0, b'a', b'b', b'c']);
        drop(w.await.unwrap());
        assert_eq!(
            read_batch(&mut app, &mut buf).await.unwrap(),
            0,
            "the end of the game's stream"
        );
    }

    #[tokio::test]
    async fn batch_never_over_max() {
        let (mut game, mut app) = duplex(1 << 20);
        game.write_all(&vec![7u8; BATCH_MAX * 3]).await.unwrap();
        let mut buf = vec![0u8; BATCH_MAX];
        let n = read_batch(&mut app, &mut buf).await.unwrap();
        assert!(n <= BATCH_MAX && n > 0);
    }

    /// A relay's side of one human manager: a WebSocket server on a free port.
    async fn relay_side() -> (
        String,
        tokio::task::JoinHandle<tokio_tungstenite::WebSocketStream<TcpStream>>,
    ) {
        let l = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("ws://{}/", l.local_addr().unwrap());
        let h = tokio::spawn(async move {
            tokio_tungstenite::accept_async(l.accept().await.unwrap().0)
                .await
                .unwrap()
        });
        (url, h)
    }

    async fn next_binary(r: &mut tokio_tungstenite::WebSocketStream<TcpStream>) -> Vec<u8> {
        loop {
            match r.next().await.unwrap().unwrap() {
                Message::Binary(b) => return b.to_vec(),
                Message::Text(t) if t.as_str() == "ping" => {}
                m => panic!("unexpected {m:?}"),
            }
        }
    }

    #[tokio::test]
    async fn bytes_both_ways_then_the_host_leaves() {
        let (url, relay) = relay_side().await;
        let (ws, _) = tokio_tungstenite::connect_async(url).await.unwrap();
        let mut relay = relay.await.unwrap();
        let (mut game, app) = duplex(1 << 16);
        let (tx, mut rx) = mpsc::unbounded_channel();
        let pumping = tokio::spawn(async move { pump(app, ws, &tx).await });

        // The host's screen packet reaches the game as it is (the game's own framing).
        let packet = [5u8, 0, 0, 0, 3, 1, 2, 3, 4];
        relay
            .send(Message::Binary(packet.to_vec().into()))
            .await
            .unwrap();
        let mut got = [0u8; 9];
        game.read_exact(&mut got).await.unwrap();
        assert_eq!(got, packet);

        // A click from the game reaches the relay whole.
        game.write_all(&[2, 0, 0, 0, 9, 9]).await.unwrap();
        let mut sent = Vec::new();
        while sent.len() < 6 {
            sent.extend(next_binary(&mut relay).await);
        }
        assert_eq!(sent, [2, 0, 0, 0, 9, 9]);

        // Away and back.
        relay
            .send(Message::Text(r#"{"t":"away"}"#.into()))
            .await
            .unwrap();
        relay
            .send(Message::Text(r#"{"t":"back"}"#.into()))
            .await
            .unwrap();
        assert_eq!(rx.recv().await, Some(Event::HostAway));
        assert_eq!(rx.recv().await, Some(Event::HostBack));

        // The host left (4000): the game gets the last bytes, then the end of its connection.
        relay
            .send(Message::Binary(vec![1, 0, 0, 0, 4].into()))
            .await
            .unwrap();
        relay
            .close(Some(CloseFrame {
                code: CloseCode::from(4000),
                reason: "host_left".into(),
            }))
            .await
            .unwrap();
        let reason = tokio::time::timeout(Duration::from_secs(5), pumping)
            .await
            .expect("the pump ends");
        assert_eq!(reason.unwrap(), "host_left");
        let mut rest = Vec::new();
        game.read_to_end(&mut rest).await.unwrap();
        assert_eq!(rest, [1, 0, 0, 0, 4]);
    }

    #[tokio::test]
    async fn the_game_leaves() {
        let (url, relay) = relay_side().await;
        let (ws, _) = tokio_tungstenite::connect_async(url).await.unwrap();
        let mut relay = relay.await.unwrap();
        let (mut game, app) = duplex(1 << 16);
        let (tx, _rx) = mpsc::unbounded_channel();
        let pumping = tokio::spawn(async move { pump(app, ws, &tx).await });
        game.write_all(&[1, 0, 0, 0, 4]).await.unwrap(); // the joiner's last packet, then its close
        drop(game);
        let mut sent = Vec::new();
        let close = loop {
            match relay.next().await.unwrap().unwrap() {
                Message::Binary(b) => sent.extend(b.to_vec()),
                Message::Close(f) => break f,
                _ => {}
            }
        };
        assert_eq!(
            sent,
            [1, 0, 0, 0, 4],
            "the last packet goes before the close"
        );
        assert_eq!(close.map(|f| f.code), Some(CloseCode::Normal));
        let _ = relay.next().await; // sends the relay's answer to the close, as the relay app does at once
        let reason = tokio::time::timeout(Duration::from_secs(5), pumping)
            .await
            .expect("the pump ends");
        assert_eq!(reason.unwrap(), "game_left");
    }

    #[tokio::test]
    async fn the_game_leaves_and_the_relay_never_answers() {
        let (url, relay) = relay_side().await;
        let (ws, _) = tokio_tungstenite::connect_async(url).await.unwrap();
        let _relay = relay.await.unwrap(); // never read: no answer to the close
        let (game, app) = duplex(1 << 16);
        let (tx, _rx) = mpsc::unbounded_channel();
        let pumping = tokio::spawn(async move { pump(app, ws, &tx).await });
        drop(game);
        let reason = tokio::time::timeout(Duration::from_secs(6), pumping)
            .await
            .expect("ends after 3 s");
        assert_eq!(reason.unwrap(), "game_left");
    }

    #[test]
    fn the_first_ticket_only_while_fresh() {
        let (tx, _rx) = mpsc::unbounded_channel();
        let s = Shared {
            lobby: Lobby::new("http://127.0.0.1:1").unwrap(),
            code: "K7M2Q9RT".into(),
            password: None,
            allowed: vec![],
            first: Mutex::new(Some(("t1".into(), Instant::now()))),
            events: tx,
        };
        assert_eq!(s.fresh_ticket().as_deref(), Some("t1"));
        assert_eq!(s.fresh_ticket(), None, "a ticket works once");
        *s.first.lock().unwrap() = Some((
            "t2".into(),
            Instant::now() - TICKET_FRESH - Duration::from_secs(1),
        ));
        assert_eq!(
            s.fresh_ticket(),
            None,
            "an old one is not used: the lobby gives a new one"
        );
    }

    #[tokio::test]
    async fn a_connection_from_another_computer_is_dropped() {
        // The listener takes the game's connection only from this computer's own addresses.
        let l = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let at = l.local_addr().unwrap();
        let (tx, mut rx) = mpsc::unbounded_channel();
        let shared = Arc::new(Shared {
            lobby: Lobby::new("http://127.0.0.1:1").unwrap(),
            code: "K7M2Q9RT".into(),
            password: None,
            allowed: vec![Ipv4Addr::new(10, 9, 8, 7)], // not 127.0.0.1
            first: Mutex::new(None),
            events: tx,
        });
        let accepting = tokio::spawn(accept_loop(l, shared));
        let mut c = TcpStream::connect(at).await.unwrap();
        let mut b = [0u8; 1];
        assert_eq!(c.read(&mut b).await.unwrap(), 0, "closed at once");
        assert!(rx.try_recv().is_err(), "no join was tried");
        accepting.abort();
    }

    #[test]
    fn close_codes() {
        assert_eq!(close_reason(Some(CloseCode::from(4000))), "host_left");
        assert_eq!(close_reason(Some(CloseCode::from(4003))), "kicked");
        assert_eq!(close_reason(Some(CloseCode::Normal)), "game_left");
        assert_eq!(close_reason(Some(CloseCode::from(1008))), "connection_lost");
        assert_eq!(close_reason(None), "connection_lost");
    }

    fn a_game() -> Game {
        Game {
            code: "K7M2Q9RT".into(),
            name: "Sunday".into(),
            host_name: "Matt".into(),
            version: String::new(),
            database: String::new(),
            season: 2001,
            day: String::new(),
            human_clubs: vec![],
            free_seats: 1,
            managers_online: 1,
            password: false,
        }
    }

    /// A free UDP port on 127.0.0.1.
    async fn free_udp_port() -> u16 {
        let s = UdpSocket::bind("127.0.0.1:0").await.unwrap();
        s.local_addr().unwrap().port()
    }

    /// The next list answer the game's socket gets, and its sender.
    async fn next_ack(game: &UdpSocket) -> (Vec<u8>, SocketAddr) {
        let mut buf = [0u8; 2048];
        let (n, from) = tokio::time::timeout(Duration::from_secs(5), game.recv_from(&mut buf))
            .await
            .expect("an answer within 5 s")
            .unwrap();
        (buf[..n].to_vec(), from)
    }

    /// The real 3.9.68 game binds its list socket to each address its ~net.out gives (0x8aec05), which on a computer
    /// with several adapters need not be the one the system picks for the internet. The unasked answer reaches it on
    /// any of the computer's addresses, and always from the same address: one row (the game lists each sender, 0x77b145).
    #[tokio::test]
    async fn the_unasked_answer_reaches_a_game_on_any_own_address() {
        let (first, second) = (Ipv4Addr::new(127, 0, 0, 2), Ipv4Addr::new(127, 0, 0, 3));
        let game = UdpSocket::bind((second, 0)).await.unwrap();
        let port = game.local_addr().unwrap().port();
        let cfg = Config::for_addresses(
            Lobby::new("http://127.0.0.1:1").unwrap(),
            &a_game(),
            None,
            None,
            vec![first, second],
            port,
            None,
        );
        let (tx, _rx) = mpsc::unbounded_channel();
        let running = tokio::spawn(run(cfg, tx));
        for _ in 0..2 {
            let (ack, from) = next_ack(&game).await;
            assert_eq!(&ack[..19], list::ACK);
            assert_eq!(ack.len(), list::ACK_LEN);
            assert_eq!(
                from.ip(),
                std::net::IpAddr::V4(first),
                "one row, at the first address"
            );
        }
        running.abort();
    }

    /// The game's ~net.out reading can land on a 169.254.x address (Bluetooth, an unplugged adapter): its list socket
    /// is then there (0x8aec05). The app never listens or sends from such an address, but answers to it, still from the
    /// first address. 127.0.0.7 stands in for one here.
    #[tokio::test]
    async fn the_unasked_answer_reaches_a_game_on_a_link_local_address() {
        let (first, link_local) = (Ipv4Addr::new(127, 0, 0, 6), Ipv4Addr::new(127, 0, 0, 7));
        let game = UdpSocket::bind((link_local, 0)).await.unwrap();
        let port = game.local_addr().unwrap().port();
        let mut cfg = Config::for_addresses(
            Lobby::new("http://127.0.0.1:1").unwrap(),
            &a_game(),
            None,
            None,
            vec![first],
            port,
            None,
        );
        cfg.also_answer(&[link_local]);
        assert_eq!(
            cfg.listen,
            [SocketAddrV4::new(first, port)],
            "no listening there"
        );
        assert_eq!(cfg.allowed_peers, [first]);
        assert_eq!(
            cfg.game_view_targets(),
            [first, link_local],
            "counted as the game's address"
        );
        let (tx, _rx) = mpsc::unbounded_channel();
        let running = tokio::spawn(run(cfg, tx));
        let (ack, from) = next_ack(&game).await;
        assert_eq!(&ack[..19], list::ACK);
        assert_eq!(
            from.ip(),
            std::net::IpAddr::V4(first),
            "one row, at the first address"
        );
        running.abort();
    }

    /// Review C211: without the first address to send from (its bind failed), nothing goes to a 169.254.x address:
    /// from any other socket the system picks the source, and the row would be at an address the app does not listen on.
    #[tokio::test]
    async fn no_answer_to_a_link_local_address_without_the_first_address() {
        let (first, link_local) = (Ipv4Addr::new(127, 0, 0, 8), Ipv4Addr::new(127, 0, 0, 9));
        let game = UdpSocket::bind((link_local, 0)).await.unwrap();
        let port = game.local_addr().unwrap().port();
        let mut cfg = Config::for_addresses(
            Lobby::new("http://127.0.0.1:1").unwrap(),
            &a_game(),
            None,
            None,
            vec![first],
            port,
            None,
        );
        cfg.also_answer(&[link_local]);
        cfg.answer_from = None;
        let (tx, _rx) = mpsc::unbounded_channel();
        let running = tokio::spawn(run(cfg, tx));
        let mut buf = [0u8; 2048];
        let got = tokio::time::timeout(Duration::from_secs(3), game.recv_from(&mut buf)).await;
        assert!(got.is_err(), "no datagram: {got:?}");
        running.abort();
    }

    /// The same for the asked answer: without the first address, a question from an address the app does not listen
    /// on (a game list socket on a 169.254.x address) gets no answer from the socket that heard it (review C211).
    #[tokio::test]
    async fn no_asked_answer_to_an_unlistened_address_without_the_first_address() {
        let (first, link_local) = (Ipv4Addr::new(127, 0, 0, 10), Ipv4Addr::new(127, 0, 0, 11));
        let game = UdpSocket::bind((link_local, 0)).await.unwrap();
        let port = game.local_addr().unwrap().port();
        let list_at = SocketAddrV4::new(Ipv4Addr::LOCALHOST, free_udp_port().await);
        let mut cfg = Config::for_addresses(
            Lobby::new("http://127.0.0.1:1").unwrap(),
            &a_game(),
            None,
            None,
            vec![first],
            port,
            Some(list_at),
        );
        cfg.answer_to.clear();
        cfg.answer_from = None;
        let (tx, mut rx) = mpsc::unbounded_channel();
        let running = tokio::spawn(run(cfg, tx));
        assert!(matches!(rx.recv().await, Some(Event::Waiting { .. })));
        game.send_to(b"CM3 LIST SERVER REQ\0", list_at)
            .await
            .unwrap();
        let mut buf = [0u8; 2048];
        let got = tokio::time::timeout(Duration::from_secs(3), game.recv_from(&mut buf)).await;
        assert!(got.is_err(), "no datagram: {got:?}");
        running.abort();
    }

    /// Asked: the answer goes back to the asking socket, from the same first address.
    #[tokio::test]
    async fn the_asked_answer_comes_from_the_first_address() {
        let (first, second) = (Ipv4Addr::new(127, 0, 0, 4), Ipv4Addr::new(127, 0, 0, 5));
        let game = UdpSocket::bind((second, 0)).await.unwrap();
        let port = game.local_addr().unwrap().port();
        let list_at = SocketAddrV4::new(Ipv4Addr::LOCALHOST, free_udp_port().await);
        let mut cfg = Config::for_addresses(
            Lobby::new("http://127.0.0.1:1").unwrap(),
            &a_game(),
            None,
            None,
            vec![first, second],
            port,
            Some(list_at),
        );
        cfg.answer_to.clear(); // only the asked answer
        let (tx, mut rx) = mpsc::unbounded_channel();
        let running = tokio::spawn(run(cfg, tx));
        assert!(matches!(rx.recv().await, Some(Event::Waiting { .. })));
        game.send_to(b"CM3 LIST SERVER REQ\0", list_at)
            .await
            .unwrap();
        let (ack, from) = next_ack(&game).await;
        assert_eq!(&ack[..19], list::ACK);
        assert_eq!(from.ip(), std::net::IpAddr::V4(first));
        assert_eq!(rx.recv().await, Some(Event::ListAnswered));
        running.abort();
    }

    #[test]
    fn this_computer() {
        let g = Game {
            code: "K7M2Q9RT".into(),
            name: "Sunday".into(),
            host_name: "Matt".into(),
            version: String::new(),
            database: String::new(),
            season: 2001,
            day: String::new(),
            human_clubs: vec![],
            free_seats: 1,
            managers_online: 1,
            password: false,
        };
        let c = Config::for_this_computer(
            Lobby::new("https://online.cm0102.app").unwrap(),
            &g,
            None,
            None,
        );
        assert!(
            c.listen
                .iter()
                .all(|a| a.port() == 6667 && !a.ip().is_loopback()),
            "never 127.0.0.1 (0x8af3e5)"
        );
        assert_eq!(
            c.answer_to, c.listen,
            "the game's list socket can be on any own address"
        );
        assert!(
            c.answer_only_from_first
                .iter()
                .all(|a| a.ip().is_link_local() && a.port() == 6667),
            "and on a 169.254.x one"
        );
        assert_eq!(
            c.answer_from,
            c.listen.first().map(|a| SocketAddrV4::new(*a.ip(), 0)),
            "one row: always from the first address, never from port 6667"
        );
        assert_eq!(c.check_game_view, cfg!(windows));
        assert_eq!(c.list_port.is_some(), cfg!(windows));
    }
}
