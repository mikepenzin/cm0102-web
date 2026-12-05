#!/usr/bin/env python3
"""Writes docs/features/patcher/: one folder per patch (or group of patches) of Nick's CM0102Patcher, with what it
does, how it would come into the Bosman Edition, and where it touches the game (the patched addresses and the
functions of the function map that hold them).

Nothing of the patcher is copied: the patcher has no licence. This script reads only the offsets and the number of
changed bytes of each patch, never the bytes, and the descriptions in docs/features/patcher are our own words.

Usage: python3 -I tools/research/patcher_features.py <unzipped MiscPatches.zip folder> <CM0102Patcher/Patcher.cs>
(the clone: git clone https://github.com/nckstwrt/CM0102Patcher; unzip MiscPatches.zip into an empty folder).
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MAP_DIR = os.path.join(ROOT, 'docs', 'research', 'function-map')
OUT = os.path.join(ROOT, 'docs', 'features', 'patcher')
TEXT_BASE = 0x400000  # a file offset of .text + 0x400000 is the address (.text at 0x401000, raw 0x1000)

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from patcher_features_data import FEATURES, ALREADY_IN, ASKED, CATEGORIES  # noqa: E402


def load_map():
    rows = []
    for name in sorted(os.listdir(MAP_DIR)):
        if not name.endswith('.md'):
            continue
        with open(os.path.join(MAP_DIR, name), encoding='utf-8') as f:
            for line in f:
                m = re.match(r'\| (0x[0-9a-f]+) \| (\d+)[^|]*\| `([^`]*)` \|', line)
                if m:
                    rows.append((int(m.group(1), 16), int(m.group(2)), m.group(3), name[:-3]))
    rows.sort()
    return rows


def find_function(rows, addr):
    lo, hi = 0, len(rows)
    while lo < hi:
        mid = (lo + hi) // 2
        if rows[mid][0] <= addr:
            lo = mid + 1
        else:
            hi = mid
    if lo and rows[lo - 1][0] <= addr < rows[lo - 1][0] + max(rows[lo - 1][1], 1):
        return rows[lo - 1]
    return None


def find_before(rows, addr):
    before = [r for r in rows if r[0] <= addr]
    return before[-1] if before else None


def patch_file_changes(path):
    """[(offset, length)] of a .patch file: lines 'OFFSET: OLD NEW' or '0xOFFSET 0xOLD 0xNEW', one byte each; lines
    starting with # or // are comments."""
    out = []
    with open(path, encoding='latin-1') as f:
        for line in f:
            m = re.match(r'\s*(?:0x)?([0-9A-Fa-f]+):?\s+(?:0x)?[0-9A-Fa-f]{1,2}\s+(?:0x)?[0-9A-Fa-f]{1,2}\b', line)
            if m:
                out.append((int(m.group(1), 16), 1))
    return out


