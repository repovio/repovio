import { type GroupedList, groupFields } from '@repovio/schemas';
import { expect, it, vi } from 'vitest';

import messages from '../../../i18n/locales/en.json';
import { useGroupLabels } from './group-labels';

/** Read a translation and reject a missing one. */
function translate(key: string): string {
  const message = key
    .split('.')
    .reduce<unknown>(
      /** Opens one level. */ (level, part) => (level as Record<string, unknown> | undefined)?.[part],
      messages,
    );
  if (typeof message !== 'string') throw new Error(`Missing translation: ${key}`);
  return message;
}
vi.stubGlobal('useI18n', /** Provides the English texts. */ () => ({ t: translate }));

const values: Record<string, string[]> = {
  authProvider: ['LOCAL', 'OIDC'],
  deliveryMode: ['IMMEDIATE', 'HOURLY', 'DAILY'],
  kind: ['EVENT', 'TEST'],
  providerType: ['GITHUB', 'GITLAB', 'FORGEJO', 'GITEA'],
  role: ['SYSTEM_ADMIN', 'MANAGER', 'VIEWER'],
  severity: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO', 'UNKNOWN'],
  state: ['OPEN'],
  status: ['FAILED'],
  updateType: ['MAJOR', 'MINOR', 'PATCH'],
  workflowStatus: ['PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'CANCELLED', 'UNKNOWN'],
};

it(
  'names every field of every list',
  /** Verifies the fields of the contract. */ () => {
    const { fieldLabel } = useGroupLabels();
    for (const fields of Object.values(groupFields))
      for (const field of fields) expect(fieldLabel(field)).not.toBe(field);
  },
);

it(
  'names the values of every list',
  /** Verifies the values of the contract. */ () => {
    const { valueLabel } = useGroupLabels();
    for (const [list, fields] of Object.entries(groupFields) as [GroupedList, readonly string[]][])
      for (const field of fields)
        for (const value of values[field] ?? []) expect(valueLabel(list, field, value)).not.toBe(value);
    expect(valueLabel('jobs/repository-sync', 'status', null)).toBe('Idle');
    expect(valueLabel('issues', 'milestone', null)).toBe('No value');
    expect(valueLabel('issues', 'milestone', 'v1')).toBe('v1');
    expect(valueLabel('issues', 'repositoryId', 'id', 'team/app')).toBe('team/app');
    expect(valueLabel('users', 'enabled', true)).toBe('Yes');
  },
);
