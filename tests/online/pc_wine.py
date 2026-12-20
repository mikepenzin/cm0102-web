"""Private virtual display for the original 3.9.68 client on Ubuntu 24.04.

Install wine, wine32:i386, xvfb, xauth, xdotool, fonts-wine and python3-pil.
Run from the repo root:
  /usr/bin/python3 tests/online/pc_wine.py --self-test
  /usr/bin/python3 tests/online/pc_wine.py /private/clean-game
Use a trusted, disposable game folder with Data, no personal saves or links.
Screenshots stay in a private temporary folder. Review and remove them after use.
Wine is not a sandbox. The self-test checks desktop input and capture only.
"""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

from PIL import ImageGrab, ImageChops

EXE_SHA256 = "0c78e7da6d0bcb4603fa179449bbe6d1b6b5e1c627a22c445d14d489bd9bff86"


def validate(folder):
    exe = folder / 'cm0102.exe'
    if not exe.is_file() or not (folder / 'Data').is_dir():
        raise SystemExit('Expected cm0102.exe and Data in the supplied game directory')
    if hashlib.sha256(exe.read_bytes()).hexdigest() != EXE_SHA256:
        raise SystemExit('Not the 3.9.68 executable listed in tools/clean_files/manifest.tsv')
    if any(p.is_symlink() for p in folder.rglob('*')):
        raise SystemExit('Please use a clean installation without symlinks')


def desktop(folder):
    def xdo(*args):
        subprocess.run(['xdotool', *args], check=True, timeout=60, stdout=subprocess.DEVNULL)

    out = Path(tempfile.mkdtemp(prefix='cm-shots-'))
    print('Private captures in', out, flush=True)
    count = 0

    def capture():
        nonlocal count
        time.sleep(0.6)
        frame = ImageGrab.grab(xdisplay=os.environ['DISPLAY']).convert('RGB')
        count += 1
        path = out / f'{count:03}.png'
        frame.save(path)
        print(path, flush=True)
        return frame

    with tempfile.TemporaryDirectory(prefix='cm-wine-') as tmp:
        work = Path(tmp)
        if folder:
            shutil.copytree(folder, work / 'game')
        # Keep repository credentials and invite values out of Wine's environment.
        env = {k: os.environ[k] for k in ('PATH', 'DISPLAY', 'XAUTHORITY', 'HOME', 'LANG') if k in os.environ}
        env.update(WINEPREFIX=str(work / 'prefix'), WINEARCH='win32',
                   WINEDEBUG='-all', WINEDLLOVERRIDES='mscoree,mshtml=')
        proc = subprocess.Popen(['wine', 'cm0102.exe' if folder else 'notepad.exe'],
                                cwd=work / 'game' if folder else work, env=env,
                                stdin=subprocess.DEVNULL)
        try:
            if not folder:
                xdo('search', '--sync', '--onlyvisible', '--class', 'notepad', 'windowfocus')
                before = capture()
                xdo('type', '--delay', '50', 'CM desktop capture test')
                after = capture()
                # Exclude a blinking caret as the only difference.
                diff = ImageChops.difference(before, after).convert('L')
                if sum(diff.histogram()[32:]) < 100:
                    raise SystemExit('No meaningful change after typing')
                print('PASS: Wine desktop input and screenshot change')
                return
            time.sleep(4)
            capture()
            while proc.poll() is None:
                command = input('shot | click X Y | key NAME | address IPv4 | quit > ').split()
                match command:
                    case ['quit']:
                        return
                    case ['shot']:
                        pass
                    case ['click', x, y] if x.isdecimal() and y.isdecimal() and int(x)<1024 and int(y)<768:
                        xdo('mousemove', x, y, 'click', '1')
                    case ['key', key] if key in ('Return','Escape','Tab','BackSpace','space','Down','Up'):
                        xdo('key', key)
                    case ['address', ip]:
                        from ipaddress import IPv4Address
                        xdo('type', '--delay', '75', str(IPv4Address(ip)))
                    case _:
                        continue
                capture()
            raise SystemExit(f'Game closed with status {proc.returncode}. Review the captures.')
        finally:
            subprocess.run(['wineserver', '-k'], env=env, timeout=10)
            proc.wait(timeout=15)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game', nargs='?', type=Path)
    parser.add_argument('--self-test', action='store_true')
    parser.add_argument('--inside-xvfb', action='store_true', help=argparse.SUPPRESS)
    args = parser.parse_args()
    if bool(args.game) == args.self_test:
        parser.error('Supply either a game folder or --self-test')
    if args.game:
        validate(args.game)
    if not args.inside_xvfb:
        os.execvp('xvfb-run', ['xvfb-run', '-a', '-s', '-screen 0 1024x768x24 -nolisten tcp',
                               sys.executable, __file__, '--inside-xvfb', *sys.argv[1:]])
    desktop(args.game)
