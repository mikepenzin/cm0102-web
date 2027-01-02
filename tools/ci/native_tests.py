#!/usr/bin/env python3
"""The native tests (ctest) that build and run on Linux without the game files: part of `node web/test/run-all.mjs`
(also .github/workflows/native.yml, by hand only).

    python3 tools/ci/native_tests.py <build folder> [--keep-going]

Configures CMake (no CM0102_EXE, no Emscripten) in <build folder>, builds each test's own program (the whole native
build needs macOS: src/si/exe_image.c includes CommonCrypto), then runs every test but those in SKIP. A test whose
program does not build on Linux fails the run, so a new test is either Linux-clean or added to SKIP with its reason.
First every source of the runtime (src/recomp_rt) is checked for calls that no header declares: most of them are in no
test's program, gcc only warns of such a call, and the browser build (emcc) refuses it.
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

# Tests that cannot run here, and why. Keep this list short: each one is a test the full run does not watch.
SKIP = {
    'season_load_check': "needs cm0102.exe and the game's Data folder",
    'future_run_set': "needs Max's database fixtures (test-fixtures/databases)",
    'dmg_background': 'the macOS disk image background (needs the Mac fonts and logo)',
}

# Tests of sockets that a cloud session's network fails: it refuses at once an address where nobody is, and it holds more
# on its way than a usual one. They run in a network of their own there: an address nobody answers, buffers of the usual size.
NET = ['net_core', 'net_errors']
OWN_NET = ['unshare', '-n', 'sh', '-ec', """ip link set lo up
ip addr add 198.51.100.2/32 dev lo
ip route add default dev lo src 198.51.100.2
sysctl -qw net.ipv4.tcp_wmem='4096 16384 262144' net.ipv4.tcp_rmem='4096 131072 262144'
exec "$@" """, 'sh']

# Sources with another system's headers.
OTHER_SYSTEM = {'host/win32.c', 'host/net_win32.c', 'host/net_web.c'}

def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)

def undeclared_calls(root, build):
    """The compiler's errors in the runtime's sources, checked without making code. Needs the configured build folder."""
    top = os.path.join(root, 'src', 'recomp_rt')
    files = sorted(os.path.join(d, f) for d, _, names in os.walk(top) for f in names if f.endswith('.c'))
    files = [f for f in files if os.path.relpath(f, top) not in OTHER_SYSTEM]
    cmd = ['cc', '-std=gnu11', '-fsyntax-only', '-Werror=implicit-function-declaration',
           *(f'-I{x}' for x in (os.path.join(top, 'win'), top, os.path.join(root, 'include'),
                                os.path.join(build, '_deps', 'mbedtls-src', 'include'))),
           '-DMBEDTLS_USER_CONFIG_FILE="tls_config.h"', *run(['sdl2-config', '--cflags']).stdout.split()]
    with ThreadPoolExecutor(os.cpu_count() or 2) as pool:
        found = [r.stderr for r in pool.map(lambda f: run(cmd + [f]), files) if r.returncode]
    print(f'{len(files)} sources of the runtime checked for undeclared calls: {len(found)} with errors')
    return found

def own_network():
    """Whether this machine lets us make one (root, with unshare and ip)."""
    try:
        return run(OWN_NET + ['true']).returncode == 0
    except OSError:
        return False

def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    build = os.path.abspath(sys.argv[1])
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    r = run(['cmake', '-S', root, '-B', build, '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release'])
    if r.returncode:
        sys.exit(r.stdout + r.stderr)
    undeclared = undeclared_calls(root, build)
    if undeclared:
        sys.exit(''.join(undeclared))
    # The names table the season build makes (CMakeLists.txt, inside the CM0102_EXE block) needs no game: make it
    # here, for season_names (review C11).
    os.makedirs(os.path.join(build, 'seasons'), exist_ok=True)
    r = run([sys.executable, '-I', os.path.join(root, 'tools/seasons/make_names.py'), '--out',
             os.path.join(build, 'seasons', 'names.tsv')])
    if r.returncode:
        sys.exit(r.stdout + r.stderr)
    tests = json.loads(run(['ctest', '--test-dir', build, '--show-only=json-v1']).stdout)['tests']
    names = [t['name'] for t in tests if t['name'] not in SKIP]
    stale = sorted(set(SKIP) - {t['name'] for t in tests})
    if stale:
        sys.exit(f'SKIP names tests that no longer exist: {", ".join(stale)}')
    # ctest names a test's program only once it is built, so before the build the program comes from CTestTestfile.cmake
    # (add_test lines: the test's name, then its program or script). A test whose name is not its program's
    # (real_players_entry runs real_players_test) used to look like a program that does not build on Linux.
    first = dict(re.findall(r'add_test\(\[=\[(.+?)\]=\] "([^"]+)"', open(os.path.join(build, 'CTestTestfile.cmake')).read()))
    # A test runs a program of the build (its target: that program, else <name>_test or <name>) or a script; build the programs.
    unbuilt = []
    for t in tests:
        if t['name'] in SKIP:
            continue
        cmd = t.get('command') or ([first[t['name']]] if t['name'] in first else [])
        if cmd and not cmd[0].startswith(build):
            continue                                   # python3, sh, node: nothing to build
        targets = [os.path.basename(cmd[0])] if cmd else [t['name'] + '_test', t['name']]
        if not any(run(['cmake', '--build', build, '--target', x]).returncode == 0 for x in targets):
            unbuilt.append(t['name'])
    if unbuilt:
        print(f'do not build on Linux: {", ".join(unbuilt)} (fix them, or add them to SKIP with the reason)')
    apart = NET if own_network() else []
    gone = sorted(set(NET) - set(names))
    if gone:
        sys.exit(f'NET names tests that no longer exist: {", ".join(gone)}')
    only = lambda these: '^(' + '|'.join(sorted(these)) + ')$'
    ctest = ['ctest', '--test-dir', build, '--output-on-failure', '--no-tests=error', '--timeout', '300', '-j', str(os.cpu_count() or 2)]
    failed = subprocess.run(ctest + ['-E', only([*SKIP, *apart])]).returncode
    if apart:
        print(f'In a network of their own: {", ".join(apart)}', flush=True)
        failed |= subprocess.run(OWN_NET + ctest + ['-R', only(apart)]).returncode
    print(f'{len(names)} tests run, {len(SKIP)} skipped: ' + '; '.join(f'{k} ({v})' for k, v in sorted(SKIP.items())))
    sys.exit(1 if (failed or unbuilt) else 0)

if __name__ == '__main__':
    main()
