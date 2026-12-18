"""Exercise a fresh installation of the exact release ZIP on loopback."""
import hashlib
import json
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen
import zipfile

folder = Path(sys.argv[1] if len(sys.argv) > 1 else 'dist')
name = 'FJRoom-v' + Path('VERSION').read_text().strip() + '-cPanel.zip'
package = folder / name
assert (folder / 'SHA256SUMS').read_text() == f'{hashlib.sha256(package.read_bytes()).hexdigest()}  {name}\n'
with tempfile.TemporaryDirectory() as private:
    app = Path(private) / 'FJRoom'
    with zipfile.ZipFile(package) as z:
        assert z.testzip() is None
        paths = z.namelist()
        assert all(p.startswith('FJRoom/') and '..' not in p.split('/') for p in paths)
        assert [p for p in paths if p.startswith('FJRoom/config/')] == ['FJRoom/config/example.php']
        assert [p for p in paths if p.startswith('FJRoom/var/')] == ['FJRoom/var/']
        assert not any(p.startswith(('FJRoom/node_modules/', 'FJRoom/tests/', 'FJRoom/.git')) for p in paths)
        z.extractall(private)
    for rel in ['LICENSE', 'THIRD_PARTY.md', 'INSTALL.md', 'public/.htaccess',
                'public/admin/.htaccess', 'public/assets/v9/.htaccess', 'public/preview/.htaccess',
                'public/assets/room951.min.css', 'public/assets/v9/start952.min.js', 'public/assets/v9/lens95.svg', 'public/admin/panel8.css',
                'public/assets/v9/php.part02', 'public/assets/v9/quickjs.wasm', 'public/assets/v9/micropython.wasm']:
        assert (app / rel).read_bytes() == Path(rel).read_bytes(), rel
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        host = '127.0.0.1:' + str(sock.getsockname()[1])
    origin = 'http://' + host
    sample = (app / 'config/example.php').read_text()
    (app / 'config/local.php').write_text(sample.replace('https://voice.example.com', origin))
    proc = subprocess.Popen(['php', '-S', host, '-t', 'public'], cwd=app, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                with urlopen(origin + '/', timeout=4) as response:
                    assert response.read() == Path('public/index.html').read_bytes()
                break
            except OSError:
                if proc.poll() is not None:
                    raise
                time.sleep(.05)
        else:
            raise RuntimeError('Test server unavailable')
        with urlopen(origin + '/api.php', timeout=8) as response:
            assert json.load(response)['csrf']
        assert (app / 'var/rooms.sqlite').is_file()
    finally:
        proc.terminate()
        proc.wait(timeout=10)
print('ZIP integrity, private directories, access rules and fresh PHP/SQLite startup passed')
