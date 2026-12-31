import { brandingDefaults } from '../../shared/branding';

/**
 * Page and section of the handbook for each area of the application.
 *
 * This is the only place with addresses of the handbook. The unit test compares every entry with its sections.
 */
export const docsLinks = {
  aiRepair: 'package-updates#allow-an-ai-repair',
  apiTokens: 'api-tokens#create-a-token',
  automation: 'inbox#merge-approved-pull-requests',
  avatar: 'avatar#choose-an-image',
  browserPush: 'browser-push#enable-or-disable-this-device',
  codingAgent: 'agent-plans#set-up-agent-plans',
  databaseUpdate: 'deployment#database-update-missing',
  githubApp: 'github-app#register-app',
  guides: 'help#guides',
  mcpAdministration: 'mcp#token-administration',
  mcpTokens: 'mcp#create-an-access-token',
  members: 'repositories#retention-filters-and-memberships',
  notificationChannels: 'notifications#create-a-destination',
  packageUpdates: 'package-updates#set-up-a-repository',
  password: 'password#change-a-password',
  profile: 'profile#edit-a-local-profile',
  prompts: 'agent-plans#change-the-prompts',
  providerAccounts: 'provider-accounts#connect-a-provider',
  providerOauth: 'provider-oauth#register-oauth-applications',
  repository: 'repositories#repository-settings-sections',
  runners: 'runners#add-a-runner',
  singleSignOn: 'authentication#openid-connect-single-sign-on',
  statusLabels: 'inbox#show-the-status-as-labels',
  systemSettings: 'settings-system#retention-defaults',
  userGroups: 'users#local-access-groups',
  users: 'users#review-accounts',
  webhook: 'provider-webhooks#configure-a-repository-webhook',
  workflowFilters: 'repositories#retention-filters-and-memberships',
} as const;

/** Languages of the handbook besides English, which has no prefix in its addresses. */
export const translatedDocsLocales = [
  'ar',
  'bn',
  'de',
  'es',
  'fr',
  'hi',
  'id',
  'ja',
  'pt-BR',
  'ru',
  'ur',
  'zh-CN',
] as const;

/** Area of the application with its own section in the handbook. */
export type DocsArea = keyof typeof docsLinks;

/**
 * Build the address of the section that describes an area.
 *
 * @param area - Area of the application.
 * @param documentation - Address of the documentation of this installation, empty without one.
 * @param locale - Language of the interface.
 * @returns The section in the language of the user, the own documentation of the installation, or nothing.
 */
export function docsUrl(area: DocsArea, documentation: string, locale: string): string | undefined {
  // Another documentation does not contain these sections.
  if (documentation !== brandingDefaults.brandDocsUrl) return documentation || undefined;
  const language = translatedDocsLocales.find(
    /** Uses English for languages without a handbook. */ (code) => code === locale,
  );
  return new URL(`${language ? `/${language}` : ''}/docs/${docsLinks[area]}`, documentation).href;
}
