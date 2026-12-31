// The only way between the isolated agent and other networks.
//
// Port 3128: HTTPS proxy for the hosts in allowlist.txt. It never connects to a private address, also when the name of an
//            allowed host resolves to one.
// Port 3000: forwards to OpenChamber, which shows the chats of OpenCode.
import { lookup } from 'node:dns/promises';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { BlockList, connect, createServer as createTcpServer, isIP } from 'node:net';

const allowlist = readFileSync(process.env.ALLOWLIST ?? new URL('allowlist.txt', import.meta.url), 'utf8')
  .split('\n')
  .map(/** Projects each entry. */ (line) => line.replace(/#.*/, '').trim().toLowerCase())
  .filter(Boolean);

const blocked = new BlockList();
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
])
  blocked.addSubnet(address, prefix, 'ipv4');

/** Accept only public IPv4 addresses. IPv6 could contain the address of a local network in many forms. */
export function isPublicAddress(address) {
  return isIP(address) === 4 && !blocked.check(address, 'ipv4');
}

/** Check a name against the allowlist. IP addresses are never allowed. */
export function isAllowedHost(host, hosts = allowlist) {
  return (
    isIP(host) === 0 &&
    hosts.some(
      /** Checks one entry. */ (entry) => (entry.startsWith('.') ? `.${host}`.endsWith(entry) : host === entry),
    )
  );
}

/** Connect both directions, and close both when one side ends or fails. */
function pipe(first, second) {
  for (const [from, to] of [
    [first, second],
    [second, first],
  ]) {
    from.on('error', /** Provides the callback of on. */ () => to.destroy());
    from.on('close', /** Provides the callback of on. */ () => to.destroy());
    from.pipe(to);
  }
}

/** Open the tunnel of a CONNECT request, or refuse it. */
async function openTunnel(request, socket, head) {
  socket.on('error', /** Provides the callback of on. */ () => socket.destroy());
  /** Answer without opening a tunnel. */
  const refuse = (status) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
  const [, host, port] = /^([a-z0-9.-]+):(\d+)$/i.exec(request.url ?? '') ?? [];
  if (port !== '443' || !isAllowedHost(host.toLowerCase())) {
    console.log(`Refused ${String(request.url).slice(0, 200)}`);
    return refuse('403 Forbidden');
  }
  const addresses = await lookup(host, { all: true, family: 4 }).catch(/** Handles the failure. */ () => []);
  // Connect to the checked address, so that a second lookup cannot return another one.
  if (addresses.length === 0 || !addresses.every(/** Checks one entry. */ ({ address }) => isPublicAddress(address)))
    return refuse('502 Bad Gateway');
  const target = connect(443, addresses[0].address);
  target.once('error', /** Provides the callback of once. */ () => refuse('502 Bad Gateway'));
  target.once(
    'connect',
    /** Provides the callback of once. */ () => {
      target.removeAllListeners('error');
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length > 0) target.write(head);
      pipe(socket, target);
    },
  );
}

/** Start the proxy. Requests without a tunnel are refused. */
export function createProxy() {
  return createServer(/** Provides the callback of createServer. */ (_, response) => response.writeHead(403).end()).on(
    'connect',
    openTunnel,
  );
}

if (process.argv[1] === import.meta.filename) {
  createProxy().listen(3128);
  createTcpServer(
    /** Provides the callback of createTcpServer. */ (socket) => pipe(socket, connect(3000, 'openchamber')),
  ).listen(3000);
  console.log(`Allowed hosts: ${allowlist.join(', ')}`);
}
