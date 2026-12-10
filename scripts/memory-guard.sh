#!/usr/bin/env bash
#
# Run a memory-hungry command (dev server, build, typecheck, test run) only
# when the machine has room for it.
#
# Usage: scripts/memory-guard.sh <command> [args...]
#
# The devcontainer has about 8 GB, shared by every agent session. On
# 2026-12-10 a dev server, a `tsc -b` and the verify instance were started
# one after another with 1.7 GB available; swap filled and the machine froze
# for over 30 minutes (#285). AGENTS.md already asked for a `free -m` check
# first, and it was skipped, so this script does the check instead.
#
# First it stops orphaned workerd processes: a dev server or Vitest run that
# dies without shutting down cleanly leaves its workerd children running,
# reparented to PID 1, with nothing connected to them. Eleven of them held
# 2.6 GB that day. A workerd whose parent is still alive belongs to a live
# server and is never touched.
#
# Then it refuses to start the command if MemAvailable is under
# DREAMPORT_MIN_MEM_MB (default 1536), and says what's using memory.
# DREAMPORT_SKIP_MEMORY_GUARD=1 skips both steps, and so does CI: GitHub
# Actions and Cloudflare's Workers Builds (whose Build command runs `npm run
# build` for every deploy) are machines of their own, and a refusal there
# would fail a deploy over memory nobody else is using.

set -uo pipefail

if [[ "${DREAMPORT_SKIP_MEMORY_GUARD:-}" == "1" || -n "${CI:-}" || -n "${WORKERS_CI:-}" || ! -r /proc/meminfo ]]; then
  exec "$@"
fi

MIN_MB="${DREAMPORT_MIN_MEM_MB:-1536}"

available_mb() {
  awk '/^MemAvailable:/ { print int($2 / 1024) }' /proc/meminfo
}

me=$(id -un)
orphans=()
while read -r pid ppid user comm; do
  if [[ "$comm" == "workerd" && "$ppid" == "1" && "$user" == "$me" ]]; then
    orphans+=("$pid")
  fi
done < <(ps -eo pid=,ppid=,user=,comm=)

if ((${#orphans[@]} > 0)); then
  kill -TERM "${orphans[@]}" 2>/dev/null
  for _ in 1 2 3 4 5; do
    alive=()
    for pid in "${orphans[@]}"; do
      kill -0 "$pid" 2>/dev/null && alive+=("$pid")
    done
    ((${#alive[@]} == 0)) && break
    sleep 1
  done
  ((${#alive[@]} > 0)) && kill -KILL "${alive[@]}" 2>/dev/null && sleep 1
  echo "memory-guard: stopped ${#orphans[@]} orphaned workerd process(es); $(available_mb) MB now available" >&2
fi

available=$(available_mb)
if ((available < MIN_MB)); then
  {
    echo "memory-guard: only ${available} MB available, ${MIN_MB} MB needed — not starting: $*"
    echo
    echo "Biggest processes:"
    ps -eo rss=,pid=,args= --sort=-rss | head -8 |
      awk '{ mb = int($1 / 1024); $1 = ""; printf "  %5d MB %s\n", mb, substr($0, 2, 100) }'
    echo
    echo "Stop a dev server, test run or idle Claude session you started, then try again."
    echo "DREAMPORT_MIN_MEM_MB lowers the bar; DREAMPORT_SKIP_MEMORY_GUARD=1 skips this check."
  } >&2
  exit 1
fi

exec "$@"