def main_window_changes(patcher_cs):
    """{name: [(offset, length)]} of the patcher's main window patches (the first table of Patcher.cs)."""
    with open(patcher_cs, encoding='utf-8-sig') as f:
        text = f.read()
    start = text.index('public Dictionary<string, List<HexPatch>> patches')
    end = text.index('public Dictionary<string, List<HexPatch>> ReversePatches')
    out = {}
    for line in text[start:end].splitlines():
        m = re.match(r'\s*\{ "([a-z0-9_]+)", new List<HexPatch>', line)
        if not m:
            continue
        out[m.group(1)] = [(int(o, 0), len(h) // 2) for o, h in
                           re.findall(r'HexPatch\((0x[0-9A-Fa-f]+|\d+),\s*"([0-9A-Fa-f]+)"', line)]
    return out


def ranges(changes):
    """Merge (offset, length) into contiguous address ranges."""
    spans = sorted((o + TEXT_BASE, o + TEXT_BASE + n) for o, n in changes)
    merged = []
    for a, b in spans:
        if merged and a <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    return merged


def where_table(rows, label, changes, text_end):
    if not changes:
        return f'- {label}: no byte changes found in the file.\n'
    total = sum(n for _, n in changes)
    groups = {}
    for a, b in ranges(changes):
        fn = find_function(rows, a)
        if fn:
            key = f'`{fn[2]}` 0x{fn[0]:x} ({fn[3]})'
        elif a >= text_end:
            key = 'past the last mapped function: data, or code the patcher adds in free space'
        else:
            near = find_before(rows, a)
            key = (f'not in a mapped function; the nearest mapped one before it is `{near[2]}` 0x{near[0]:x} '
                   f'({near[3]})' if near else 'not in a mapped function')
        groups.setdefault(key, []).append(f'0x{a:x}' + (f'..0x{b - 1:x}' if b - a > 1 else ''))
    lines = [f'- {label}: {total} byte{"s" if total != 1 else ""} changed, in {len(ranges(changes))} '
             f'place{"s" if len(ranges(changes)) != 1 else ""}.']
    for key, rs in groups.items():
        shown = ', '.join(rs[:8]) + (f' and {len(rs) - 8} more' if len(rs) > 8 else '')
        lines.append(f'  - {key}: {shown}')
    return '\n'.join(lines) + '\n'


def resolve(src, misc_root, main):
    kind, ref = src
    if kind == 'main':
        return f'main window patch `{ref}` (Patcher.cs)', main.get(ref)
    path = os.path.join(misc_root, kind, ref + '.patch')
    if not os.path.exists(path):
        return f'{kind}/{ref}.patch', None
    return f'`{kind}/{ref}.patch`', patch_file_changes(path)


COMMON_OPTION = """\
How a screen option comes in (the way of `any_club_finances` and `manager_attributes`, docs/research/2026-12-03-patch-options.md):

1. Research note `docs/research/<date>-<slug>.md`: read the game's code at each address below (the function map's
   names are hints), say what the original does there and what changes, and cite every address you rely on.
2. The option: skill `add-option`. A line in `settings.txt` (`src/recomp_rt/win/options.c`, KIND_SWITCH, off by
   default), its row in the game's Options box, `tests/options`.
3. The change in our own code, not the patch's bytes: a runtime wrap in `src/recomp_rt/win/<name>.c` and its call
   sites in `tools/recomp/callsites.py` (only the call sites of this screen; every other caller unchanged).
4. Early access (skill `early-access`): its key in `web/features.js` (`{ key: '<key>', name: 'Option: ...' }`) and its
   row in `web/settings.js` GROUPS with the key as the fifth field; the row's texts in ten languages (skill
   `web-languages`).
5. Checks (skill `same-save-check`): `tests/smoke/patch_options_run.py` shows the screen off and on; the same screens
   on and off give the same save after two game days; `smoke_run.py` SAME_SAVE_RUNS and MATCH_RUNS get an on/off pair.
   A screen opened in one run and not in the other is not compared (opening a screen can change the original's game).
6. `GLOSSARY.md` gets the option's name; `CHANGELOG.md` its line in the next release.
"""

COMMON_RULES = """\
How a rules change would come in (not as a screen option; the Bosman Edition's own rules work):

- A rule of a league or cup (bench, substitutes used, foreign players, promotion and relegation) belongs in the
  rules table (GLOSSARY: rules table, bench, subs used), season by season (`changing_rules`); research it with the
  skill `league-research`.
- A rule of the whole game (loans, retirements, regens, fitness, money) would be a game setting chosen at Start new
  game and kept by that game, as `changing_rules` is ("each game keeps the value it started with"), never switched in
  the middle of a career: it changes the game's decisions, so a save played with it is a different game.
- Every one changes the game: the same-save runs (skill `same-save-check`) prove only that the setting off changes
  nothing; with it on, the saves differ by design. Max decides each rule for the Bosman Edition (its spec, its
  release); Club Legends get it first as any feature (skill `early-access`).
- Read the code at each address below first: several of these patches were written for patched exes (Tapani, Saturn)
  and may not match the clean 3.9.68 the Bosman Edition is built from.
"""

COMMON_TECH = """\
How it would come in: mostly it would not. These patches fix or change the Windows exe (admin rights, window
closing, CD checks, stack size, crashes of patched exes, other resolutions). The Bosman Edition is rebuilt from the
clean 3.9.68 and runs in its own runtime (and in the browser), so each one is either not needed or done another way
already. A crash fix that applies to the clean 3.9.68 is the exception: check whether the crash happens in the
Bosman Edition (a save that shows it), and fix it in the runtime with a test, as any bug.
"""


def readme(f, rows, misc_root, main, text_end):
    out = [f"# {f['title']}\n",
           f"Category: **{CATEGORIES[f['category']]}**. Folder `{f['slug']}`.\n",
           '## Source\n',
           "Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is "
           'copied; the Bosman Edition makes the same change in its own code. ' + f.get('source', '') + '\n',
           '## What it does\n', f['what'].strip() + '\n',
           '## How it would work in the Bosman Edition\n', f['how'].strip() + '\n']
    if f['category'] == 'done':
        pass
    elif f['category'] in ('progress', 'screen', 'borderline'):
        out.append(COMMON_OPTION)
    elif f['category'] == 'tech':
        out.append(COMMON_TECH)
    else:
        out.append(COMMON_RULES)
    out.append('## Where it touches the game\n')
    out.append('Addresses of the clean 3.9.68 (patch file offset + 0x400000, the same for .text, .rdata and .data: '
               'docs/research/2026-10-16-foreign-and-tactics-positions.md) and the function of the function map '
               '(`docs/research/function-map/`) that holds each. The names are hints: read the code before you rely '
               'on one, and cite the address in the research note. The map names about 5,300 functions: an address '
               'in an unnamed one shows the nearest named function before it, a starting point only. Addresses past '
               'the last mapped function are data, or code the patcher writes into free space of its own.\n')
    where = []
    for src in f.get('patches', []):
        label, changes = resolve(src, misc_root, main)
        where.append(where_table(rows, label, changes, text_end) if changes is not None
                     else f'- {label}: no patch file in the zip (read the forum post).\n')
    for folder in f.get('folders', []):
        p = os.path.join(misc_root, folder)
        names = sorted(n[:-6].encode('utf-8', 'surrogateescape').decode('cp1252', 'replace') for n in os.listdir(p) if n.endswith('.patch')) if os.path.isdir(p) else []
        where.append(f'- folder `{folder}`: {len(names)} patches ({", ".join(names[:12])}'
                     f'{" ..." if len(names) > 12 else ""}). Each restructures competitions for a patched exe.\n')
    out.append(''.join(where) if where else '- No patch in the patcher: start from the game code (see above).\n')
    if f.get('start'):
        out.append('\n## Where to start\n')
        out.append(f['start'].strip() + '\n')
    out.append('\n## Open questions\n')
    out.append(f['questions'].strip() + '\n')
    return '\n'.join(out)


def index(features):
    out = ['# Features from the CM0102Patcher community\n',
           'One folder per patch of Nick\'s CM0102Patcher (or per group of patches that change the same rules), with '
           'what it does, how it would come into the Bosman Edition and where it touches the game. Research list: '
           '`docs/research/2026-12-05-more-patch-candidates.md`. Generated by `tools/research/patcher_features.py` '
           '(texts in `tools/research/patcher_features_data.py`); edit the data and run it again, or edit a README '
           'by hand once work on it starts.\n',
           'Nothing of the patcher is copied (no licence). Every function name here is a hint of the function map: '
           'read the code and cite the address before a spec or a change relies on it.\n',
           '## Already in the Bosman Edition\n']
    for name, option in ALREADY_IN:
        out.append(f'- {name}: {option}')
    out.append('')
    out.append('## Asked for by a player, to build (inside a group\'s folder)\n')
    out.append('| Patch | Folder | What it does |')
    out.append('|---|---|---|')
    for name, slug, what in ASKED:
        out.append(f'| {name} | [{slug}]({slug}/README.md) | {what} |')
    out.append('')
    for cat, label in CATEGORIES.items():
        items = [f for f in features if f['category'] == cat]
        if not items:
            continue
        out.append(f'## {label}\n')
        out.append('| Folder | What it does |')
        out.append('|---|---|')
        for f in items:
            out.append(f"| [{f['slug']}]({f['slug']}/README.md) | {f['short']} |")
        out.append('')
    return '\n'.join(out)


def main():
    misc_root, patcher_cs = sys.argv[1], sys.argv[2]
    rows = load_map()
    text_end = rows[-1][0] + rows[-1][1]
    main_patches = main_window_changes(patcher_cs)
    # Every patch file of the zip is in a folder or in the already-in list.
    used = {src for f in FEATURES for src in f.get('patches', [])}
    used |= {('Misc Patches', n) for n in ('SeeAnyTeamsFinancesV2', 'Human Manager Attributes', 'Uncap20s',
                                            'FindAllPlayers')}
    folders = {d for f in FEATURES for d in f.get('folders', [])}
    missing = []
    for d in sorted(os.listdir(misc_root)):
        if d in folders or not os.path.isdir(os.path.join(misc_root, d)):
            continue
        for n in sorted(os.listdir(os.path.join(misc_root, d))):
            if n.endswith('.patch') and (d, n[:-6]) not in used:
                missing.append(f'{d}/{n}')
    if missing:
        sys.exit('patch files in no folder: ' + ', '.join(missing))
    os.makedirs(OUT, exist_ok=True)
    for f in FEATURES:
        os.makedirs(os.path.join(OUT, f['slug']), exist_ok=True)
        with open(os.path.join(OUT, f['slug'], 'README.md'), 'w', encoding='utf-8') as fh:
            fh.write(readme(f, rows, misc_root, main_patches, text_end))
    with open(os.path.join(OUT, 'README.md'), 'w', encoding='utf-8') as fh:
        fh.write(index(FEATURES))
    print(f'{len(FEATURES)} folders written to {os.path.relpath(OUT, ROOT)}')


if __name__ == '__main__':
    main()
