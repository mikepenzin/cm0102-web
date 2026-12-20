"""Exercise the 3.9.68 Windows menu offline on a disposable interactive desktop.

With Pillow installed, run python -I tests/online/pc_windows_gui.py PATH_TO_GAME.
The source stays untouched. Only files matching the clean manifest are copied.
For a separate diagnostic with the official GDI executable, add --gdi.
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


def measurements(image):
    if image.size != (800, 600):
        return None

    def fraction(box, match):
        tile = image.crop(box)
        pixels = tile.load()
        count = sum(match(*pixels[x, y]) for y in range(tile.height) for x in range(tile.width))
        return count / (tile.width * tile.height)

    return {
        'red': fraction((110, 12, 778, 60), lambda r, g, b: r > 140 and g < 80 and b < 80),
        'navy': fraction((8, 15, 78, 280), lambda r, g, b: b > 45 and r < 55 and g < 60),
        'green': fraction((165, 140, 718, 470), lambda r, g, b: g > 30 and g > r + 18 and g > b + 10),
        'grey': fraction((602, 515, 726, 534),
                         lambda r, g, b: 70 < g < 205 and max(r, g, b) - min(r, g, b) < 22),
        'yellow': fraction((350, 86, 542, 122), lambda r, g, b: min(r, g) > 185 and b < 100),
    }


def screen(values):
    if not values or values['red'] < 0.35 or values['navy'] < 0.5:
        return None
    if values['green'] > 0.5 and values['grey'] > 0.6:
        return 'settings'
    if values['yellow'] > 0.035:
        return 'menu'
    return None


def own_window(api, hwnd, pid):
    owner = win.DWORD()
    api.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
    return owner.value == pid


def window_class(api, hwnd):
    buf = ctypes.create_unicode_buffer(128)
    api.GetClassNameW(hwnd, buf, len(buf))
    return buf.value


def dialog_reason(api, hwnd, pid):
    # Read only this game's standard static dialog controls. Never print dialog text.
    labels = []
    child = None
    for _ in range(16):
        child = api.FindWindowExW(hwnd, child, 'Static', None)
        if not child or not own_window(api, child, pid):
            break
        buf = ctypes.create_unicode_buffer(512)
        # WM_GETTEXT with SMTO_ABORTIFHUNG prevents a hung game from hanging the test.
        if api.SendMessageTimeoutW(child, 0x000D, len(buf), buf, 2, 250, None):
            labels.append(' '.join(buf.value.lower().split()))
    if 'unable to initialise the sound - please ensure that directx has been installed correctly' in labels:
        return 'sound initialization'
    if any('initialise the graphics' in t or 'directdraw' in t for t in labels):
        return 'graphics initialization'
    if any('cd-rom' in t or 'insert the cd' in t for t in labels):
        return 'media required'
    return 'unrecognized dialog'


def describe(api, hwnd):
    title = ctypes.create_unicode_buffer(128)
    api.GetWindowTextW(hwnd, title, len(title))
    # Only known, non-personal captions and simple window class names are logged.
    safe_title = title.value if title.value.lower() in {
        'championship manager 01/02', 'championship manager 2001/02', 'error', 'warning'
    } else 'other'
    cls = window_class(api, hwnd)
    safe_class = cls if all(c.isascii() and (c.isalnum() or c in ' #_-') for c in cls) else 'other'
    bounds = win.RECT()
    api.GetClientRect(hwnd, ctypes.byref(bounds))
    return (f'game title={safe_title!r} class={safe_class!r} client={bounds.right}x{bounds.bottom} '
            f'minimized={bool(api.IsIconic(hwnd))}')


def acknowledge_sound(api, hwnd, pid):
    # Windows may retain hidden controls on a message box. Act only when the
    # previously identified game sound warning has one visible, enabled OK.
    if api.GetForegroundWindow() != hwnd or not own_window(api, hwnd, pid):
        return False
    buttons = []
    child = None
    for _ in range(16):
        child = api.FindWindowExW(hwnd, child, 'Button', None)
        if not child:
            break
        if not own_window(api, child, pid):
            return False
        if api.IsWindowVisible(child):
            buttons.append(child)
    else:
        return False
    ids = [api.GetDlgCtrlID(b) for b in buttons]
    print(f'Game sound warning: visible button IDs={ids}', flush=True)
    if len(buttons) != 1:
        return False
    button = buttons[0]
    buf = ctypes.create_unicode_buffer(32)
    if not api.SendMessageTimeoutW(button, 0x000D, len(buf), buf, 2, 250, None):
        return False
    if (buf.value.replace('&', '').strip().lower() != 'ok'
            or not api.IsWindowEnabled(button) or api.GetForegroundWindow() != hwnd):
        return False
    return api.PostMessageW(button, 0x00F5, 0, 0)  # BM_CLICK


def game_origin(api, pid):
    hwnd = api.GetForegroundWindow()
    if not own_window(api, hwnd, pid):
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
    previous_window = None
    sound_acknowledged = None
    main_window = None
    restore_requested = False
    last_frame = None
    count = changes = 0
    next_report = 0
    while time.monotonic() < deadline:
        time.sleep(0.4)
        if game.poll() is not None:
            if sound_acknowledged is not None:
                raise SystemExit('Windows client closed after its sound warning. Use a runner with audio output.')
            raise SystemExit('Windows client closed during startup')
        hwnd = api.GetForegroundWindow()
        if hwnd and own_window(api, hwnd, game.pid) and window_class(api, hwnd) == 'main':
            main_window = hwnd
        # The sound warning can leave the game minimized and no longer foreground.
        # Give the dialog time to close, then restore only the original process's main window.
        if (sound_acknowledged is not None and not restore_requested and not clicked
                and time.monotonic() - sound_acknowledged >= 1 and main_window
                and own_window(api, main_window, game.pid) and window_class(api, main_window) == 'main'
                and api.IsWindowEnabled(main_window) and api.IsIconic(main_window)):
            restore_requested = True
            if not api.ShowWindowAsync(main_window, 9):  # SW_RESTORE
                raise SystemExit('Could not queue restoration of the minimized game')
            print('Requested one restore of the minimized game after the sound warning', flush=True)
            previous = None
            next_report = 0
            continue  # Resume normal checks only when the foreground window renders again.
        if not hwnd or not own_window(api, hwnd, game.pid):
            previous = None
            continue
        info = describe(api, hwnd)
        if info != previous_window:
            print(info, flush=True)
            previous_window = info
        if window_class(api, hwnd) == '#32770':
            previous = None
            reason = dialog_reason(api, hwnd, game.pid)
            if reason == 'sound initialization' and not clicked:
                if sound_acknowledged is None and acknowledge_sound(api, hwnd, game.pid):
                    print('Acknowledged the game sound warning once', flush=True)
                    sound_acknowledged = time.monotonic()
                if sound_acknowledged is not None and time.monotonic() - sound_acknowledged < 3:
                    continue
            raise SystemExit(f'Windows client blocked by {reason}')
        origin = game_origin(api, game.pid)
        if origin is None:
            previous = None
            continue
        seen = True
        x, y = origin
        frame = ImageGrab.grab(bbox=(x, y, x + 800, y + 600))
        if game_origin(api, game.pid) != origin:
            previous = None
            continue
        values = measurements(frame)
        kind = screen(values)
        sample = frame.resize((40, 30)).convert('L')
        pixels = sample.tobytes()
        count += 1
        changes += int(last_frame is not None and pixels != last_frame)
        last_frame = pixels
        if time.monotonic() >= next_report:
            stats = ' '.join(f'{k}={v:.3f}' for k, v in (values or {}).items())
            print(f'frame={count} changes={changes} brightness={sample.getextrema()} '
                  f'{stats} recognized={kind}', flush=True)
            next_report = time.monotonic() + 10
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
    if sound_acknowledged is not None and not clicked:
        raise SystemExit('Settings never appeared after the sound warning. Test on a runner with audio output.')
    if not seen:
        raise SystemExit('No foreground 800x600 game window. Check desktop, DirectDraw and audio support.')
    raise SystemExit('Did not see Setup Game after OK' if clicked else 'Did not recognize initial settings')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game', type=Path)
    parser.add_argument('--gdi', action='store_true', help='Diagnose the official GDI client separately')
    args = parser.parse_args()
    if sys.platform != 'win32':
        raise SystemExit('This test requires Windows')
    api = ctypes.WinDLL('user32', use_last_error=True)
    api.GetForegroundWindow.restype = win.HWND
    api.IsIconic.argtypes = [win.HWND]
    api.ShowWindowAsync.argtypes = [win.HWND, ctypes.c_int]
    api.GetWindowThreadProcessId.argtypes = [win.HWND, ctypes.POINTER(win.DWORD)]
    api.GetClientRect.argtypes = [win.HWND, ctypes.POINTER(win.RECT)]
    api.ClientToScreen.argtypes = [win.HWND, ctypes.POINTER(win.POINT)]
    api.GetClassNameW.argtypes = api.GetWindowTextW.argtypes = [win.HWND, win.LPWSTR, ctypes.c_int]
    api.FindWindowExW.restype = win.HWND
    api.FindWindowExW.argtypes = [win.HWND, win.HWND, win.LPCWSTR, win.LPCWSTR]
    api.GetDlgCtrlID.argtypes = api.IsWindowVisible.argtypes = api.IsWindowEnabled.argtypes = [win.HWND]
    api.SendMessageTimeoutW.argtypes = [win.HWND, win.UINT, win.WPARAM, win.LPWSTR,
                                       win.UINT, win.UINT, ctypes.c_void_p]
    api.PostMessageW.argtypes = [win.HWND, win.UINT, win.WPARAM, win.LPARAM]
    api.SetProcessDPIAware()
    exe = 'cm0102_GDI.exe' if args.gdi else 'cm0102.exe'
    audio = ctypes.WinDLL('winmm').waveOutGetNumDevs()
    print(f'client={exe} desktop={api.GetSystemMetrics(0)}x{api.GetSystemMetrics(1)} '
          f'waveOut devices={audio}', flush=True)
    with tempfile.TemporaryDirectory(prefix='pc-menu-') as folder:
        work = Path(folder)
        copy_game(args.game, work)
        game = subprocess.Popen([str(work / exe)], cwd=work,
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            exercise(api, game)
        finally:
            if game.poll() is None:
                game.terminate()
            game.wait(timeout=10)


if __name__ == '__main__':
    main()
