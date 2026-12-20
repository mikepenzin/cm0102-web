//! The app's errors-only log (`%LOCALAPPDATA%\app.cm0102.link\logs\link.log` on Windows): one line per error the
//! window shows, so a friend or the owner can send the real cause. Each line holds the time, the error's code and,
//! for `network`, its kind and cause ([`crate::lobby::LobbyError::detail`]). Never its message, a ticket, a password,
//! a web address, a game code or a file name: the detail is built without the request's address, and nothing else is
//! written. The file keeps at most [`MAX_BYTES`]; then it becomes `link.log.old` and a new one starts.

use crate::lobby::LobbyError;
use std::io::Write;
use std::path::Path;

pub const FILE: &str = "link.log";
pub const MAX_BYTES: u64 = 256 * 1024;

/// One line: seconds since 1970 (UTC), the code, and the detail when there is one.
pub fn line(at_unix: u64, e: &LobbyError) -> String {
    match &e.detail {
        Some(d) => format!("{at_unix} {} {}\n", e.code, d.replace(['\r', '\n'], " ")),
        None => format!("{at_unix} {}\n", e.code),
    }
}

/// Adds the error to the log in `dir` (made when missing). A failure to write is ignored: the log never stops the app.
pub fn append(dir: &Path, e: &LobbyError) {
    let at = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_secs());
    let _ = write(dir, &line(at, e));
}

fn write(dir: &Path, text: &str) -> std::io::Result<()> {
    std::fs::create_dir_all(dir)?;
    let path = dir.join(FILE);
    if std::fs::metadata(&path).is_ok_and(|m| m.len() >= MAX_BYTES) {
        std::fs::rename(&path, dir.join(format!("{FILE}.old")))?;
    }
    std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)?
        .write_all(text.as_bytes())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> std::path::PathBuf {
        let d = std::env::temp_dir().join(format!("link-log-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        d
    }

    #[test]
    fn a_line_holds_the_code_and_detail_only() {
        let mut e = LobbyError::new(
            "network",
            "error sending request for url (https://x/v1/games/K7M2Q9RT)",
        );
        e.detail = Some("tls: received corrupt message\nof type InvalidContentType".into());
        assert_eq!(
            line(1766222100, &e),
            "1766222100 network tls: received corrupt message of type InvalidContentType\n"
        );
        let e = LobbyError::new("wrong_password", "Wrong game password for K7M2Q9RT");
        assert_eq!(line(5, &e), "5 wrong_password\n", "never the message");
    }

    #[test]
    fn appends_and_keeps_the_file_small() {
        let d = temp_dir("append");
        let e = LobbyError::new("unknown_game", "");
        append(&d, &e);
        append(&d, &e);
        let text = std::fs::read_to_string(d.join(FILE)).unwrap();
        assert_eq!(text.lines().count(), 2);
        assert!(text.lines().all(|l| l.ends_with(" unknown_game")));
        std::fs::write(d.join(FILE), vec![b'x'; MAX_BYTES as usize]).unwrap();
        append(&d, &e);
        assert!(
            std::fs::metadata(d.join(FILE)).unwrap().len() < 100,
            "a new file"
        );
        assert_eq!(
            std::fs::metadata(d.join(format!("{FILE}.old")))
                .unwrap()
                .len(),
            MAX_BYTES
        );
        let _ = std::fs::remove_dir_all(&d);
    }
}
