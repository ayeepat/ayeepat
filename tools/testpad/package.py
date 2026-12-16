"""Build and exercise a desktop helper against the approved release ZIP."""
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
import tempfile
import zipfile

system = platform.system()
name, suffix, reveal = {'Darwin': ('macOS', 'command', 'open'), 'Linux': ('Linux', 'sh', 'dbus-send')}[system]
release = json.loads(Path('a/release.json').read_text())
digest = release['zip']['sha256']
archive = Path('TestPad.zip').read_bytes()
assert hashlib.sha256(archive).hexdigest() == digest
script = Path('tools/testpad/Prepare.sh').read_text().replace('@SHA256@', digest)
helper = 'TestPad-Prepare.' + suffix
output = Path(f'TestPad-{name}.zip')
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as out:
    item = zipfile.ZipInfo(helper)
    item.external_attr = 0o100755 << 16
    out.writestr(item, script)
    out.writestr('TestPad.zip', archive)

home = Path(tempfile.mkdtemp(prefix='Проверка, TestPad ')).resolve()
subprocess.run(['unzip', '-q', output, '-d', home], check=True)
# Capture native reveal arguments without requiring a desktop in CI.
stub = home / reveal
stub.write_text('#!/bin/sh\nprintf "%s\\n" "$@" > "$HOME/args"\n')
stub.chmod(0o755)
env = dict(os.environ, HOME=str(home), PATH=str(home)+':'+os.environ['PATH'])
for number in (1, 2):
    result = subprocess.check_output([home / helper], env=env, text=True)
    folder = Path(result.splitlines()[-1])
    assert folder.parent == home and len(list(home.glob('TestPad Pocket-*'))) == number
    args = (home / 'args').read_text().splitlines()
    if system == 'Darwin':
        assert args == ['-R', str(folder)]
    else:
        assert 'array:string:'+folder.as_uri() in args
    subprocess.run(['node', 'tools/testpad/verify.mjs', folder], check=True)
(home / 'TestPad.zip').write_bytes(b'invalid')
assert subprocess.run([home / helper], env=env).returncode != 0
assert len(list(home.glob('TestPad Pocket-*'))) == 2
