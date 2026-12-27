# speed.sh <name> <port> <reads> <cpu>: a later visit without JSPI, the 118 MB save, a week's holiday, the save
S=/tmp/claude-0/s/403448948542/scratchpad; cd $S/fm; export NODE_PATH=$(npm root -g); n=sp_$1; rm -rf run_$n; cp -a ${B:-b_j112} run_$n
env REPO=$S/rL PORT=$2 NOJSPI=1 READS=$3 ${4:+CPU=$4} DO=${D:-load} AFTER=${A:-2700} LIMIT=${L:-300} "UNTIL=${U:-heap top at the test save}" GAMEENV=RECOMP_SAVE_AFTER_DAYS=7 PROBE=$PWD/probe.js SHOT=$PWD/$n.png \
 THEN= timeout 3500 node $S/wmem/docs/research/2026-12-26-first-minute-memory/first_minute.mjs $S/fm/engl $S/dl $S/fm/run_$n $S/fm/o_$n.json > o_$n.txt 2>&1
[ -n "$KEEP" ] && { rm -rf $KEEP; mv run_$n $KEEP; } || rm -rf run_$n; echo done $1 >> speed.log
