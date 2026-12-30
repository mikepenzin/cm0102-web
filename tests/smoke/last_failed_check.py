#!/usr/bin/env python3
"""What a failed same-save check leaves behind (smoke_run.py, LAST_FAILED). No game: a check of the folders only.

    python3 tests/smoke/last_failed_check.py

- a failed check keeps the runs it names and deletes the rest of its work folder
- a check that cannot keep them (LAST_FAILED cannot be written, or another check that fails at the same time takes it
  away) says so, still deletes its work folder and goes on to its own FAIL (review C633)
- a run that passes the time limit is kept too, with its reference
"""
import contextlib
import io
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smoke_run  # noqa: E402

fails = 0


def check(ok, what):
    global fails
    print(f"{'ok  ' if ok else 'FAIL'}  {what}")
    fails += not ok


def failed_check():
    """A failed check with the runs a, b and c that keeps a and b: its work folder, what it printed, its exception."""
    out, error = io.StringIO(), None
    with contextlib.redirect_stdout(out):
        try:
            result = {}
            with smoke_run.work_folder("cm0102-keep-test-", result) as work:
                for name in "abc":
                    os.makedirs(os.path.join(work, name, "user"))
                result.update(failed=True, keep=["a", "b"])
        except Exception as e:      # noqa: BLE001  (the check asks that there is none)
            error = e
    return work, out.getvalue(), error


with tempfile.TemporaryDirectory(prefix="cm0102-keep-") as top:
    smoke_run.KEEP_FAILED = None
    smoke_run.LAST_FAILED = last = os.path.join(top, "last")
    work, said, error = failed_check()
    check(error is None and sorted(os.listdir(last)) == ["a", "b"] and last in said, "a failed check keeps its two runs")
    check(not os.path.exists(work), "and deletes its work folder")

    shutil.rmtree(last)
    open(last, "w").close()                 # a plain file in its place
    work, said, error = failed_check()
    check(error is None and "not all" in said, f"a folder that cannot be written: the check goes on and says so ({error})")
    check(not os.path.exists(work), "and deletes its work folder")
    os.remove(last)

    move = shutil.move

    def taken(src, dst):                    # another check deletes the folder between two moves
        shutil.rmtree(last)
        raise FileNotFoundError(2, "No such file or directory", dst)
    shutil.move = taken
    work, said, error = failed_check()
    shutil.move = move
    check(error is None and "not all" in said, f"another check takes the folder away: the check goes on and says so ({error})")
    check(not os.path.exists(work), "and deletes its work folder")

    shutil.rmtree(last, ignore_errors=True)
    slow = os.path.join(top, "slow")        # stands for the game: one run never ends
    with open(slow, "w") as f:
        f.write("#!/bin/sh\necho started >&2\nexec sleep 60\n")
    os.chmod(slow, 0o755)
    before = set(os.listdir(tempfile.gettempdir()))
    with contextlib.redirect_stdout(io.StringIO()):
        try:
            smoke_run.compare_runs(slow, top, "classic", [("normal", {}), ("again", {})], ["1000 quit"], 1, timeout=1)
            error = None
        except subprocess.TimeoutExpired as e:
            error = e
    log = os.path.join(last, "normal", "stderr.txt")
    check(error is not None and os.path.exists(log) and open(log).read() == "started\n",
          "a run past the time limit is kept with its stderr, and the check still ends with the time-out")
    left = [n for n in set(os.listdir(tempfile.gettempdir())) - before if n.startswith("cm0102-same-save-")]
    check(not left, "and its work folder is deleted")

print("last failed check: " + (f"{fails} failed" if fails else "all ok"))
sys.exit(1 if fails else 0)
