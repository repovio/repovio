#!/usr/bin/env bash
# Lets an agent work on approved Repovio issues of repositories that are allowed in agents.json.
#
# Usage:
#   agent.sh put <task id> <number of the part> <part of the task as Base64-encoded JSON>
#   agent.sh start <task id> <owner/repository> <number of parts>
#   agent.sh status <task id>
#   agent.sh cancel <task id>
#
# A task is sent in parts, because it can be longer than one argument. "start" returns immediately and never runs the same
# task twice. "status" prints {"running":true} or the result as one JSON object. "cancel" interrupts the agent, and it
# removes a published result that Repovio did not accept. Tasks run one after the other. The host needs Bash and Docker only.
#
# The agent works in its own container, see agent/compose.yaml. Only the containers that this script starts get the token.
#
# Optional environment variables:
#   REPOVIO_RUNNER_HOME      Directory with agent.mjs, changes.mjs, agents.json, and agent-token (default: script directory)
#   REPOVIO_RUNNER_STATE     Directory for running tasks and their logs (default: ~/.local/state/repovio-runner)
#   AGENT_CONTAINER         Container of the agent (default: repovio-agent-agent-1)
#   AGENT_RUNNER_IMAGE      Container image with Node.js and Git
#   AGENT_STEP_TIMEOUT      Maximum duration of one step of the runner (default: 10m)
set -euo pipefail

script=$(realpath "${BASH_SOURCE[0]}")
home=${REPOVIO_RUNNER_HOME:-$(dirname "$script")}
state=${REPOVIO_RUNNER_STATE:-$HOME/.local/state/repovio-runner}/agent
agent=${AGENT_CONTAINER:-repovio-agent-agent-1}

fail() {
  echo "$1" >&2
  exit "${2:-2}"
}

# Runs one phase of agent.mjs with the write token.
run_trusted() {
  local status=0
  AGENT_TASK_TOKEN=$(<"$home/agent-token")
  export AGENT_TASK_TOKEN
  timeout "${AGENT_STEP_TIMEOUT:-10m}" docker run --rm --name "$container" --user "$(id -u):$(id -g)" \
    --cap-drop ALL --security-opt no-new-privileges \
    --volume "$job/work:/work" \
    --volume "$state/published:/published" \
    --volume "$home/agent.mjs:/runner/agent.mjs:ro" \
    --volume "$home/changes.mjs:/runner/changes.mjs:ro" \
    --volume "$home/agents.json:/runner/agents.json:ro" \
    --env HOME=/tmp --env AGENT_TASK_TOKEN \
    "${AGENT_RUNNER_IMAGE:-node:24-bookworm}" node /runner/agent.mjs "$1" || status=$?
  unset AGENT_TASK_TOKEN
  docker rm --force "$container" >/dev/null 2>&1 || true
  return "$status"
}

# Runs the session in the container of the agent. The session ends when file descriptor 5 is closed, so also when this
# script stops.
run_session() {
  local limit pid
  # The session is interrupted at its own time limit. This one only stops a step that hangs.
  limit=$(($(<"$work/session-seconds") + 300))
  mkfifo "$work/stdin"
  timeout "$limit" docker exec --interactive "$agent" node /runner/agent-session.mjs <"$work/stdin" |
    head --bytes=20000000 >"$work/session-result.json" &
  pid=$!
  exec 5>"$work/stdin"
  cat "$work/session.json" "$work/session.bundle" >&5 || true
  while kill -0 "$pid" 2>/dev/null; do
    if [[ -e $job/cancelled ]]; then exec 5>&-; fi
    wait "$pid" || true
  done
  exec 5>&-
}

# Performs the steps of one task. A cancelled task publishes nothing.
run_task() {
  run_trusted prepare || return
  [[ -f $work/result.json || -e $job/cancelled ]] && return
  run_session
  [[ -e $job/cancelled ]] && return
  run_trusted publish
}

action=${1:-}
id=${2:-}
[[ $id =~ ^[0-9a-f-]{36}$ ]] || fail 'The task ID is not valid.'
job=$state/tasks/$id
work=$job/work
incoming=$state/incoming/$id
container=repovio-agent-$id
umask 077
mkdir -p "$state/tasks" "$state/incoming" "$state/locks" "$state/published"

case $action in
  put)
    [[ ${3:-} =~ ^[0-9]{1,3}$ && ${4:-} =~ ^[A-Za-z0-9+/]+=*$ ]] || fail 'The part is not valid.'
    mkdir -p "$incoming"
    printf '%s' "$4" >"$incoming/$3"
    ;;
  start)
    repository=${3:-}
    [[ $repository =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ && ${4:-} =~ ^[1-9][0-9]{0,2}$ ]] ||
      fail 'The repository name or the number of parts is not valid.'
    exec 8>"$state/locks/$id"
    # A repeated start must not repeat a finished task.
    if ! flock --nonblock 8 || [[ -f $job/result.json ]]; then
      echo '{"running":true}'
      exit 0
    fi
    # Logs of finished tasks are kept for a week.
    find "$state/tasks" "$state/incoming" -mindepth 1 -maxdepth 1 -mtime +7 -exec rm -rf {} +
    rm -rf "$job"
    mkdir -p "$work"
    for ((part = 0; part < $4; part += 1)); do cat "$incoming/$part"; done | base64 --decode >"$work/task.json"
    rm -rf "$incoming"
    echo "$repository" >"$work/repository"
    # The background process inherits lock 8 and holds it until the task ends.
    setsid "$script" run "$id" </dev/null >"$job/log" 2>&1 &
    echo '{"running":true}'
    ;;
  run)
    # Interrupts "wait", which then sees the file of the cancellation.
    trap : TERM
    echo "$$" >"$job/pid"
    docker rm --force "$container" >/dev/null 2>&1 || true
    exec 7>"$state/locks/queue"
    until flock --timeout 5 7; do
      if [[ -e $job/cancelled ]]; then break; fi
    done
    if [[ ! -e $job/cancelled ]]; then run_task || true; fi
    if [[ -f $work/result.json ]]; then
      mv "$work/result.json" "$job/result.json"
    else
      echo '{"outcome":"FAILED","errorCode":"INTERNAL"}' >"$job/result.json"
    fi
    # The description of the task is necessary to remove its result later.
    find "$work" -mindepth 1 -maxdepth 1 ! -name task.json ! -name repository -exec rm -rf {} +
    ;;
  status)
    [[ -d $job ]] || fail 'The task is unknown.' 4
    if ! flock --nonblock "$state/locks/$id" true; then
      echo '{"running":true}'
    elif [[ -f $job/result.json ]]; then
      cat "$job/result.json"
    else
      fail 'The task was interrupted.' 4
    fi
    ;;
  cancel)
    [[ -d $job ]] || exit 0
    touch "$job/cancelled"
    exec 8>"$state/locks/$id"
    for ((try = 0; try < 180; try += 1)); do
      if flock --nonblock 8; then break; fi
      kill -TERM "$(<"$job/pid")" 2>/dev/null || true
      flock --timeout 5 8 && break
    done
    flock --nonblock 8 || fail 'The task did not stop.' 1
    if grep --quiet '"outcome":"SUCCEEDED"' "$job/result.json" 2>/dev/null; then
      run_trusted discard >>"$job/log" 2>&1 || fail 'The published result could not be removed.' 1
    fi
    echo '{"cancelled":true}'
    ;;
  *)
    fail 'Usage: agent.sh put <task id> <number> <part> | start <task id> <owner/repository> <parts> | status <task id> | cancel <task id>'
    ;;
esac
