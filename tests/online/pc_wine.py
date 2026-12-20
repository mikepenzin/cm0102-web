"""Private virtual display for the original 3.9.68 client on Ubuntu 24.04.

See pc_join.md for the 32-bit graphics packages. Run from the repo root.
  /usr/bin/python3 tests/online/pc_wine.py --self-test
  /usr/bin/python3 tests/online/pc_wine.py /private/clean-game
Use a trusted, disposable game folder with Data, no personal saves or links.
Screenshots stay in a private temporary folder. Review and remove them after use.
Wine can access host files. The self-test checks desktop input and capture only.
"""
import argparse
import hashlib
from ipaddress import IPv4Address
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time

from PIL import ImageGrab, ImageChops

EXE_SHA256 = "0c78e7da6d0bcb4603fa179449bbe6d1b6b5e1c627a22c445d14d489bd9bff86"


def validate(folder):
    if folder.is_symlink() or any(p.is_symlink() for p in folder.rglob('*')):
        raise SystemExit('Please use a clean installation without symlinks')
    exe = folder / 'cm0102.exe'
    if not exe.is_file() or not (folder / 'Data').is_dir():
        raise SystemExit('Expected cm0102.exe and Data in the supplied game directory')
    if hashlib.sha256(exe.read_bytes()).hexdigest() != EXE_SHA256:
        raise SystemExit('Not the 3.9.68 executable listed in tools/clean_files/manifest.tsv')


def desktop(folder):
    def xdo(*args):
        subprocess.run(['xdotool', *args], check=True, timeout=60, stdout=subprocess.DEVNULL)

    out = Path(tempfile.mkdtemp(prefix='cm-shots-'))
    print('Private preview at', out / 'preview.png', flush=True)
    count = 0

    def capture():
        nonlocal count
        time.sleep(0.8)
        frame = ImageGrab.grab(xdisplay=os.environ['DISPLAY']).convert('RGB')
        count += 1
        path = out / f'{count:03}.png'
        frame.save(path)
        # Editors watching the preview should only see complete PNGs.
        os.link(path, out / 'next.png')
        os.replace(out / 'next.png', out / 'preview.png')
        print(path, flush=True)
        return frame

    with tempfile.TemporaryDirectory(prefix='cm-wine-') as tmp:
        work = Path(tmp)
        # Keep repository credentials and invite values out of Wine's environment.
        env = {k: os.environ[k] for k in ('PATH', 'DISPLAY', 'XAUTHORITY', 'HOME', 'LANG') if k in os.environ}
        env.update(WINEPREFIX=str(work / 'prefix'), WINEARCH='win32',
                   WINEDEBUG='-all', WINEDLLOVERRIDES='mscoree,mshtml=')
        cmd = ['wine', 'notepad.exe']
        if folder:
            shutil.copytree(folder, work / 'game')
            # CM needs a DirectDraw desktop and an audio device, even in a headless VM.
            audio = work / 'audio.conf'
            audio.write_text('</usr/share/alsa/alsa.conf>\npcm.!default { type null }\n')
            env['ALSA_CONFIG_PATH'] = str(audio)
            cmd = ['wine', 'explorer', '/desktop=CM,800x600', 'cm0102.exe']
        proc = subprocess.Popen(cmd, cwd=work / 'game' if folder else work, env=env,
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
            time.sleep(12)
            capture()
            while proc.poll() is None:
                try:
                    command = input('shot | restore | click X Y | key NAME | text NAME | address IPv4 | quit > ').split()
                except EOFError:
                    return
                match command:
                    case ['quit']:
                        return
                    case ['shot']:
                        pass
                    case ['restore']:
                        # Use only when the preview shows Wine's minimized game title at the top left.
                        xdo('mousemove', '55', '6', 'click', '--repeat', '2', '--delay', '110', '1')
                    case ['click', x, y] if x.isdecimal() and y.isdecimal() and int(x) < 800 and int(y) < 600:
                        # The original client can miss a single instantaneous X11 click.
                        xdo('mousemove', x, y, 'sleep', '0.3', 'mousedown', '1', 'sleep', '0.15', 'mouseup', '1')
                    case ['key', key] if key in ('Return', 'Escape', 'Tab', 'BackSpace', 'space', 'Down', 'Up'):
                        xdo('keydown', key, 'sleep', '0.14', 'keyup', key)
                    case ['text', *words] if re.fullmatch(r"[A-Za-z][A-Za-z .'-]{0,39}", ' '.join(words)):
                        xdo('type', '--delay', '75', ' '.join(words))
                    case ['address', ip]:
                        try:
                            address = IPv4Address(ip)
                        except ValueError:
                            print('Enter the relay IPv4 address without a port.')
                            continue
                        xdo('type', '--delay', '130', str(address))
                    case _:
                        print('Invalid command. Use 800 x 600 game coordinates and plain test names.')
                        continue
                capture()
            raise SystemExit(f'Game closed with status {proc.returncode}. Review the captures.')
        finally:
            # Kill only this run's private Wine server before removing its prefix.
            try:
                subprocess.run(['wineserver', '-k'], env=env, timeout=10)
                proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
                raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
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
