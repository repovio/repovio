import type { CommandPaletteItem } from '#ui/types';
import { computed, nextTick } from 'vue';

import { useBranding } from '~/composables/app/branding';
import { useGuideHelp } from '~/composables/app/guide-help';
import { useSetupGuide } from '~/composables/app/guides';
import { useLocales } from '~/composables/app/locales';
import { addDialogName } from '~/composables/app/query-dialog';
import { useShortcuts } from '~/composables/app/shortcuts';
import { useSignOut } from '~/composables/app/sign-out';
import { useThemes } from '~/composables/app/themes';
import { useAuthStore } from '~/store/auth';
import { waitForDialog } from '~/util/guide-targets';

/** Share command-palette visibility between the global modal and navbar trigger. */
export function useCommandPalette() {
  const open = useState<boolean>(
    'repovio.command-palette.open',
    /** Evaluates `false` when useState invokes this callback. */ () => false,
  );

  return {
    /** Closes close. */
    close: () => {
      open.value = false;
    },
    open,
    /** Opens the command palette with the requested initial search. */
    show: () => {
      open.value = true;
    },
  };
}

/** Prefix of the entries that choose a value of an action, for example a language. */
export const commandChoicePrefix = 'choice:';

/** Dialogs that the search opens on top of the current page. */
export interface CommandDialogs {
  provider: () => void;
  repository: () => void;
}

/**
 * Provide the actions of the search that the current user can run.
 *
 * @param dialogs - Functions that open the dialogs of the search.
 * @returns Actions with their names in the language of the user.
 */
export function useCommandActions(dialogs: CommandDialogs) {
  const { t } = useI18n();
  const auth = useAuthStore();
  const branding = useBranding();
  const { close } = useCommandPalette();
  const { startSetup } = useSetupGuide();
  const { show: showHelp } = useGuideHelp();
  const { open: shortcutsOpen } = useShortcuts();
  const { availableLocales, handleSelectLocale, isChangingLocale, locale } = useLocales();
  const { colorMode, setTheme, themes } = useThemes();
  const { signingOut, signOut } = useSignOut();

  /** Close the search before another dialog or page takes the focus. */
  function closeBefore(action: () => unknown): () => void {
    return /** Runs the action once the search is closed. */ () => {
      close();
      void nextTick(action);
    };
  }

  /** List the actions that add records. */
  function createAdministrativeActions(): CommandPaletteItem[] {
    if (auth.user?.role !== 'SYSTEM_ADMIN') return [];
    return [
      {
        description: t('guides.setup.description'),
        icon: 'i-lucide-circle-play',
        id: 'action:setup',
        label: t('guides.setup.title'),
        onSelect: closeBefore(
          /** Plays the guide once the search has left the page. */ async () => {
            await waitForDialog();
            await startSetup();
          },
        ),
      },
      {
        description: t('commandPalette.addProviderDescription'),
        icon: 'i-lucide-plug-zap',
        id: 'action:add-provider',
        // The buttons of the pages use other names, which should find the same action.
        keywords: [t('providers.add')],
        label: t('commandPalette.addProvider'),
        onSelect: closeBefore(dialogs.provider),
      },
      {
        description: t('commandPalette.addRepositoryDescription'),
        icon: 'i-lucide-git-fork',
        id: 'action:add-repository',
        keywords: [t('repositories.add')],
        label: t('commandPalette.addRepository'),
        onSelect: closeBefore(dialogs.repository),
      },
      {
        description: t('commandPalette.addChannelDescription'),
        icon: 'i-lucide-bell-plus',
        id: 'action:add-channel',
        keywords: [t('notifications.channels.add')],
        label: t('commandPalette.addChannel'),
        onSelect: closeBefore(
          /** Opens the dialog of the page. */ () =>
            navigateTo({ path: '/notifications', query: { dialog: addDialogName } }),
        ),
      },
    ];
  }

  return computed<CommandPaletteItem[]>(
    /** Lists the actions of the current user. */ () => [
      ...createAdministrativeActions(),
      {
        children: themes.value.map(
          /** Describes one color mode. */ ({ label, value }) => ({
            active: colorMode.preference === value,
            id: `${commandChoicePrefix}theme:${value}`,
            label,
            onSelect: closeBefore(/** Applies the color mode. */ () => setTheme(value)),
          }),
        ),
        icon: 'i-tabler-palette',
        id: 'action:theme',
        label: t('commandPalette.changeTheme'),
        placeholder: t('commandPalette.changeTheme'),
      },
      {
        children: availableLocales.value.map(
          /** Describes one language. */ ({ code, name }) => ({
            active: locale.value === code,
            id: `${commandChoicePrefix}language:${code}`,
            label: name,
            onSelect: closeBefore(/** Applies the language. */ () => handleSelectLocale(code)),
          }),
        ),
        disabled: isChangingLocale.value,
        icon: 'i-tabler-language',
        id: 'action:language',
        label: t('commandPalette.changeLanguage'),
        placeholder: t('commandPalette.changeLanguage'),
      },
      {
        description: t('commandPalette.showHelpDescription'),
        icon: 'i-tabler-help-circle',
        id: 'action:help',
        label: t('guides.help.title'),
        onSelect: closeBefore(showHelp),
      },
      ...(branding.value.brandDocsUrl
        ? [
            {
              icon: 'i-tabler-book-2',
              id: 'action:documentation',
              label: t('sidebar.docs'),
              onSelect: closeBefore(
                /** Opens the documentation in a new tab. */ () =>
                  navigateTo(branding.value.brandDocsUrl, { external: true, open: { target: '_blank' } }),
              ),
            },
          ]
        : []),
      {
        icon: 'i-tabler-keyboard',
        id: 'action:shortcuts',
        kbds: ['?'],
        label: t('commandPalette.showShortcuts'),
        onSelect: closeBefore(
          /** Opens the list of shortcuts. */ () => {
            shortcutsOpen.value = true;
          },
        ),
      },
      {
        disabled: signingOut.value,
        icon: 'i-tabler-logout',
        id: 'action:sign-out',
        label: t('auth.signOut'),
        loading: signingOut.value,
        /** Keeps the search open until the session ends. */
        onSelect: () => void signOut().finally(close),
      },
    ],
  );
}
