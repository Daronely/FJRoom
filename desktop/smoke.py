"""Launch the installed release on a disposable Windows runner."""
import os
import subprocess
import time
from pathlib import Path

import psutil
from pywinauto import Desktop

exe = Path(os.environ["LOCALAPPDATA"]) / "Programs/FJRoom/FJRoom.exe"
app = subprocess.Popen([str(exe)])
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
        if attempt in (1, 8, 15):
            print(f"::notice::Window titles {[w.window_text() for w in views]}, child count {len(children)}, buttons {labels[:8]}", flush=True)
            if not labels:
                print(f"::notice::Text {[t.window_text()[:110] for w in views for t in w.descendants(control_type='Text')][:3]}", flush=True)
        if any(label.strip() in ("Create room", "ساخت اتاق") for label in labels):
            break
    else:
        raise RuntimeError("The room creation button was not visible")
    rss = host.memory_info().rss
    total = rss
    for child in children:
        try:
            total += child.memory_info().rss
        except psutil.NoSuchProcess:
            pass
    print(f"::notice::Lobby working sets in MiB. Host {rss/2**20:.1f}, process tree {total/2**20:.1f} including shared pages.")
    views[0].close()
    app.wait(timeout=15)
except Exception as error:
    print(f"::error::{type(error).__name__} {str(error)[:165]}")
    raise
finally:
    if app.poll() is None:
        app.kill()
