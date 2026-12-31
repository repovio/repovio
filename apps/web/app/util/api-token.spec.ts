import { describe, expect, it } from 'vitest';

import { readPermissions } from './api-token';

describe('readPermissions', /** Groups scenarios for readPermissions. */ () => {
  it('offers security alerts only to managers and administrators', /** Verifies the permissions of each role. */ () => {
    expect(readPermissions('MANAGER')).toContain('security-alerts:read');
    expect(readPermissions('SYSTEM_ADMIN')).toContain('security-alerts:read');
    for (const role of ['VIEWER', undefined])
      expect(readPermissions(role)).toEqual(['repositories:read', 'work-items:read', 'workflow-runs:read']);
  });
});
