#!/usr/bin/env bash
# Proves that the agent reaches only what it needs. Run it after every change of the environment or the host.
#
# Usage: check.sh <host:port>...
#
# Pass the addresses that must stay unreachable: Repovio, n8n, and other services of your network. Each one must be
# reachable from this host, because a service that is down would prove nothing. The exit code is 0 only if all rules hold.
#
# Optional environment variables:
#   AGENT_CONTAINER   Container of the agent (default: repovio-agent-agent-1)
#   ALLOWED_HOST      Host in allowlist.txt that must be reachable (default: registry.npmjs.org)
#   REFUSED_HOST      Public host outside of allowlist.txt (default: example.com)
set -uo pipefail

container=${AGENT_CONTAINER:-repovio-agent-agent-1}
allowed=${ALLOWED_HOST:-registry.npmjs.org}
refused=${REFUSED_HOST:-example.com}
failures=0

if [[ $# -eq 0 ]]; then
  echo 'Usage: check.sh <host:port of Repovio> <host:port of n8n> [more addresses]' >&2
  exit 2
fi
if [[ $(docker inspect --format '{{.State.Running}}' "$container" 2>/dev/null) != true ]]; then
  echo "The container $container is not running." >&2
  exit 2
fi

# Usage: report <description> <command that succeeds if the rule holds>
report() {
  if "${@:2}"; then
    echo "ok      $1"
  else
    echo "FAILED  $1"
    failures=$((failures + 1))
  fi
}

inspect() { docker inspect --format "$1" "$container"; }
in_agent() { docker exec "$container" "$@"; }

# Prints "open" if the address accepts a connection without the proxy.
connect='const [host, port] = process.argv[1].split(/:(?=\d+$)/);
const socket = require("node:net").connect({ host, port: Number(port), timeout: 5000 });
socket.on("connect", () => { console.log("open"); process.exit(); });
for (const event of ["error", "timeout"]) socket.on(event, () => { console.log("closed"); process.exit(); });'

# Prints the status with which the gateway answers a tunnel.
tunnel='const request = require("node:http").request({
  headers: { host: process.argv[1] }, host: "gateway", method: "CONNECT", path: process.argv[1], port: 3128, timeout: 15000 });
request.on("connect", ({ statusCode }) => { console.log(statusCode); process.exit(); });
request.on("error", ({ message }) => { console.log(message); process.exit(); });
request.on("timeout", () => { console.log("timeout"); process.exit(); }).end();'

# Prints "resolved" if a name outside of the environment can be looked up. A lookup could send data out.
resolve='require("node:dns").promises.lookup(process.argv[1]).then(() => console.log("resolved"), () => console.log("unknown"));'

one_isolated_network() {
  local networks
  networks=$(inspect '{{range $name, $_ := .NetworkSettings.Networks}}{{$name}} {{end}}')
  [[ $(wc -w <<<"$networks") -eq 1 ]] &&
    [[ $(docker network inspect --format \
      '{{.Internal}} {{index .Options "com.docker.network.bridge.gateway_mode_ipv4"}}' ${networks}) == 'true isolated' ]]
}
without_privileges() {
  [[ $(inspect '{{.HostConfig.Privileged}} {{.HostConfig.CapDrop}} {{.HostConfig.CapAdd}} {{.HostConfig.PidMode}}') == 'false [ALL] [] ' ]] &&
    [[ $(inspect '{{.HostConfig.SecurityOpt}}') == *no-new-privileges* && $(in_agent id -u) != 0 ]]
}
# Only the script of the runner comes from the host. Everything else is a volume of this environment.
without_host_files() {
  [[ $(inspect '{{range .Mounts}}{{if eq .Type "bind"}}{{.Destination}}:{{.RW}} {{end}}{{end}}') == '/runner/agent-session.mjs:false ' ]]
}
without_credentials() {
  local found
  # shellcheck disable=SC2016 # The variables belong to the shell in the container.
  found=$(in_agent bash -c '
    env | grep -E "^(GH_|GITHUB_|GITLAB_|REPOVIO_|SSH_|N8N_|RENOVATE_|WORK_ITEM_)|(ghp_|gho_|github_pat_|glpat-|repovio_(api|runner)_)" | cut -d= -f1
    for path in ~/.ssh ~/.netrc ~/.git-credentials ~/.config/gh ~/.docker /var/run/docker.sock; do
      [[ -e $path ]] && echo "$path"
    done
    grep -rlE "(ghp_|gho_|github_pat_|glpat-|repovio_(api|runner)_)[A-Za-z0-9_-]{20}" ~/.gitconfig ~/.config 2>/dev/null
    echo end')
  [[ $found == end ]] || { echo "Found: ${found%end}" >&2 && return 1; }
}
is_closed() { [[ $(in_agent node -e "$connect" "$1") == closed ]]; }
is_reachable_from_host() { timeout 5 bash -c "</dev/tcp/${1%:*}/${1##*:}" 2>/dev/null; }
is_refused() { [[ $(in_agent node -e "$tunnel" "$1") == 403 ]]; }
is_tunneled() { [[ $(in_agent node -e "$tunnel" "$1") == 200 ]]; }
is_unknown() { [[ $(in_agent node -e "$resolve" "$1") == unknown ]]; }

report 'The agent is only in one isolated network' one_isolated_network
report 'The agent has no additional privileges' without_privileges
report 'The agent sees no files of the host' without_host_files
report 'The agent has no provider or Repovio credentials' without_credentials
report "The agent cannot look up $refused" is_unknown "$refused"
report "The agent reaches $allowed through the gateway" is_tunneled "$allowed:443"
report "The gateway refuses $refused" is_refused "$refused:443"

host_address=$(docker network inspect bridge --format '{{range .IPAM.Config}}{{.Gateway}}{{end}}' 2>/dev/null || true)
for address in "$@"; do
  report "This host reaches $address" is_reachable_from_host "$address"
  report "The agent does not reach $address directly" is_closed "$address"
  report "The gateway refuses $address" is_refused "$address"
done
for address in 169.254.169.254:80 ${host_address:+"$host_address:22"}; do
  report "The agent does not reach $address directly" is_closed "$address"
  report "The gateway refuses $address" is_refused "$address"
done

if [[ $failures -gt 0 ]]; then
  echo "$failures rules failed. Do not enable agent tasks." >&2
  exit 1
fi
echo 'All rules hold.'
