//! The addresses the standard game finds for itself, read from `ipconfig` text the way it reads its `~net.out`.
//!
//! `TcpIp::scan_adapter_addresses` 0x8aee20 (3.9.68 cm0102.exe; network code reading, section 5): on Windows 2000 and
//! later it runs `%windir%\system32\ipconfig > ~net.out` (0x8aef84..0x8aefee) and reads the file 200 bytes a line
//! (0x8af030). It counts every `:` character, not every line (0x8af05c..0x8af06a). On a line with a colon, when that count
//! mod 5 is 3 (0x8aef89, 0x8af082..0x8af096) it reads the text after the line's first colon and its spaces with
//! `%d.%d.%d.%d` (0x8af0ba..0x8af100) as an adapter address, and keeps it unless it is 0 or the text is `127.0.0.1`
//! (0x8af13e..0x8af18c). When the count mod 5 is 4 it reads that adapter's mask (0x8af196..0x8af267).
//!
//! This fits Windows 2000's `ipconfig` (an adapter, its DNS suffix, address, mask and gateway: five colons). On Windows
//! 10 and 11 every IPv6 address adds several colons and a disconnected adapter fewer, so the game reads wrong lines:
//! the forum's most common network problem. The game binds its list sockets only to the addresses it read (0x8aec05),
//! so when none of them is one of the computer's own, its game list stays empty whatever the app answers.

use std::net::Ipv4Addr;

/// `%d.%d.%d.%d` at the start of `s`: the four numbers, or None when the game's `sscanf` reads fewer than four (its
/// entry then holds what an earlier line left on the stack: not a reliable address).
fn scan_ipv4(s: &str) -> Option<Ipv4Addr> {
    let mut rest = s;
    let mut parts = [0u8; 4];
    for (i, p) in parts.iter_mut().enumerate() {
        if i > 0 {
            rest = rest.strip_prefix('.')?;
        }
        let t = rest.trim_start(); // %d skips white space
        let digits = t
            .char_indices()
            .take_while(|(j, c)| c.is_ascii_digit() || (*j == 0 && (*c == '-' || *c == '+')))
            .count();
        let n: i64 = t[..digits].parse().ok()?;
        *p = n as u8; // the game stores the low byte (0x8af114..0x8af123)
        rest = &t[digits..];
    }
    Some(Ipv4Addr::from(parts))
}

/// The adapter addresses the game takes from this `ipconfig` text (Windows 2000 and later), in its order. An address
/// line the game cannot read as four numbers is left out.
pub fn game_addresses(ipconfig: &str) -> Vec<Ipv4Addr> {
    let mut colons: i64 = 0;
    let mut out = Vec::new();
    for line in ipconfig.lines() {
        let n = line.matches(':').count() as i64;
        if n == 0 {
            continue;
        }
        colons += n;
        if colons % 5 != 3 {
            continue;
        }
        let after = &line[line.find(':').unwrap() + 1..];
        let text = after.trim_start_matches(' ');
        match scan_ipv4(text) {
            Some(a) if !a.is_unspecified() && text != "127.0.0.1" => out.push(a),
            _ => {}
        }
    }
    out
}

