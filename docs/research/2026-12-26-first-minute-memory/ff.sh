# ff.sh <name> <port> <reads>: a first visit, a later one, a save put in, loaded, a week and a save, a reload and that save loaded
S=/tmp/claude-0/s/403448948542/scratchpad; cd $S/ffx; export NODE_PATH=$(npm root -g); n=$1; D=$S/ffx/p_$n; [ -n "$ONLY5" ] || rm -rf $D; mkdir -p $D
[ -n "$EXE" ] || export FIREFOX=$S/ffx/app/firefox/firefox
go() { local w=$1; shift; env REPO=$S/mnow PORT=$PORT0 BARE=1 READS=$R SAVE=$S/fm/sav/mid112/user/samesave.sav INPAGE=$S/ffx/inpage.js "$@" timeout 1500 node $S/wmem/docs/research/2026-12-26-first-minute-memory/first_minute.mjs $S/fm/eng $S/dl $D $S/ffx/o_${n}_$w.json > o_${n}_$w.txt 2>&1; echo "== $n $w"; python3 $S/ffx/ff.py o_${n}_$w.json; tail -1 o_${n}_$w.txt | cut -c1-330; }
PORT0=$2 R=$3
if [ -z "$ONLY5" ]; then go 1first DO=first AFTER=45; go 2later DO=start AFTER=45; go 3seed DO=start INPAGE=$S/ffx/inseed.js AFTER=200 UNTIL=SEEDED
go 4load DO=load AFTER=900 GAMEENV=RECOMP_SAVE_AFTER_DAYS=7 "UNTIL=heap top at the test save"
fi
go 5again DO=load AFTER=40 PLAYED=1
[ -n "$KEEPP" ] || rm -rf $D; echo FFEND $n
