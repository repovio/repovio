import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const gateway = pathToFileURL(resolve(process.cwd(), '../../integrations/n8n/agent/gateway.mjs')).href;

// The gateway runs outside of the test process, because it is a plain script of the runner.
const harness = `
const { createProxy, isAllowedHost, isPublicAddress } = await import(process.argv[1]);
const server = createProxy().listen(0, '127.0.0.1', () => {
  const checks = {
    allowed: ['registry.example', 'a.packages.example', 'other.example', 'notregistry.example', '10.0.0.1', 'packages.example']
      .filter((host) => isAllowedHost(host)),
    public: ['1.1.1.1', '10.1.2.3', '172.20.0.1', '192.168.0.1', '127.0.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0',
      '224.0.0.1', '::1', '::ffff:10.0.0.1', 'fd00::1'].filter((address) => isPublicAddress(address)),
  };
  console.log(JSON.stringify({ checks, port: server.address().port }));
});`;

describe(
  'gateway of the agent',
  /** Groups scenarios for gateway of the agent. */ () => {
    let child: ReturnType<typeof spawn>;
    let directory: string;
    let started: { checks: { allowed: string[]; public: string[] }; port: number };

    beforeAll(
      /** Prepares the shared state. */ async () => {
        directory = mkdtempSync(join(tmpdir(), 'repovio-gateway-'));
        const allowlist = join(directory, 'allowlist.txt');
        writeFileSync(allowlist, '# Comment\nregistry.example # Reason\n\n.packages.example\nlocalhost\n');
        child = spawn(process.execPath, ['--input-type=module', '--eval', harness, gateway], {
          env: { ALLOWLIST: allowlist },
          stdio: ['ignore', 'pipe', 'inherit'],
        });
        const output = await new Promise<string>(
          /** Provides the callback. */ (done) =>
            child.stdout!.once('data', /** Provides the callback of once. */ (chunk: Buffer) => done(chunk.toString())),
        );
        started = JSON.parse(output) as typeof started;
      },
    );

    afterAll(
      /** Releases the shared state. */ () => {
        child.kill();
        rmSync(directory, { force: true, recursive: true });
      },
    );

    /** Send a request to the proxy and return the first line of its answer. */
    function send(request: string): Promise<string> {
      return new Promise(
        /** Provides the callback. */ (done, fail) => {
          const socket = connect(
            started.port,
            '127.0.0.1',
            /** Provides the callback of connect. */ () => socket.write(`${request}\r\nHost: x\r\n\r\n`),
          );
          socket.once(
            'data',
            /** Provides the callback of once. */ (chunk: Buffer) => {
              done(chunk.toString().split('\r\n')[0]!);
              socket.destroy();
            },
          );
          socket.once('error', fail);
        },
      );
    }

    it(
      'allows only the listed names, and subdomains only with a leading dot',
      /** Verifies that it allows only the listed names, and subdomains only with a leading dot. */ () => {
        expect(started.checks.allowed).toEqual(['registry.example', 'a.packages.example', 'packages.example']);
      },
    );

    it(
      'knows private addresses',
      /** Verifies that it knows private addresses. */ () => {
        expect(started.checks.public).toEqual(['1.1.1.1']);
      },
    );

    it.each([
      ['another host', 'CONNECT other.example:443 HTTP/1.1', '403 Forbidden'],
      ['another port', 'CONNECT registry.example:22 HTTP/1.1', '403 Forbidden'],
      ['an address', 'CONNECT 1.1.1.1:443 HTTP/1.1', '403 Forbidden'],
      ['a request without a tunnel', 'GET http://registry.example/ HTTP/1.1', '403 Forbidden'],
      ['an allowed name with a private address', 'CONNECT localhost:443 HTTP/1.1', '502 Bad Gateway'],
    ])(
      'refuses %s',
      /** Verifies that it refuses %s. */ async (_, request, status) => {
        expect(await send(request)).toBe(`HTTP/1.1 ${status}`);
      },
    );
  },
);
