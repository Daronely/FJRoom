"""Build a cPanel archive from committed files only. Run at repository root."""
import hashlib
import io
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import tarfile
import zipfile


def build(destination):
    roots = ['config/example.php', 'public', 'migrations', 'src', 'LICENSE',
             'THIRD_PARTY.md', 'INSTALL.md', 'VERSION']
    data = subprocess.check_output(['git', 'archive', '--format=tar', 'HEAD', '--', *roots])
    entries = {}
    with tarfile.open(fileobj=io.BytesIO(data)) as source:
        for item in source:
            path = PurePosixPath(item.name)
            if item.isdir():
                continue
            if (not item.isfile() or path.is_absolute() or '..' in path.parts or
                    (path.name.startswith('.') and path.name != '.htaccess') or
                    path.suffix.lower() in {'.log', '.sqlite', '.db', '.bak', '.zip'} or
                    path.name in {'local.php', 'admin.php'}):
                raise ValueError(f'Unexpected release file {path}')
            entries[item.name] = source.extractfile(item).read()
    version = entries['VERSION'].decode().strip()
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        raise ValueError('Use a three-part version in VERSION')
    name = f'FJRoom-v{version}-cPanel.zip'
    if name.encode() not in entries['INSTALL.md']:
        raise ValueError('Update the package name in INSTALL.md')
    notes = f'docs/releases/v{version}.md'
    if name.encode() not in subprocess.check_output(['git', 'show', f'HEAD:{notes}']):
        raise ValueError(f'Update {notes}')
    entries['var/'] = b''
    destination.mkdir(exist_ok=True, parents=True)
    output = destination / name
    with zipfile.ZipFile(output, 'w') as archive:
        for rel, contents in sorted(entries.items()):
            # Fixed timestamp, order and permissions, independent of checkout and host umask.
            info = zipfile.ZipInfo('FJRoom/' + rel)
            info.create_system = 3
            info.external_attr = (0o40700 << 16 | 0x10) if info.is_dir() else 0o100644 << 16
            archive.writestr(info, contents, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    digest = hashlib.sha256(output.read_bytes()).hexdigest()
    (destination / 'SHA256SUMS').write_text(f'{digest}  {name}\n', encoding='ascii')
    print(name, digest)


if __name__ == '__main__':
    build(Path(sys.argv[1] if len(sys.argv) > 1 else 'dist'))
