import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { ApiClaimRunnerJobSchema } from '@repovio/schemas';

/** Read one exported workflow. */
function readWorkflow(name: string) {
  return JSON.parse(readFileSync(resolve(process.cwd(), '../../integrations/n8n', name), 'utf8')) as {
    nodes: { credentials?: unknown; id: string; name: string; parameters: { jsCode?: string; jsonBody?: string } }[];
  };
}

const workflow = readWorkflow('apply.json');
const job = {
  branchName: 'repovio/8c0f7f2e-3f0b-4a57-8a6e-0e8f0c5f2b11',
  id: '0b8e0a52-54f3-4c57-9c8b-3f6f5f7a9d10',
  leaseId: '5a0c9d1e-7b7e-4a52-a0b0-6c1d8f0e2a33',
  repositoryId: 'repository-id',
};

/** Run the script of one Code node with the supplied input and outputs of earlier nodes. */
function runCode(
  name: string,
  input: object,
  outputs: Record<string, object[]>,
  nodes = workflow.nodes,
): { json: Record<string, unknown> }[] {
  const code = nodes.find(/** Finds the matching entry. */ (node) => node.name === name)?.parameters.jsCode;
  /** Wraps values like the items of an n8n node. */
  const wrap = (items: object[]) => {
    const wrapped = items.map(/** Projects each entry. */ (json) => ({ json }));
    return { /** Returns every item. */ all: () => wrapped, /** Returns the first item. */ first: () => wrapped[0] };
  };
  // The script comes from this repository and runs in n8n without imports.
  const execute = new Function('$input', '$', code!) as (
    input: unknown,
    node: (name: string) => unknown,
  ) => { json: Record<string, unknown> }[];
  return execute(wrap([input]), /** Provides the callback of execute. */ (node) => wrap(outputs[node]!));
}

/** Prepare a claimed job for a workflow that allows one repository. */
function prepare(response: object, name = 'repository') {
  return runCode('Prepare job', response, {
    'List assigned repositories': [{ id: 'repository-id', name, owner: 'owner' }],
    Settings: [{ repositories: ['owner/repository'] }],
  });
}

describe(
  'n8n update workflow',
  /** Groups scenarios for n8n update workflow. */ () => {
    it(
      'passes a job of an allowed repository to the host',
      /** Verifies that it passes a job of an allowed repository to the host. */ () => {
        const [prepared] = prepare({ body: job, statusCode: 200 });

        expect(prepared!.json).toMatchObject({ allowed: true, jobId: job.id, repository: 'owner/repository' });
        expect(JSON.parse(Buffer.from(prepared!.json.encodedJob as string, 'base64').toString())).toEqual(job);
      },
    );

    it(
      'refuses a job of a repository outside the allowlist',
      /** Verifies that it refuses a job of a repository outside the allowlist. */ () => {
        const [prepared] = prepare({ body: job, statusCode: 200 }, 'other');

        expect(prepared!.json).toMatchObject({
          allowed: false,
          result: { errorCode: 'NOT_ALLOWED', leaseId: job.leaseId, outcome: 'FAILED' },
        });
      },
    );

    it(
      'stops without a job and rejects an unsafe job ID',
      /** Verifies that it stops without a job and rejects an unsafe job ID. */ () => {
        expect(prepare({ body: '', statusCode: 204 })).toEqual([]);
        expect(
          /** Provides the callback of expect. */ () => prepare({ body: { ...job, id: "'; id" }, statusCode: 200 }),
        ).toThrow('not valid');
      },
    );

    it(
      'reports only the known fields of a finished job',
      /** Verifies that it reports only the known fields of a finished job. */ () => {
        const outputs = { 'Prepare job': [{ leaseId: job.leaseId }] };
        const stdout = JSON.stringify({ log: 'secret', outcome: 'NO_CHANGE' });

        const [running] = runCode('Read status', { code: 0, stdout: '{"running":true}' }, outputs);
        const [finished] = runCode('Read status', { code: 0, stdout }, outputs);

        expect(running!.json).toEqual({ running: true });
        expect(JSON.parse(JSON.stringify(finished!.json))).toEqual({
          result: { leaseId: job.leaseId, outcome: 'NO_CHANGE' },
          running: false,
        });
      },
    );

    it(
      'reports nothing for an interrupted job',
      /** Verifies that it reports nothing for an interrupted job. */ () => {
        const interrupted = { code: 4, stderr: 'The job was interrupted.', stdout: '' };

        expect(/** Provides the callback of expect. */ () => runCode('Read status', interrupted, {})).toThrow(
          'interrupted',
        );
      },
    );

    it(
      'contains no credentials',
      /** Verifies that it contains no credentials. */ () => {
        expect(workflow.nodes.filter(/** Keeps matching entries. */ (node) => node.credentials)).toEqual([]);
      },
    );

    it(
      'matches the AI repair workflow, which claims only AI repairs',
      /** Verifies that it matches the AI repair workflow, which claims only AI repairs. */ () => {
        const repair = readWorkflow('ai-repair.json');
        const claim = repair.nodes.find(/** Finds the matching entry. */ ({ name }) => name === 'Claim job')!;

        expect(JSON.parse(claim.parameters.jsonBody!)).toEqual({ kinds: ['AI_REPAIR'] });
        const plain = workflow.nodes.find(/** Finds the matching entry. */ ({ name }) => name === 'Claim job')!;
        // The API accepts only a JSON object, so the workflow must not omit the body.
        expect(ApiClaimRunnerJobSchema.parse(JSON.parse(plain.parameters.jsonBody!)).kinds).not.toContain('AI_REPAIR');
        /** Removes the only node that may differ. */
        const others = (nodes: typeof repair.nodes) =>
          nodes
            .filter(/** Keeps matching entries. */ ({ name }) => name !== 'Claim job')
            .map(/** Projects each entry. */ ({ name, parameters }) => ({ name, parameters }));
        expect(others(repair.nodes)).toEqual(others(workflow.nodes));
        expect(repair.nodes.filter(/** Keeps matching entries. */ (node) => node.credentials)).toEqual([]);
      },
    );
  },
);

