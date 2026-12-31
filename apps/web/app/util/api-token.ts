import type { ApiTokenPermission } from '~/types/api/resources';

/** Permissions that only a token of a runner can have. */
export const runnerPermissions: ApiTokenPermission[] = [
  'runner:packages',
  'runner:labels',
  'runner:merge',
  'runner:agent',
];

/**
 * List the read permissions that a user can give to a token.
 *
 * `packages:read` is missing because no route accepts it yet.
 *
 * @param role - Role of the signed-in user.
 * @returns Permissions within the rights of the role.
 */
export function readPermissions(role: string | undefined): ApiTokenPermission[] {
  const permissions: ApiTokenPermission[] = ['repositories:read', 'work-items:read', 'workflow-runs:read'];
  return role === 'MANAGER' || role === 'SYSTEM_ADMIN' ? [...permissions, 'security-alerts:read'] : permissions;
}
