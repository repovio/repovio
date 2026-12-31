import type { ApiTokenPermission } from '@repovio/schemas';

import type { AppAbility } from '../../casl/types.js';
import type { AuthProvider, UserRole } from '../../generated/prisma/client.js';

/** Restricted access of one request that was authenticated with an API token. */
export interface ApiTokenAccess {
  /** The only ability that may be used for the request. */
  ability: AppAbility;
  /** Permitted repositories that the owner of the token manages. */
  managedRepositoryIds: string[];
  permissions: ApiTokenPermission[];
  repositoryIds: string[];
  runnerId: string | null;
}

/** Defines the authenticated user contract shared by its consumers. */ export interface AuthenticatedUser {
  /** Present only for API tokens. The role is then reduced to Viewer. */
  apiToken?: ApiTokenAccess;
  authProvider: AuthProvider;
  avatarSource?: 'LOCAL' | 'OIDC' | null;
  avatarUpdatedAt?: Date | null;
  firstName?: string | null;
  id: string;
  lastName?: string | null;
  role: UserRole;
  username: string;
}

/** Defines the auth result contract shared by its consumers. */ export interface AuthResult {
  accessToken: string;
  user: AuthenticatedUser;
}
