#!/usr/bin/env bash
# Return the current bench-* branch to its starting commit between runs.
# Usage: doc/lessons/bench/reset-bench.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
branch=$(git rev-parse --abbrev-ref HEAD)
case "$branch" in
  bench-a|bench-b|bench-c) ;;
  *) echo "Not on a bench-* branch (on '$branch')." >&2; exit 1 ;;
esac
# Bench branches have all their setup committed; a run only adds uncommitted
# changes or new commits. Find the setup commit by message and reset to it.
base=$(git log --format='%H %s' | grep -m1 -E ' bench: (bench-[ab]-removal|section-8 start state)' | cut -d' ' -f1)
[ -n "$base" ] || { echo "Cannot find the bench setup commit." >&2; exit 1; }
git reset --hard "$base" >/dev/null
git clean -fdq
echo "reset $branch to $(git log -1 --format='%h %s')"
