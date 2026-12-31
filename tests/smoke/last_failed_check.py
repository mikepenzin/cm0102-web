#!/usr/bin/env python3
"""What a failed same-save check leaves behind (smoke_run.py, LAST_FAILED). No game: a check of the folders only.

    python3 tests/smoke/last_failed_check.py

- a failed check keeps the runs it names and deletes the rest of its work folder
- a check that cannot keep them (LAST_FAILED cannot be written, or another check that fails at the same time takes it
  away) says so, still deletes its work folder and goes on to its own FAIL (review C633)
- a run that passes the time limit is kept too, with its reference; so is one that ends the check in another exception,
  while it plays or while its save is compared, and the exception still reaches the caller
- a failure of the normal run alone keeps the normal run
- at most KEPT_RUNS failed runs are kept, and a check that ends early with no result keeps nothing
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

    # A stand-in for the game: each run says by its environment what it does.
    game = os.path.join(top, "game")
    with open(game, "w") as f:
        f.write("#!/bin/sh\n[ -n \"$T_HANG\" ] && exec sleep 60\n[ -z \"$T_NO_IDLE\" ] && echo 'recomp: idle sleeps 5' >&2\n"
                "printf '%s' \"${T_SAVE:-same}\" > \"$RECOMP_USER_DIR/samesave.sav\"\n")
    os.chmod(game, 0o755)
    gone = {"_program": os.path.join(top, "no-such-program")}

    def compare(runs, timeout=20):
        """compare_runs of the stand-in: the folders kept, the exception, the returned code, the work folders left."""
        shutil.rmtree(last, ignore_errors=True)
        before = set(os.listdir(tempfile.gettempdir()))
        code = error = None
        with contextlib.redirect_stdout(io.StringIO()):
            try:
                code = smoke_run.compare_runs(game, top, "classic", runs, ["1000 quit"], 1, timeout=timeout)
            except Exception as e:      # noqa: BLE001  (the check asks which one)
                error = e
        left = [n for n in set(os.listdir(tempfile.gettempdir())) - before if n.startswith("cm0102-same-save-")]
        return sorted(os.listdir(last)) if os.path.isdir(last) else [], error, code, left

    kept, error, code, left = compare([("normal", {}), ("again", {})])
    check((kept, error, code, left) == ([], None, 0, []), f"a check that passes keeps nothing {kept, error, code, left}")

    kept, error, code, left = compare([("normal", {}), ("fine", {}), ("hangs", {"_env": {"T_HANG": "1"}})], timeout=3)
    check(kept == ["hangs", "normal"] and isinstance(error, subprocess.TimeoutExpired) and not left,
          f"a time-out: that run and its reference are kept, the time-out goes on {kept, error, left}")

    kept, error, code, left = compare([("normal", {}), ("fine", {}), ("broken", gone)])
    check(kept == ["broken", "normal"] and isinstance(error, FileNotFoundError) and not left,
          f"another exception of a run: the same {kept, error, left}")

    kept, error, code, left = compare([("normal", {}), ("broken", gone), ("hangs", {"_env": {"T_HANG": "1"}})], timeout=3)
    check(kept == ["broken", "hangs", "normal"] and isinstance(error, FileNotFoundError) and not left,
          f"two runs with an exception: both are kept {kept, error, left}")

    kept, error, code, left = compare([("normal", {}), ("fine", {}), ("damaged", {"_env": {"T_SAVE": "x"}})])
    check(kept == ["damaged", "normal"] and error is not None and not left,
          f"an exception while a save is compared: that run and its reference are kept {kept, error, left}")

    kept, error, code, left = compare([("normal", {"_program": "/bin/false"}), ("again", {})])
    check(kept == ["normal"] and error is None and code == 1 and not left,
          f"the normal run has no save: it is kept {kept, error, code, left}")

    kept, error, code, left = compare([("normal", {"_env": {"T_NO_IDLE": "1"}}), ("again", {})])
    check(kept == ["normal"] and error is None and code == 1 and not left,
          f"the normal run fails, its save is equal: it is kept {kept, error, code, left}")

    many = [("normal", {})] + [(f"broken-{i}", gone) for i in range(smoke_run.KEPT_RUNS + 3)]
    kept, error, code, left = compare(many)
    check(len(kept) == smoke_run.KEPT_RUNS + 1 and "normal" in kept and "broken-0" in kept and not left,
          f"many runs with an exception: at most KEPT_RUNS and the reference are kept {kept, left}")

    shutil.move = lambda src, dst: (_ for _ in ()).throw(OSError(28, "No space left on device"))
    kept, error, code, left = compare([("normal", {}), ("broken", gone)])
    shutil.move = move
    check(isinstance(error, FileNotFoundError) and not left, f"a full disk while keeping: the first exception goes on {error, left}")

    shutil.rmtree(last, ignore_errors=True)
    with smoke_run.work_folder("cm0102-keep-test-", {}) as work:
        os.makedirs(os.path.join(work, "a"))
    check(not os.path.exists(last) and not os.path.exists(work), "a check that ends early with no result keeps nothing")

print("last failed check: " + (f"{fails} failed" if fails else "all ok"))
sys.exit(1 if fails else 0)
