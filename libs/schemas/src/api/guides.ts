import { z } from 'zod';

/** Lowest role that can open the page of a guide. */
export type GuideAccess = 'MANAGER' | 'SIGNED_IN' | 'SYSTEM_ADMIN';

/** Guides whose result can be stored, with the access to their page. The web application defines their steps. */
export const guideAccess = {
  'alerts-code': 'MANAGER',
  'alerts-dependencies': 'MANAGER',
  'alerts-secrets': 'MANAGER',
  'awaiting-approval': 'SIGNED_IN',
  dashboard: 'SIGNED_IN',
  inbox: 'SIGNED_IN',
  issues: 'SIGNED_IN',
  jobs: 'SIGNED_IN',
  'needs-attention': 'SIGNED_IN',
  'notification-history': 'SYSTEM_ADMIN',
  notifications: 'SIGNED_IN',
  'package-updates': 'SIGNED_IN',
  providers: 'SYSTEM_ADMIN',
  'pull-requests': 'SIGNED_IN',
  repositories: 'SIGNED_IN',
  'repository-details': 'SIGNED_IN',
  settings: 'SIGNED_IN',
  'settings-api-tokens': 'SIGNED_IN',
  'settings-authentication': 'SYSTEM_ADMIN',
  'settings-mcp': 'SIGNED_IN',
  'settings-prompts': 'SYSTEM_ADMIN',
  'settings-runners': 'SYSTEM_ADMIN',
  'settings-system': 'SYSTEM_ADMIN',
  setup: 'SYSTEM_ADMIN',
  'update-request': 'SIGNED_IN',
  'user-groups': 'SYSTEM_ADMIN',
  users: 'SYSTEM_ADMIN',
  'workflow-runs': 'SIGNED_IN',
} as const satisfies Record<string, GuideAccess>;

/** Key of a known guide. */
export type GuideKey = keyof typeof guideAccess;

/**
 * Tell whether a role can open the page of a guide.
 *
 * @param role - Role of the signed-in user.
 * @param key - Key of the guide, which can be unknown.
 * @returns True for a known guide of the role.
 */
export function canUseGuide(role: 'MANAGER' | 'SYSTEM_ADMIN' | 'VIEWER', key: string): key is GuideKey {
  if (!Object.hasOwn(guideAccess, key)) return false;
  const access: GuideAccess = guideAccess[key as GuideKey];
  return access === 'SIGNED_IN' || role === 'SYSTEM_ADMIN' || access === role;
}

/** Results that a guide can have. */
export const userGuideStatuses = ['COMPLETED', 'SKIPPED'] as const;

/** Largest number that the database stores as version. */
const maximumVersion = 2_147_483_647;

const statusSchema = z.enum(userGuideStatuses);
const versionSchema = z.int().min(1).max(maximumVersion);

/** Result of a guide that the current user finished or skipped. */
export const ApiGuideStateSchema = z.strictObject({
  key: z.string().meta({ example: 'dashboard' }),
  status: statusSchema,
  version: versionSchema.meta({ description: 'Highest version of the guide that the user played.' }),
});

/** Guides of the current user. */
export const ApiGuidesSchema = z.strictObject({
  autoStart: z.boolean().meta({ description: 'Whether guides start by themselves on the first visit of a page.' }),
  states: z.array(ApiGuideStateSchema).meta({ description: 'Guides that the user finished or skipped.' }),
});

/** Result of playing a guide. */
export const ApiSaveGuideStateSchema = z.strictObject({ status: statusSchema, version: versionSchema });

/** Preference of the current user for the automatic start. */
export const ApiUpdateGuidesSchema = z.strictObject({ autoStart: z.boolean() });

/** Finished steps of the first setup. It never contains a secret. */
export const ApiSetupProgressSchema = z.strictObject({
  providerAccount: z.boolean().meta({ description: 'At least one enabled provider account exists.' }),
  repository: z.boolean().meta({ description: 'At least one enabled repository exists.' }),
  webhookConfigured: z.boolean().meta({
    description: 'At least one enabled repository has its own webhook, one of its organization, or the GitHub App.',
  }),
  webhookReceived: z.boolean().meta({
    description: 'At least one enabled repository received a webhook delivery or uses the GitHub App.',
  }),
  targetRepositoryId: z.uuid().nullable().meta({ description: 'Enabled repository whose webhook is the next step.' }),
});

/** Result of a guide of one user. */
export type GuideState = z.infer<typeof ApiGuideStateSchema>;
/** Guides of one user. */
export type Guides = z.infer<typeof ApiGuidesSchema>;
/** Finished steps of the first setup. */
export type SetupProgress = z.infer<typeof ApiSetupProgressSchema>;
