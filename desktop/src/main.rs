#![cfg_attr(windows, windows_subsystem = "windows")]

#[cfg(windows)]
mod win;

const HOME: &str = "https://fj.jx3.ir/";

fn trusted(uri: &str) -> bool {
    uri.starts_with(HOME)
}

// Only web links resulting from a click may leave the app.
fn external(uri: &str, clicked: bool) -> bool {
    clicked && uri.starts_with("https://") && !uri.contains(['\\', '"', '\r', '\n', '\0'])
}

#[cfg(windows)]
fn main() {
    win::run()
}

#[cfg(not(windows))]
fn main() {
    eprintln!("FJRoom Desktop requires Windows 10 or 11.");
}

#[test]
fn navigation_policy() {
    assert!(trusted(HOME));
    assert!(trusted("https://fj.jx3.ir/#invite"));
    for url in [
        "http://fj.jx3.ir/",
        "https://fj.jx3.ir.evil.org/",
        "https://fj.jx3.ir@example.org/",
        "file:///C:/",
        "data:text/html,hello",
    ] {
        assert!(!trusted(url));
    }
    assert!(!external(HOME, false));
    assert!(external("https://github.com/Daronely/FJRoom", true));
    for url in [
        "javascript:alert(1)",
        "file:///C:/",
        "ms-settings:",
        "http://example.com/",
    ] {
        assert!(!external(url, true));
    }
}

// Only reserve the soundboard's chords, preserving editing, zoom and Alt+F4.
#[cfg(any(windows, test))]
fn pad_key(key: u32, ctrl: bool, alt: bool, shift: bool) -> bool {
    matches!(key,0x30..=0x39|0x41..=0x5a) && (ctrl as u8 + alt as u8 + shift as u8) == 2
}

#[test]
fn shortcut_policy() {
    assert!(pad_key(0x52, true, false, true));
    assert!(pad_key(0x31, true, true, false));
    assert!(pad_key(0x41, false, true, true));
    assert!(!pad_key(0x43, true, false, false));
    assert!(!pad_key(0x73, false, true, false));
    assert!(!pad_key(0xbb, true, false, true));
}
