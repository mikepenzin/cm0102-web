# rr.sh <tree> <engines> <port>: the round of realround.mjs (S, dl and rr/Career.sav: this session's folders, change them)
S=/tmp/claude-0/s/403448948542/scratchpad; cd $S/fm; export NODE_PATH=$(npm root -g); T=$1 G=$S/fm/$2 P=$3 D=$S/fm/rr/p_$1; F=$S/wmem/docs/research/2026-12-26-first-minute-memory/first_minute.mjs; C=$S/fm/rr/Career.sav
R="timeout 280 node realround.mjs $S/$T $G $S/dl $D $P"
rm -rf $D; echo "== $T"; $R up $C
play() { env SHOT=$S/fm/rr/$T$1.png REPO=$S/$T PORT=$P DO=load AFTER=$2 LIMIT=150 GAMEENV=RECOMP_SAVE_AFTER_DAYS=1 "THEN=12000 click 75 168; 19000 click 75 168; 26000 click 75 168; 33000 click 75 168; 40000 click 75 168; 47000 click 75 168" timeout 400 node $F $G $S/dl $D $S/fm/rr/o_$T$1.json > rr/o_$T$1.txt 2>&1; python3 - rr/o_$T$1.json <<'PY'
import json,re,sys
for l in json.load(open(sys.argv[1]))['lines']:
    if re.search(r'the save is a game of|saved samesave|a read failed|no longer read|message box|vault: \d|Disk',l['line']): print('  game:',l['t'],l['line'][:170])
PY
}
play 1 100; $R after $C; $R hurt $C; $R lost $C; play 2 25; rm -rf $D; echo END
