import { ApiFixture } from '../api-tokens/api-token.fixture.js';
import { AuthService } from '../auth/auth.service.js';

const settings = {
  dateTimeFormat: 'ISO',
  issueRetentionDays: 90,
  pullRequestRetentionDays: 90,
  workflowRunRetentionDays: 90,
};
const statusLabels = {
  APPROVED: 'ready',
  DONE: '',
  FAILED: '',
  IN_PROGRESS: 'working',
  IN_REVIEW: 'review',
  NEW: '',
  PLANNED: 'planned',
  REJECTED: 'rejected',
};

/** Checks the settings that control the labels of issues and pull requests. */
describe(
  'status label settings',
  /** Shares one application with isolated records per scenario. */ () => {
    let api: ApiFixture;
    let admin: string;
    let manager: string;
    let repositoryId: string;

    beforeAll(
      /** Starts the complete API. */ async () => {
        api = await ApiFixture.start();
      },
    );
    beforeEach(
      /** Signs in an administrator and a manager. */ async () => {
        await api.reset();
        repositoryId = await api.createRepository('app');
        const auth = api.app.get(AuthService);
        admin = (await auth.createSession((await api.createUser('admin', 'SYSTEM_ADMIN')).id)).accessToken;
        manager = (await auth.createSession((await api.createUser('manager', 'MANAGER', [repositoryId])).id))
          .accessToken;
      },
    );
    afterAll(
      /** Stops the API. */ async () => {
        await api.stop();
      },
    );

    it(
      'stores trimmed names and keeps them when they are omitted',
      /** Verifies both forms of the update. */ async () => {
        const payload = { ...settings, statusLabels: { ...statusLabels, APPROVED: ' ready ' } };
        expect((await api.call('PATCH /settings', admin, { payload })).json()).toMatchObject({ statusLabels });
        expect((await api.call('PATCH /settings', admin, { payload: settings })).statusCode).toBe(200);
        expect((await api.call('GET /settings', admin)).json()).toMatchObject({ statusLabels });
      },
    );

    it.each([
      ['a shared name', { APPROVED: 'Working' }],
      ['a comma', { APPROVED: 'a,b' }],
      ['a line break', { APPROVED: 'a\nb' }],
      ['a long name', { APPROVED: 'a'.repeat(51) }],
      ['an unknown status', { OTHER: 'other' }],
    ])(
      'refuses %s',
      /** Verifies the validation of label names. */ async (_, change) => {
        const payload = { ...settings, statusLabels: { ...statusLabels, ...change } };
        expect((await api.call('PATCH /settings', admin, { payload })).statusCode).toBe(400);
      },
    );

    it.each([
      ['labels', 'labelsEnabled', 'labelsEnabledAt'],
      ['merges', 'mergesEnabled', 'mergesEnabledAt'],
      ['agent tasks', 'agentTasksEnabled', 'agentTasksEnabledAt'],
    ])(
      'lets only administrators turn the %s of a repository on',
      /** Verifies the opt-in, its start time, and that other automations stay off. */ async (_, field, startField) => {
        const options = { id: repositoryId, payload: { [field]: true } };
        expect((await api.call('PATCH /repositories/:id', manager, options)).statusCode).toBe(403);
        const enabled = (await api.call('PATCH /repositories/:id', admin, options)).json<
          Record<string, string | null>
        >();
        const off = { agentTasksEnabledAt: null, labelsEnabledAt: null, mergesEnabledAt: null };
        expect(enabled).toMatchObject({ ...off, [startField]: expect.any(String) });
        // Repeating the choice keeps the start time.
        expect((await api.call('PATCH /repositories/:id', admin, options)).json()).toMatchObject({
          [startField]: enabled[startField],
        });
        const disabled = { id: repositoryId, payload: { [field]: false } };
        expect((await api.call('PATCH /repositories/:id', admin, disabled)).json()).toMatchObject(off);
      },
    );
  },
);