/// The computer's own addresses that the game also found: where its game list listens. Empty: the list cannot work.
pub fn game_sees(ipconfig: &str, own: &[Ipv4Addr]) -> Vec<Ipv4Addr> {
    let mut seen: Vec<Ipv4Addr> = game_addresses(ipconfig)
        .into_iter()
        .filter(|a| own.contains(a))
        .collect();
    seen.dedup();
    seen
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Windows 2000's layout, the one the game was written for: it works.
    const WIN2000: &str = "
Windows 2000 IP Configuration

Ethernet adapter Local Area Connection:

        Connection-specific DNS Suffix  . :
        IP Address. . . . . . . . . . . . : 192.168.0.5
        Subnet Mask . . . . . . . . . . . : 255.255.255.0
        Default Gateway . . . . . . . . . : 192.168.0.1
";

    /// Windows 10 and 11: one adapter with a link-local IPv6 address already moves the count.
    const WIN11_ONE: &str = "
Windows IP Configuration


Ethernet adapter Ethernet:

   Connection-specific DNS Suffix  . : home
   Link-local IPv6 Address . . . . . : fe80::5d2b:1a4c:83e9:7f12%7
   IPv4 Address. . . . . . . . . . . : 192.168.1.23
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1
";

    /// A developer's PC: a disconnected adapter, Wi-Fi, WSL's vEthernet.
    const WIN11_DEV: &str = "
Windows IP Configuration


Ethernet adapter Ethernet:

   Media State . . . . . . . . . . . : Media disconnected
   Connection-specific DNS Suffix  . :

Wireless LAN adapter Wi-Fi:

   Connection-specific DNS Suffix  . : home
   Link-local IPv6 Address . . . . . : fe80::1c2d:3e4f:5a6b:7c8d%14
   IPv4 Address. . . . . . . . . . . : 192.168.1.23
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1

Ethernet adapter vEthernet (WSL (Hyper-V firewall)):

   Connection-specific DNS Suffix  . :
   Link-local IPv6 Address . . . . . : fe80::a1b2:c3d4:e5f6:1234%45
   IPv4 Address. . . . . . . . . . . : 172.27.80.1
   Subnet Mask . . . . . . . . . . . : 255.255.240.0
   Default Gateway . . . . . . . . . :
";

    #[test]
    fn windows_2000_works() {
        assert_eq!(game_addresses(WIN2000), [Ipv4Addr::new(192, 168, 0, 5)]);
    }

    #[test]
    fn windows_11_reads_the_ipv6_line() {
        // Colons: adapter 1, suffix 2, link-local 8 (mod 5 = 3: the IPv6 line is read as the address), IPv4 9.
        assert!(game_addresses(WIN11_ONE).is_empty());
        let own = [Ipv4Addr::new(192, 168, 1, 23)];
        assert!(game_sees(WIN11_ONE, &own).is_empty());
    }

    #[test]
    fn a_developers_pc() {
        // Colons: Ethernet 1 2 3 (the empty DNS suffix is read as an address: none), Wi-Fi 4 5 11 12 13 (its mask
        // line is read as an address) 14, vEthernet 15 16 22 23 (its IPv4 line: the game's only own address) 24 25.
        assert_eq!(
            game_addresses(WIN11_DEV),
            [
                Ipv4Addr::new(255, 255, 255, 0),
                Ipv4Addr::new(172, 27, 80, 1)
            ]
        );
        // The game's list listens on WSL's address, not on the Wi-Fi one the system picks for the internet.
        let own = [
            Ipv4Addr::new(192, 168, 1, 23),
            Ipv4Addr::new(172, 27, 80, 1),
        ];
        assert_eq!(game_sees(WIN11_DEV, &own), [Ipv4Addr::new(172, 27, 80, 1)]);
    }

    #[test]
    fn the_game_finds_one_of_ours() {
        let own = [Ipv4Addr::new(192, 168, 0, 5), Ipv4Addr::new(10, 0, 0, 2)];
        assert_eq!(game_sees(WIN2000, &own), [Ipv4Addr::new(192, 168, 0, 5)]);
    }

    #[test]
    fn loopback_and_zero_are_skipped() {
        let t = "a:\nb:\nIP Address: 127.0.0.1\nm:\ng:\na:\nb:\nIP Address: 0.0.0.0\nm:\ng:\n";
        assert!(game_addresses(t).is_empty());
    }

    #[test]
    fn scan_like_sscanf() {
        assert_eq!(scan_ipv4("10.1.2.3"), Some(Ipv4Addr::new(10, 1, 2, 3)));
        assert_eq!(
            scan_ipv4("10.1.2.3 (Preferred)"),
            Some(Ipv4Addr::new(10, 1, 2, 3))
        );
        assert_eq!(scan_ipv4("fe80::1%7"), None);
        assert_eq!(scan_ipv4("2001:db8::1"), None);
        assert_eq!(scan_ipv4(""), None);
    }
}
