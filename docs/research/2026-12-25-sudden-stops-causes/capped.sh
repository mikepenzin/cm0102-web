#!/bin/sh
# A command and everything it starts under a cap on memory (docs/research/2026-12-25-sudden-stops-causes.md, section 7).
# For a run with the real engine: the whole browser of the run is capped, so the tab dies where a small device's would.
#
#   sh capped.sh <MB> <command ...>          (as root, Linux: a memory cgroup, version 1 or 2)
#
#   sh capped.sh 1200 env NODE_PATH="$(npm root -g)" STAGE=game MIN=30 \
#     node tools/research/idle-memory/idle_probe.mjs <build-web folder> <game folder> out.json
#
# At the end: the most memory the group held, and how many of its processes the system killed for the cap.
set -eu
[ $# -ge 2 ] || { echo "usage: sh capped.sh <MB> <command ...>" >&2; exit 2; }
mb=$1; shift
name="cm0102-capped-$$"
if [ -d /sys/fs/cgroup/memory ]; then                      # version 1
  g=/sys/fs/cgroup/memory/$name; mkdir "$g"
  echo $((mb * 1048576)) > "$g/memory.limit_in_bytes"
  echo $$ > "$g/cgroup.procs"
  peak() { echo $(( $(cat "$g/memory.max_usage_in_bytes") / 1048576 )); }
  kills() { sed -n 's/^oom_kill //p' "$g/memory.oom_control"; }
else                                                       # version 2
  g=/sys/fs/cgroup/$name; mkdir "$g"
  echo $((mb * 1048576)) > "$g/memory.max"
  echo 0 > "$g/memory.swap.max" 2>/dev/null || true
  echo $$ > "$g/cgroup.procs"
  peak() { echo $(( $(cat "$g/memory.peak" 2>/dev/null || echo 0) / 1048576 )); }
  kills() { sed -n 's/^oom_kill //p' "$g/memory.events"; }
fi
status=0
"$@" || status=$?
echo "capped.sh: cap ${mb} MB, the most held $(peak) MB, processes killed for the cap: $(kills), the command ended with ${status}" >&2
echo $$ > "$(dirname "$g")/cgroup.procs" 2>/dev/null || true   # back out of the group, so that it can go
rmdir "$g" 2>/dev/null || true
exit "$status"
