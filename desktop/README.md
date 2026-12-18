# FJRoom Desktop 1.1.1

[Windows 10/11 x64 installer](https://github.com/Daronely/FJRoom/releases/download/desktop-1.1.1/FJRoom-Setup-x64.exe) · [Portable ZIP](https://github.com/Daronely/FJRoom/releases/download/desktop-1.1.1/FJRoom-Portable-x64.zip) · [Checksums](SHA256SUMS)

A Rust window hosts the live FJRoom service with Microsoft Edge WebView2. The OS supplies the rendering engine. There is no bundled Chromium, Node server or native bridge exposed to the site. Separate preview windows and external HTTPS links open in the default browser when clicked. An internet connection is required.

The client ships its own bilingual connection screen. Select **Try again** after an error. An offline launch can recover when connectivity returns. The matching web release hides download links in the app.

Opening FJRoom again restores the current window. While minimized the host requests a lower memory target from compatible runtimes and leaves the page running for audio. The runtime decides when to release memory.

## Microphone and keyboard

Right-click the title bar or press **Alt+Space**. Choose **Microphone access** to remember Allow or Block for `https://fj.jx3.ir`. Cancel leaves it unchanged. **Ask next time** clears the saved decision for future requests. Turn the mic off or leave the room to stop a current stream. Both builds use the same Windows user profile. Windows privacy settings and managed-device policies still apply.

For a soundboard shortcut, focus the room, leave any text input and try **Ctrl+Shift+7** on a saved pad. The app lets the page handle supported letter and number combinations. Some shortcuts belong to Windows, the keyboard layout or another app. Screen selection and clipboard prompts remain under system control.

با راست‌کلیک روی نوار عنوان یا Alt+Space، گزینهٔ «دسترسی میکروفون» را باز کن. بله اجازه می‌دهد، خیر مسدود می‌کند و لغو چیزی را تغییر نمی‌دهد. «دفعه بعد بپرس» انتخاب را پاک می‌کند. برای قطع صدای جاری، میکروفون را خاموش کن.

## Install

Use the installer for a per-user installation with Start and desktop shortcuts. Alternatively, extract the entire portable ZIP and start FJRoom.exe. Keep the loader DLL beside the application. Install [WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) if missing. These builds are unsigned. Check the downloaded file with PowerShell using `Get-FileHash .\FJRoom-Setup-x64.exe` and compare with SHA256SUMS.

Allow microphone access in Windows Privacy settings and in the application when prompted. Screen sharing, media codecs and speech recognition depend on runtime and operating system support. Sign in separately from your browser. Desktop and portable editions use the same local profile. Closing the app ends the call.

## Updates and removal

Web changes appear on reload. For shell updates, close the app and install the next version or replace the portable files together. To revert, restore the previous pair of files. Remove the installed app through Windows Settings or delete the extracted folder. To erase local account sessions, saved sounds and preferences, close the app and remove `%LOCALAPPDATA%\FJRoom\Profile`. Back up this directory privately before replacing it.

## Build on Linux

Install Rust, the `x86_64-pc-windows-gnu` Rust target, MinGW-w64 GCC and binutils, NSIS, Python 3 and zip. Run `./package.sh`. The script tests URL handling and produces the installer, portable ZIP and hashes in target/. The signed Microsoft WebView2 loader comes from the locked webview2-com-sys dependency. See [notices](Notices.txt). Update the pinned release checksums and tag in the Windows workflow for each release.

The manual Windows workflow checks both downloads against the repository hashes, silently installs the app, opens the service, finds the room creation action through Windows UI Automation, compares private committed memory with a fresh Edge session on the same runner and removes the app. Test real calls, microphone consent, screen selection, transfers, saved sounds, media and reconnection on both Windows versions before relying on them.