describe(
  'n8n agent workflow',
  /** Groups scenarios for n8n agent workflow. */ () => {
    const { nodes } = readWorkflow('agent.json');
    const repositories = [{ id: 'repository-id', name: 'repository', owner: 'owner', providerType: 'GITHUB' }];
    const outputs = {
      'List assigned repositories': repositories,
      'Prepare task': [{ leaseId: job.leaseId }],
      Settings: [{ repositories: ['owner/repository'] }],
    };

    it(
      'sends a long task in parts that fit into one command',
      /** Verifies that it sends a long task in parts that fit into one command. */ () => {
        const task = { ...job, prompt: 'ä'.repeat(150_000) };

        const items = runCode('Prepare task', { body: task, statusCode: 200 }, outputs, nodes).map(
          /** Projects each entry. */ ({ json }) => json,
        );

        expect(items.length).toBeGreaterThan(1);
        expect(
          items.every(
            /** Checks one entry. */ ({ part, parts }) => (part as string).length <= 100_000 && parts === items.length,
          ),
        ).toBe(true);
        const encoded = items.map(/** Projects each entry. */ ({ part }) => part).join('');
        expect(JSON.parse(Buffer.from(encoded, 'base64').toString())).toEqual(task);
      },
    );

    it(
      'refuses a task of a repository outside the allowlist',
      /** Verifies that it refuses a task of a repository outside the allowlist. */ () => {
        const response = { body: { ...job, repositoryId: 'other' }, statusCode: 200 };

        expect(runCode('Prepare task', response, outputs, nodes)).toEqual([
          {
            json: expect.objectContaining({
              allowed: false,
              result: expect.objectContaining({ errorCode: 'NOT_ALLOWED' }),
            }),
          },
        ]);
      },
    );

    it(
      'reports only the known fields of a finished task',
      /** Verifies that it reports only the known fields of a finished task. */ () => {
        const stdout = JSON.stringify({ log: 'secret', outcome: 'SUCCEEDED', plan: { body: 'Plan' } });

        const [finished] = runCode('Read status', { code: 0, stdout }, outputs, nodes);

        expect(JSON.parse(JSON.stringify(finished!.json))).toEqual({
          result: { leaseId: job.leaseId, outcome: 'SUCCEEDED', plan: { body: 'Plan' } },
          running: false,
        });
      },
    );

    it(
      'cancels a refused task and tries again while Repovio is not available',
      /** Verifies that it cancels a refused task and tries again while Repovio is not available. */ () => {
        /** Read the cancellation that a node derives from a status code. */
        const read = (name: string, statusCode: number) =>
          runCode(name, { statusCode }, outputs, nodes).map(/** Projects each entry. */ ({ json }) => json.cancelled);

        expect([204, 409, 503].map(/** Projects each entry. */ (status) => read('Read lease', status))).toEqual([
          [false],
          [true],
          [false],
        ]);
        expect([204, 409, 400, 503].map(/** Projects each entry. */ (status) => read('Read answer', status))).toEqual([
          [],
          [true],
          [true],
          [false],
        ]);
      },
    );

    it(
      'claims only plans and contains no credentials',
      /** Verifies that it claims only plans and contains no credentials. */ () => {
        const claim = nodes.find(/** Finds the matching entry. */ ({ name }) => name === 'Claim task')!;

        expect(JSON.parse(claim.parameters.jsonBody!)).toEqual({ kinds: ['PLAN'] });
        expect(nodes.filter(/** Keeps matching entries. */ (node) => node.credentials)).toEqual([]);
      },
    );
  },
);
