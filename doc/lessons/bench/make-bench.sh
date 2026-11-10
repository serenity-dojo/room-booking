#!/usr/bin/env bash
# Create the three /tdd benchmark branches from the current (committed) branch.
#
#   bench-a  "Meetings must be at least 1 minute long"      1 red acceptance test
#   bench-b  "Must reject a start time not in the future"    2 red acceptance tests
#   bench-c  "A member is identified by their email address" 2 red acceptance tests
#
# bench-a and bench-b first apply 00-email-solved.patch so the email rule is
# green, then remove ONE rule's implementation and its unit tests (the
# acceptance tests stay). bench-c is the branch as it is: the email rule is
# unimplemented. 00-email-solved.patch is also the reference solution for C.
#
# Usage:  [BENCH_BASE=section-8/start] doc/lessons/bench/make-bench.sh [--verify]
#
# BENCH_BASE is the branch the bench branches are cut from (default: the
# current branch). Run this from the instructor branch with
# BENCH_BASE=section-8/start so the bench branches contain no lesson files
# (no reference solutions or answer-key patches).
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
orig=$(git rev-parse --abbrev-ref HEAD)
start=${BENCH_BASE:-$orig}

if [ -n "$(git status --porcelain)" ]; then
  echo "Working tree is not clean. Commit your teaching state first (including doc/lessons)." >&2
  exit 1
fi

# Copy patches out of the tree so they survive branch switches.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp doc/lessons/bench/patches/*.patch "$tmp"/

git switch -q "$start"
git apply --check "$tmp/00-email-solved.patch" 2>/dev/null || {
  echo "00-email-solved.patch does not apply to '$start'. The patches were cut against the section-8 start state." >&2
  exit 1
}

make_branch() { # name, message, patches...
  local name=$1 msg=$2; shift 2
  git branch -D "$name" >/dev/null 2>&1 || true
  git switch -q -c "$name" "$start"
  for p in "$@"; do
    git apply "$tmp/$p.patch"
    git add -A
    git commit -q -m "bench: $p"
  done
  [ $# -eq 0 ] && git commit -q --allow-empty -m "bench: $msg"
  echo "created $name"
}

make_branch bench-a "start state" 00-email-solved bench-a-removal
make_branch bench-b "start state" 00-email-solved bench-b-removal
make_branch bench-c "section-8 start state, email rule unimplemented"

if [ "${1:-}" = "--verify" ]; then
  for b in bench-a bench-b bench-c; do
    git switch -q "$b"
    printf '%s: ' "$b"
    npx vitest run 2>&1 | grep -aE "Tests +[0-9]+ (failed|passed)" || echo "(no test summary: run npm test on this branch and check by hand)"
  done
fi

git switch -q "$orig"
echo "back on $orig"
