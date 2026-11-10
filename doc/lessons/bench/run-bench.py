#!/usr/bin/env python3
"""Run one /tdd benchmark task and record the metrics from bench/results-template.md.

Usage:  python3 doc/lessons/bench/run-bench.py <bench-a|bench-b|bench-c> <skill-file> [--label v1] [--setup-only]

- Extracts the branch with `git archive` into an isolated directory (NOT a git
  worktree: a worktree also picks up the main checkout's .claude/commands).
- Removes the branch's old .claude/commands and installs <skill-file> as
  .claude/skills/tdd/SKILL.md.
- Runs `claude -p '/tdd "<rule>"'` headlessly; if the rule's tests are still red it
  sends "continue" (counted as a human intervention), at most 4 times.
- Times the run from outside (do not trust the session JSON's duration_ms).
- Writes <dir>/bench-result.json with full reports. Boundary flips are still done by hand.
Needs: the `claude` CLI on PATH, node_modules installed in the repo.
"""
import json, os, re, shutil, subprocess, sys, tempfile, time

REPO = subprocess.run("git rev-parse --show-toplevel", shell=True, capture_output=True, text=True).stdout.strip()
RULE = {
    "bench-a": "Meetings must be at least 1 minute long",
    "bench-b": "Must reject a booking whose start time is not in the future",
    "bench-c": "A member is identified by their email address",
}
ALLOW = ("Read,Edit,Write,Grep,Glob,Bash(npm test:*),Bash(npx vitest:*),Bash(npx tsc:*),"
         "Bash(npm run lint:*),Bash(git diff:*),Bash(git status:*),Bash(git checkout:*),"
         "Bash(git stash:*),Bash(git log:*)")

def sh(cmd, cwd):
    return subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True)

def failing(d):
    out = sh("npx vitest run 2>&1", d).stdout
    m = re.search(r"Tests\s+(?:(\d+) failed \| )?(\d+) passed", out)
    return int(m.group(1) or 0) if m else -1

def run_claude(d, prompt, cont):
    cmd = ["claude", "-p", prompt] + (["--continue"] if cont else []) + [
        "--permission-mode", "acceptEdits", "--allowedTools", ALLOW,
        "--max-budget-usd", "2.5", "--output-format", "json"]
    t = time.time()
    p = subprocess.run(cmd, cwd=d, capture_output=True, text=True)
    try:
        j = json.loads(p.stdout)
    except Exception:
        j = {"result": p.stdout[:2000], "total_cost_usd": 0}
    return time.time() - t, j

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    branch, skill = args[0], args[1]
    label = sys.argv[sys.argv.index("--label") + 1] if "--label" in sys.argv else os.path.basename(os.path.dirname(skill))
    d = tempfile.mkdtemp(prefix=f"{branch}-{label}-")
    sh(f"git archive {branch} | tar -x -C {d}", REPO)
    shutil.rmtree(d + "/.claude/commands", ignore_errors=True)
    os.makedirs(d + "/.claude/skills/tdd")
    shutil.copy(skill, d + "/.claude/skills/tdd/SKILL.md")
    os.symlink(REPO + "/node_modules", d + "/node_modules")
    sh("git init -q && git add -A && git -c user.email=a@b -c user.name=x commit -qm base", d)
    start = failing(d)
    print(f"{d}: {start} failing test(s) at start")
    if "--setup-only" in sys.argv:
        return
    prompt = f'/tdd "{RULE[branch]}"'
    total = {"seconds": 0.0, "cost_usd": 0.0, "interventions": 0}
    reports = []
    for i in range(5):
        el, j = run_claude(d, prompt if i == 0 else "continue", i > 0)
        total["seconds"] += el
        total["cost_usd"] += j.get("total_cost_usd", 0)
        reports.append(j.get("result", ""))
        if failing(d) == 0 or i == 4:
            break
        total["interventions"] += 1
    res = {"branch": branch, "label": label, "dir": d, "failing_at_start": start,
           "failing_at_end": failing(d), **total,
           "tests_diff": sh("git diff --stat -- tests", d).stdout,
           "prod_diff": sh("git diff --stat -- domain lib db app", d).stdout,
           "tsc": sh("npx tsc --noEmit 2>&1 | tail -3", d).stdout.strip() or "pass",
           "lint": sh("npm run lint 2>&1 | tail -4", d).stdout.strip(),
           "reports": reports}
    json.dump(res, open(d + "/bench-result.json", "w"), indent=1)
    print(json.dumps({k: v for k, v in res.items() if k != "reports"}, indent=1))
    print(f"full reports: {d}/bench-result.json")

main()
