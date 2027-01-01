import type { SetupProgress } from '@repovio/schemas';
import { computed } from 'vue';

import { useRepovioApi } from '~/composables/api/repovio-api';

/** Steps of the setup in their order. */
const conditions = ['providerAccount', 'repository', 'webhookConfigured', 'webhookReceived'] as const;

/** Share the finished steps of the first setup between its guide, the help window, and the settings. */
export function useSetupProgress() {
  const api = useRepovioApi();
  const progress = useState<SetupProgress | null>(
    'repovio.guides.setup-progress',
    /** Provides the callback of useState. */ () => null,
  );
  const failed = useState(
    'repovio.guides.setup-progress-failed',
    /** Provides the callback of useState. */ () => false,
  );

  const setupSteps = computed(
    /** Derives the current value. */ () =>
      conditions.map(/** Projects each entry. */ (key) => ({ isDone: progress.value?.[key] === true, key })),
  );
  const finishedSteps = computed(
    /** Derives the current value. */ () =>
      setupSteps.value.filter(/** Keeps matching entries. */ ({ isDone }) => isDone).length,
  );

  /** Read the progress. After a failed request, the last known progress stays. */
  async function refresh(): Promise<void> {
    try {
      progress.value = (await api.guides.setupProgress()).data;
      failed.value = false;
    } catch {
      failed.value = true;
    }
  }

  return { failed, finishedSteps, progress, refresh, setupSteps };
}
