#!/usr/bin/env python3
"""The native tests (ctest) that build and run on Linux without the game files: .github/workflows/native.yml.

    python3 tools/ci/native_tests.py <build folder> [--keep-going]

Configures CMake (no CM0102_EXE, no Emscripten) in <build folder>, builds each test's own program (the whole native
build needs macOS: src/si/exe_image.c includes CommonCrypto), then runs every test but those in SKIP. A test whose
program does not build on Linux fails the run, so a new test is either Linux-clean or added to SKIP with its reason.
"""
import json, os, re, subprocess, sys

# Tests that cannot run here, and why. Keep this list short: each one is a test CI does not watch.
SKIP = {
    'season_load_check': "needs cm0102.exe and the game's Data folder",
    'future_run_set': "needs Max's database fixtures (test-fixtures/databases)",
    'dmg_background': 'the macOS disk image background (needs the Mac fonts and logo)',
}

def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)

def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    build = os.path.abspath(sys.argv[1])
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    r = run(['cmake', '-S', root, '-B', build, '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release'])
    if r.returncode:
        sys.exit(r.stdout + r.stderr)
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
    exclude = '^(' + '|'.join(sorted(SKIP)) + ')$'
    r = subprocess.run(['ctest', '--test-dir', build, '-E', exclude, '--output-on-failure', '--timeout', '300',
                        '-j', str(os.cpu_count() or 2)])
    print(f'{len(names)} tests run, {len(SKIP)} skipped: ' + '; '.join(f'{k} ({v})' for k, v in sorted(SKIP.items())))
    sys.exit(1 if (r.returncode or unbuilt) else 0)

if __name__ == '__main__':
    main()
