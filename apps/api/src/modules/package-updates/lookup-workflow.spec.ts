import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { PackageInventoryDto } from './package-update.dto.js';

interface WorkflowNode {
  credentials?: unknown;
  name: string;
  parameters: { jsCode?: string };
}
interface BuildResult {
  json: { error?: string; id: string; inventory?: PackageInventoryDto; succeeded: boolean };
}

const directory = resolve(process.cwd(), '../../integrations/n8n');
const source = readFileSync(resolve(directory, 'lookup.json'), 'utf8');
const workflow = JSON.parse(source) as { nodes: WorkflowNode[] };
const report = JSON.parse(readFileSync(resolve(directory, 'fixtures/renovate-report.json'), 'utf8')) as object;

/** Run the script of one Code node with the supplied input and outputs of earlier nodes. */
function runCode(name: string, input: object[], outputs: Record<string, object[]>): unknown {
  const code = workflow.nodes.find(/** Finds the matching entry. */ (node) => node.name === name)?.parameters.jsCode;
  /** Wraps values like the items of an n8n node. */
  const wrap = (items: object[]) => {
    const wrapped = items.map(/** Projects each entry. */ (json) => ({ json }));
    return { /** Returns every item. */ all: () => wrapped, /** Returns the first item. */ first: () => wrapped[0] };
  };
  // The script comes from this repository and runs in n8n without imports.
  const execute = new Function('$input', '$', code!) as (input: unknown, node: (name: string) => unknown) => unknown;
  return execute(wrap(input), /** Provides the callback of execute. */ (node) => wrap(outputs[node]!));
}

/** Build the inventories for SSH results of one repository each. */
function build(results: object[]): BuildResult[] {
  const repositories = results.map(
    /** Projects each entry. */ (_, index) => ({ id: `id-${index}`, repository: `owner/repository-${index}` }),
  );
  return runCode('Build inventories', results, { 'Select allowed repositories': repositories }) as BuildResult[];
}

/** Build the output of a successful lookup script. */
function lookup(content: object = report): { code: number; stderr: string; stdout: string } {
  const output = {
    capturedAt: '2026-12-27T04:00:00Z',
    commitSha: 'b5ab70aeb9274603c505be0f7f0f8813ca90a7ab',
    report: content,
  };
  return { code: 0, stderr: '', stdout: `${JSON.stringify(output)}\n` };
}

describe(
  'n8n lookup workflow',
  /** Groups scenarios for n8n lookup workflow. */ () => {
    it(
      'reduces a Renovate report to a valid inventory without duplicates',
      /** Verifies that it reduces a Renovate report to a valid inventory without duplicates. */ async () => {
        const [result] = build([lookup()]);
        const inventory = result!.json.inventory!;

        const validated = PackageInventoryDto.schema.parse(inventory);

        expect(validated.updates).toContainEqual({
          currentVersion: '17',
          engineBranch: 'renovate/postgres-19.x',
          manager: 'docker-compose',
          manifest: 'compose.yml',
          newVersion: '19',
          packageName: 'postgres',
          updateType: 'major',
        });
        expect(
          new Set(validated.updates.map(/** Projects each entry. */ (update) => JSON.stringify(update))).size,
        ).toBe(validated.updates.length);
      },
    );

    it(
      'reports the configured repair rules of the repository',
      /** Verifies that it reports the configured repair rules of the repository. */ () => {
        const updateSettings = {
          'owner/other': { repairRules: ['format'] },
          'owner/repository-0': { repairRules: ['add-changeset', 'unknown', 'add-changeset'] },
        };
        const result = lookup();
        result.stdout = JSON.stringify({ ...(JSON.parse(result.stdout) as object), updateSettings });

        const [configured, unconfigured] = build([result, result]);

        expect(configured!.json.inventory!.repairRules).toEqual(['add-changeset']);
        expect(unconfigured!.json.inventory!.repairRules).toEqual([]);
      },
    );

    it(
      'ignores updates that the overview does not support',
      /** Verifies that it ignores updates that the overview does not support. */ () => {
        const update = { branchName: 'renovate/example', newVersion: '1.0.0' };
        const deps = [
          { currentValue: '1.0.0', depName: 'digest', updates: [{ ...update, updateType: 'digest' }] },
          { depName: 'unpinned', updates: [{ ...update, updateType: 'minor' }] },
          { currentValue: '0.9.0', depName: 'example', updates: [{ ...update, updateType: 'major' }] },
        ];
        const packageFiles = { npm: [{ deps, packageFile: 'package.json' }] };

        const [result] = build([lookup({ repositories: { local: { packageFiles } } })]);

        expect(result!.json.inventory!.updates).toMatchObject([{ currentVersion: '0.9.0', packageName: 'example' }]);
      },
    );

    it(
      'keeps successful repositories when another lookup fails',
      /** Verifies that it keeps successful repositories when another lookup fails. */ () => {
        const results = build([
          { code: 3, stderr: 'The repository is not on the allowlist of this host.', stdout: '' },
          { error: 'Connection refused' },
          { code: 0, stderr: '', stdout: 'not JSON' },
          lookup({ repositories: {} }),
          lookup(),
        ]);

        expect(results.map(/** Projects each entry. */ ({ json }) => json.succeeded)).toEqual([
          false,
          false,
          false,
          false,
          true,
        ]);
        expect(results[0]!.json.error).toBe('The repository is not on the allowlist of this host.');
        expect(results[1]!.json.error).toBe('Connection refused');
        expect(results[4]!.json.id).toBe('id-4');
      },
    );

    it(
      'looks up only repositories on its own allowlist',
      /** Verifies that it looks up only repositories on its own allowlist. */ () => {
        const input = [
          { id: '1', name: 'repository', owner: 'owner' },
          { id: '2', name: 'other', owner: 'owner' },
          { id: '3', name: "x'; rm -rf /;'", owner: 'owner' },
        ];
        const settings = { repositories: ['owner/repository', "owner/x'; rm -rf /;'"] };

        expect(runCode('Select allowed repositories', input, { Settings: [settings] })).toEqual([
          { json: { id: '1', repository: 'owner/repository' } },
        ]);
        expect(
          /** Provides the callback of expect. */ () =>
            runCode('Select allowed repositories', input, { Settings: [{ repositories: [] }] }),
        ).toThrow();
      },
    );

    it(
      'contains no credentials or private hosts',
      /** Verifies that it contains no credentials or private hosts. */ () => {
        expect(workflow.nodes.every(/** Checks one entry. */ (node) => node.credentials === undefined)).toBe(true);
        expect(source.match(/https?:\/\/[^/"]+/g)).toEqual(['https://repovio.example.com']);
        expect(source).not.toMatch(/repovio_(?:runner|api)_|\b\d{1,3}(?:\.\d{1,3}){3}\b/);
      },
    );
  },
);
