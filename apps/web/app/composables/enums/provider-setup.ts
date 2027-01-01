import { providerTypes, type ProviderType } from '~/types/api/resources';

import { useProviderType } from './provider-type';

/** Ways to add a provider account: one for each provider and two that use an application at the provider. */
export const providerSetups = [...providerTypes, 'GITHUB_APP', 'GITLAB_OAUTH_APP'] as const;

/** One way to add a provider account. */
export type ProviderSetup = (typeof providerSetups)[number];

/** Return the provider that a setup connects. */
export function getSetupProviderType(setup: ProviderSetup): ProviderType {
  if (setup === 'GITHUB_APP') return 'GITHUB';
  return setup === 'GITLAB_OAUTH_APP' ? 'GITLAB' : setup;
}

/** Resolve localized names and provider logos for the setups. */
export function useProviderSetup() {
  const { t } = useI18n();
  const { getIcon: getProviderIcon, getLabel: getProviderLabel } = useProviderType();

  /** Return the logo of the provider that a setup connects. */
  function getIcon(setup: ProviderSetup): string | undefined {
    return getProviderIcon(getSetupProviderType(setup));
  }

  /** Return the localized name of a setup. */
  function getLabel(setup: ProviderSetup): string {
    if (setup === 'GITHUB_APP') return t('githubApp.title');
    return setup === 'GITLAB_OAUTH_APP' ? t('providers.gitlabOAuthApp') : getProviderLabel(setup);
  }

  return { getIcon, getLabel };
}
