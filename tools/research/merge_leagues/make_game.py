"""make_game.py <cm0102_recomp> <game folder> <out.sav> [--click "x y"]... [--set key=value]...

A new game as tests/fixtures/fixtures.py make (Test Smoke, Arsenal, -seed 1, the test clock, saved on its first
news screen), with extra clicks on Select League(s) (800x600: Holland SELECTED is "390 429", France "390 364",
Germany "390 385"). With a second nation the steps answer Select Start Season (England 01/02) and pick Arsenal as
fixtures.ALL_TEAM does. MKDUMP=1 keeps screen dumps in the work folder.
START="217 285" picks England on Select Start Season when every league is on (--click "592 155", Select All).
ONE=1: the clicks leave one nation (England off, another on), so the steps stay those of a one-nation game."""
# mk.py <prog> <game> <out.sav> [--click "x y"]... [--set k=v]...  : a new game as fixtures.make, with extra clicks on Select League(s)
import os, sys, shutil, tempfile
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")
sys.path.insert(0, os.path.join(R, "tests", "fixtures")); sys.path.insert(0, os.path.join(R, "tests", "smoke"))
import fixtures, smoke_run, engine_runs
DUMP=os.environ.get("MKDUMP")
prog, game, out = sys.argv[1:4]; clicks=[]; sets=[("changing_rules","off")]
a=sys.argv[4:]
while a:
    if a[0]=="--click": clicks.append(a[1])
    elif a[0]=="--set": k,v=a[1].split("=",1); sets=[s for s in sets if s[0]!=k]+[(k,v)]
    a=a[2:]
steps=[s for s in smoke_run.STEPS if "dump" not in s or DUMP]
steps=steps[:steps.index("wait first-news")+1]+["600000 quit"]
k=steps.index("2500 click 705 572")
steps[k:k]=[f"{1000 + 1200 * i // len(clicks)} click {c}" for i, c in enumerate(clicks)]+(["2000 dump {d}/a-leagues.bmp"] if DUMP else [])
k2=steps.index("2500 click 705 572")
if DUMP: steps.insert(k2+1,"6000 dump {d}/a2.bmp")
if DUMP:
    j=steps.index("wait screen:0x822260"); steps.insert(j+1,"1500 dump {d}/b-team.bmp")
    j=steps.index("wait typing"); steps.insert(j+1,"500 dump {d}/c-typing.bmp")
if clicks and not os.environ.get("ONE"):
    k3=steps.index("2500 click 705 572")
    steps[k3+1:k3+1]=["wait screen:0x81e8d0","3000 click "+os.environ.get("START","217 177"),"5000 click 705 572"]
    k4=steps.index("1000 click 155 163"); steps[k4:k4+3]=fixtures.ALL_TEAM
steps=[s+" 1500000" if s in ("wait typing","wait first-news") else s for s in steps]
work=tempfile.mkdtemp(prefix="mk-",dir=os.path.dirname(out)); user=os.path.join(work,"user"); os.makedirs(user)
fixtures.write_settings(user,"classic",sets)
r,took=fixtures.run(prog,game,"classic",user,smoke_run.scaled_steps("classic",work,steps),{"RECOMP_SAVE_AFTER_DAYS":"0","RECOMP_RULES_TABLE":engine_runs.rules_table(prog)},2400)
save=os.path.join(user,smoke_run.SAVE_NAME)
if not os.path.exists(save): print(r.stderr[-3000:]); print("FAIL code",r.returncode); sys.exit(1)
shutil.copyfile(save,out); print("saved",out,round(took),"s")
