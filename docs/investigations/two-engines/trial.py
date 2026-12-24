"""trial.py <chain>: a game made and played on by the engines of a chain, main and live in turn. One line a leg."""
import os, subprocess, sys, shutil
S = os.environ['TRIAL_WORK']        # the folder with trial/pmain, trial/plive (a program each), dl (the game's files), db (the data of 2024)
T = S + '/trial'                    # the games go here, a folder each: an older one of the same name is deleted
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools', 'research', 'merge_leagues')
NEW = ['european_squad_30=on', 'bigger_national_squads=on', 'loans_end_any_time=on', 'substitutes=9_5',
       'no_foreign_limits_in=eu', 'basque_clubs_any_player=on', 'manager_potential_200=on', 'marking_limit=100',
       'restricted_tactics=on']
D24 = ['--data', S + '/db/2024/October 2024 Data Update', '2024']
FDE = ['--click', '390 364', '--click', '390 385']
ALL = ['--click', '592 155']
ON, OFF = ['changing_rules=on'], ['changing_rules=off']
C = {  # name: (make arguments, settings, team or None, start or None, legs (engine, days), jump)
 'A': (FDE + D24, ON + NEW, '155 212', None, [('main', 230), ('live', 200), ('main', 200)], 1),
 'A2': (FDE + D24, ON + NEW, '155 212', None, [('main', 380), ('live', 200), ('main', 200)], 1),
 'Aref': (FDE + D24, ON + NEW, '155 212', None, [('main', 230), ('main', 200), ('main', 200)], 1),
 'B': (FDE, ON + NEW, None, None, [('main', 230), ('live', 200), ('main', 200)], 1),
 'C': (FDE, OFF, None, None, [('main', 230), ('live', 200), ('main', 200)], 1),
 'C2': (FDE, OFF + NEW, None, None, [('main', 230), ('live', 200), ('main', 200)], 1),
 'D': (FDE, OFF, None, None, [('live', 230), ('main', 200), ('live', 200)], 1),
 'D2': (FDE + D24, ON, '155 212', None, [('live', 230), ('main', 200), ('live', 200)], 1),
 'A2ref': (FDE + D24, ON + NEW, '155 212', None, [('main', 380), ('main', 200), ('main', 200)], 1),
 'Clive': (FDE, OFF, None, None, [('live', 230), ('live', 200), ('live', 200)], 1),
 'F': (FDE + D24, ON + NEW, '155 212', None, [('main', 60), ('live', 30), ('main', 30)], 0),
 'H': (FDE + D24, ON + NEW, '155 212', None, [('main', 95), ('live', 190), ('main', 150)], 1),
 'H1': (FDE, ON + NEW, None, None, [('main', 95), ('live', 190), ('main', 150)], 1),
 'G': (ALL, ON + NEW, None, '217 285', [('main', 230), ('live', 200), ('main', 200)], 1),
}
def go(name):
    make, sets, team, start, legs, jump = C[name]
    d = f'{T}/{name}'; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    env = dict(os.environ, RECOMP_RULE_LOG='1', RECOMP_SQUAD_RULES_LOG='1')
    if team: env['TEAM'] = team
    if start: env['START'] = start
    s = [x for k in sets for x in ('--set', k)]
    out = open(f'{d}/result.txt', 'w')
    def say(*a): print(name, *a, flush=True); print(name, *a, file=out, flush=True)
    r = subprocess.run([sys.executable, M + '/make_game.py', f'{T}/p{legs[0][0]}/cm0102_recomp', S + '/dl', d + '/g.sav'] + make + s,
                       env=env, capture_output=True, text=True, cwd=d)
    say('made by', legs[0][0], (r.stdout + r.stderr).strip().splitlines()[-1:])
    save = d + '/g.sav'
    for i, (v, days) in enumerate(legs):
        a = [sys.executable, M + '/run.py', f'{T}/p{v}/cm0102_recomp', S + '/dl', save, f'{d}/{i+1}{v}', str(days)]
        if jump: a += ['--jump', '2040']
        r = subprocess.run(a + s + ['--stall', '15'], env=env, capture_output=True, text=True, cwd=d)
        say(f'leg {i+1} {v} {days} days:', (r.stdout + r.stderr).strip().splitlines()[-1:])
        new = f'{d}/{i+1}{v}/samesave.sav'
        if not os.path.exists(new): return
        save = f'{d}/HOLIDAY{i+1}.sav'; shutil.copyfile(new, save)
        if os.path.exists(new + '.map'): shutil.copyfile(new + '.map', save + '.map')
    say('done')
for n in sys.argv[1:]: go(n)
