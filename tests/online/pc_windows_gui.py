"""Exercise the 3.9.68 Windows menu offline on a disposable interactive desktop.

With Pillow installed, run python -I tests/online/pc_windows_gui.py PATH_TO_GAME.
The source stays untouched. Only files matching the clean manifest are copied.
Captures stay in memory. This checks the English 800x600 UI, not network play.
"""
import argparse
import ctypes
from ctypes import wintypes as win
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

from PIL import ImageGrab

MANIFEST = Path(__file__).resolve().parents[2] / 'tools/clean_files/manifest.tsv'


def copy_game(source, destination):
    for line in MANIFEST.read_text(encoding='utf-8').splitlines():
        if not line or line.startswith('#'):
            continue
        digest, size, name = line.split('\t')
        file = source / name
        if not file.is_file() or file.stat().st_size != int(size):
            raise SystemExit(f'Missing or wrong size for clean file {name}')
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(file, target)
        if hashlib.sha256(target.read_bytes()).hexdigest() != digest:
            raise SystemExit(f'Unexpected digest for clean file {name}')


def screen(image):
    """Recognize the layout by color regions, tolerant of 16-bit color rounding."""
    if image.size != (800, 600):
        return None

    def fraction(box, match):
        tile = image.crop(box)
        pixels = tile.load()
        count = sum(match(*pixels[x, y]) for y in range(tile.height) for x in range(tile.width))
        return count / (tile.width * tile.height)

    # Shared red title strip and navy sidebar exclude blank, splash and dialog screens.
    if fraction((110, 12, 778, 60), lambda r, g, b: r > 140 and g < 80 and b < 80) < 0.35:
        return None
    if fraction((8, 15, 78, 280), lambda r, g, b: b > 45 and r < 55 and g < 60) < 0.5:
        return None
    # A green panel and grey OK button precede the menu with the yellow Setup Game title.
    if (fraction((165, 140, 718, 470), lambda r, g, b: g > 30 and g > r + 18 and g > b + 10) > 0.5
            and fraction((602, 515, 726, 534),
                         lambda r, g, b: 70 < g < 205 and max(r, g, b) - min(r, g, b) < 22) > 0.6):
        return 'settings'
    if fraction((350, 86, 542, 122), lambda r, g, b: min(r, g) > 185 and b < 100) > 0.035:
        return 'menu'
    return None


def game_origin(api, pid):
    hwnd = api.GetForegroundWindow()
    owner = win.DWORD()
    api.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
    if owner.value != pid:
        return None
    bounds = win.RECT()
    point = win.POINT()
    if not api.GetClientRect(hwnd, ctypes.byref(bounds)) or (bounds.right, bounds.bottom) != (800, 600):
        return None
    if not api.ClientToScreen(hwnd, ctypes.byref(point)):
        return None
    return point.x, point.y


def exercise(api, game):
    deadline = time.monotonic() + 90
    previous = None
    clicked = False
    seen = False
    while time.monotonic() < deadline:
        time.sleep(0.4)
        if game.poll() is not None:
            raise SystemExit('Windows client closed during startup')
        origin = game_origin(api, game.pid)
        if origin is None:
            previous = None
            continue
        seen = True
        x, y = origin
        frame = ImageGrab.grab(bbox=(x, y, x + 800, y + 600))
        kind = screen(frame)
        if not kind or kind != previous:
            previous = kind
            continue
        if kind == 'settings' and not clicked:
            if not api.SetCursorPos(x + 663, y + 524):
                raise SystemExit('Could not position pointer')
            time.sleep(0.3)
            if game_origin(api, game.pid) != origin:
                raise SystemExit('Lost the game window before clicking')
            api.mouse_event(2, 0, 0, 0, 0)  # left down
            try:
                time.sleep(0.15)
            finally:
                api.mouse_event(4, 0, 0, 0, 0)  # left up
            clicked = True
            print('Recognized settings and pressed OK', flush=True)
        elif kind == 'menu' and clicked:
            print('PASS - original Windows settings and Setup Game rendered')
            return
    if not seen:
        raise SystemExit('No foreground 800x600 game window. Check desktop, DirectDraw and audio support.')
    raise SystemExit('Did not see Setup Game after OK' if clicked else 'Did not recognize initial settings')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game', type=Path)
    args = parser.parse_args()
    if sys.platform != 'win32':
        raise SystemExit('This test requires Windows')
    api = ctypes.WinDLL('user32', use_last_error=True)
    api.GetForegroundWindow.restype = win.HWND
    api.GetWindowThreadProcessId.argtypes = [win.HWND, ctypes.POINTER(win.DWORD)]
    api.GetClientRect.argtypes = [win.HWND, ctypes.POINTER(win.RECT)]
    api.ClientToScreen.argtypes = [win.HWND, ctypes.POINTER(win.POINT)]
    api.SetProcessDPIAware()
    with tempfile.TemporaryDirectory(prefix='pc-menu-') as folder:
        work = Path(folder)
        copy_game(args.game, work)
        game = subprocess.Popen([str(work / 'cm0102.exe')], cwd=work,
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            exercise(api, game)
        finally:
            if game.poll() is None:
                game.terminate()
            game.wait(timeout=10)


if __name__ == '__main__':
    main()
