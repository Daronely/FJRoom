"""Launch the installed release on a disposable Windows runner."""
import os
import subprocess
import time
import tempfile
from statistics import median
from pathlib import Path

import psutil
import win32gui
from pywinauto import Desktop

exe = Path(os.environ["LOCALAPPDATA"]) / "Programs/FJRoom/FJRoom.exe"


def measure(command, label):
    app = subprocess.Popen(command)
    try:
        host = psutil.Process(app.pid)
        ui = Desktop(backend="uia")
        for attempt in range(16):
            time.sleep(3)
            if app.poll() is not None:
                raise RuntimeError(f"Host exited with {app.returncode}")
            children = host.children(recursive=True)
            views = ui.windows(process=app.pid)
            labels = [e.window_text() for view in views for e in view.descendants(control_type="Button")]
            if label=="FJRoom" and attempt in (3, 9) and "Try again" in labels:
                print("::notice::Retrying through the embedded connection screen")
                next(b for w in views for b in w.descendants(control_type="Button") if b.window_text()=="Try again").invoke()
            if attempt in (1, 8, 15):
                print(f"::notice::Window titles {[w.window_text() for w in views]}, child count {len(children)}, buttons {labels[:8]}", flush=True)
                if not labels:
                    print(f"::notice::Text {[t.window_text()[:110] for w in views for t in w.descendants(control_type='Text')][:3]}", flush=True)
            if any(label.strip() in ("Create room", "ساخت اتاق") for label in labels):
                break
        else:
            raise RuntimeError("The room creation button was not visible")
        # Allow startup allocations to settle. Private bytes avoid double-counting
        # shared pages in the browser, renderer and GPU processes.
        time.sleep(8)
        labels = [e.window_text().strip() for view in ui.windows(process=app.pid)
                  for e in view.descendants(control_type="Button")]
        downloads = [text for text in labels if "download for" in text.lower() or "دانلود برای" in text]
        print(f"::notice::{label} installer controls: {downloads}", flush=True)
        if label == "FJRoom" and downloads:
            raise RuntimeError("Installer controls visible inside the Windows client")
        if label == "Edge" and len(downloads) != 1:
            raise RuntimeError("Expected one browser installer control")
        samples = []
        for _ in range(5):
            processes = [host, *host.children(recursive=True)]
            total = 0
            for child in processes:
                try:
                    total += child.memory_info().private
                except psutil.NoSuchProcess:
                    pass
            samples.append(total / 2**20)
            time.sleep(1)
        print(f"::notice::{label} private committed MiB, median of five samples {median(samples):.1f}. Host {host.memory_info().private/2**20:.1f}.")
        if label == "FJRoom":
            window = views[0].handle
            import ctypes
            user32 = ctypes.WinDLL("user32", use_last_error=True)
            user32.GetSystemMenu.restype = ctypes.c_void_p
            user32.GetLastActivePopup.restype = ctypes.c_void_p
            menu = user32.GetSystemMenu(ctypes.c_void_p(window), False)
            if not menu or any(user32.GetMenuState(ctypes.c_void_p(menu), cmd, 0)==-1 for cmd in (0x1100,0x1110)):
                raise RuntimeError("Missing microphone controls")
            if not win32gui.SendMessage(window, 0x007F, 0, 0):
                raise RuntimeError("Missing small title icon")
            # Only reset this disposable profile. No media permissions are granted.
            win32gui.PostMessage(window, 0x0112, 0x1110, 0)
            time.sleep(1)
            if user32.GetLastActivePopup(ctypes.c_void_p(window)) != window:
                raise RuntimeError("WebView2 could not reset the microphone permission")
            print("::notice::Small title icon, microphone menu and profile reset checked.")

            views[0].minimize()
            time.sleep(2)
            if not win32gui.IsIconic(window):
                raise RuntimeError("Minimization failed")
            subprocess.run(command, check=True, timeout=12)
            time.sleep(2)
            if app.poll() is not None or win32gui.IsIconic(window):
                raise RuntimeError("Relaunch did not restore the original window")
            print("::notice::The original desktop window was restored on relaunch.")
        views[0].close()
        app.wait(timeout=15)
    except Exception as error:
        print(f"::error::{type(error).__name__} {str(error)[:165]}")
        raise
    finally:
        if app.poll() is None:
            app.kill()


from urllib.request import urlopen
try:
    with urlopen("https://fj.jx3.ir/",timeout=12) as page:
        print("::notice::Public origin HTTP",page.status)
except Exception as exc:
    print("::notice::Public origin",str(exc)[:125])
measure([str(exe)], "FJRoom")
edge = Path(os.environ["ProgramFiles(x86)"]) / "Microsoft/Edge/Application/msedge.exe"
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
    measure([str(edge), "--no-first-run", "--no-default-browser-check",
             f"--user-data-dir={folder}", "--window-size=1240,840",
             "https://fj.jx3.ir/"], "Edge")
