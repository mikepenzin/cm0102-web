//! The computer's own IPv4 addresses. The standard game joins a game at an address (the list row's, or one typed in
//! Join Network Game), so the app takes the game's TCP connection on the computer's own addresses. Never on
//! 127.0.0.1: the game's loopback test binds 127.0.0.1:6667 (0x8af290, at 0x8af3e5).

use std::net::{Ipv4Addr, UdpSocket};

/// The computer's IPv4 addresses that are not loopback, the address the computer would use for the internet first.
pub fn local_ipv4() -> Vec<Ipv4Addr> {
    let mut all: Vec<Ipv4Addr> = if_addrs::get_if_addrs()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|i| match i.ip() {
            std::net::IpAddr::V4(a)
                if !a.is_loopback() && !a.is_unspecified() && !a.is_link_local() =>
            {
                Some(a)
            }
            _ => None,
        })
        .collect();
    all.dedup();
    if let Some(p) = primary_ipv4() {
        if let Some(i) = all.iter().position(|a| *a == p) {
            all.remove(i);
            all.insert(0, p);
        }
    }
    all
}

/// The address the system picks to reach the internet. A UDP "connect" sends nothing.
fn primary_ipv4() -> Option<Ipv4Addr> {
    let s = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).ok()?;
    s.connect((Ipv4Addr::new(192, 0, 2, 1), 9)).ok()?; // TEST-NET-1: never reached
    match s.local_addr().ok()?.ip() {
        std::net::IpAddr::V4(a) if !a.is_unspecified() && !a.is_loopback() => Some(a),
        _ => None,
    }
}

/// What `ipconfig` prints, as the game's address scan reads it (0x8aef84..0x8aefee; [`crate::netout`]). Windows only.
pub fn ipconfig_text() -> Option<String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000; // no console window flashes up
        let out = std::process::Command::new("ipconfig")
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .ok()?;
        // The console's code page: only the colons and digits count, and they are the same in every one.
        Some(String::from_utf8_lossy(&out.stdout).into_owned())
    }
    #[cfg(not(windows))]
    {
        None
    }
}

/// The 169.254.x addresses among these (an adapter with no DHCP answer: Bluetooth, an unplugged one, Wi-Fi Direct).
/// The app never listens on them or names them, but the game's `~net.out` reading can bind its list there.
pub fn link_local_of(all: &[Ipv4Addr]) -> Vec<Ipv4Addr> {
    let mut v: Vec<Ipv4Addr> = all.iter().copied().filter(|a| a.is_link_local()).collect();
    v.dedup();
    v
}

/// The computer's own 169.254.x addresses.
pub fn link_local_ipv4() -> Vec<Ipv4Addr> {
    let all: Vec<Ipv4Addr> = if_addrs::get_if_addrs()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|i| match i.ip() {
            std::net::IpAddr::V4(a) => Some(a),
            _ => None,
        })
        .collect();
    link_local_of(&all)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn link_local_only() {
        let all = [
            Ipv4Addr::new(172, 21, 240, 1),
            Ipv4Addr::new(169, 254, 78, 111),
            Ipv4Addr::LOCALHOST,
            Ipv4Addr::new(192, 168, 1, 76),
            Ipv4Addr::new(169, 254, 42, 157),
        ];
        assert_eq!(
            link_local_of(&all),
            [
                Ipv4Addr::new(169, 254, 78, 111),
                Ipv4Addr::new(169, 254, 42, 157)
            ]
        );
    }
}
