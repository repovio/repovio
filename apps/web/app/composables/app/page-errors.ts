import {
  computed,
  onScopeDispose,
  ref,
  shallowReactive,
  toValue,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue';

/** One independently loaded part of a page that can fail. */
export interface PageErrorSource {
  /** Whether the latest attempt to load this part failed. */
  failed: MaybeRefOrGetter<boolean>;
  /** Short localized name of the part. */
  label: MaybeRefOrGetter<string>;
  /** Localized text that explains the failure better than the name of the part, for example missing access. */
  message?: MaybeRefOrGetter<string | undefined>;
  /** Load the part again. Parts loaded by the same function are retried once. */
  retry?: () => unknown;
}

/** Failed parts of one page, combined into a single message. */
export interface PageErrorScope {
  canRetry: ComputedRef<boolean>;
  labels: ComputedRef<string[]>;
  message: ComputedRef<string | undefined>;
  register: (sources: readonly PageErrorSource[]) => () => void;
  retry: () => Promise<void>;
  retrying: Ref<boolean>;
}

/**
 * Create an empty list of page parts.
 * @returns The failed parts with one shared retry.
 */
export function createPageErrorScope(): PageErrorScope {
  const registrations = shallowReactive(new Map<symbol, readonly PageErrorSource[]>());
  const retrying = ref(false);
  const retriedSources = ref<ReadonlySet<PageErrorSource>>(new Set());
  // Parts that are loading again stay listed, so that the message does not disappear and return.
  const failures = computed(
    /** Collects the failed parts of all components in the order of their registration. */ () =>
      [...registrations.values()]
        .flat()
        .filter(
          /** Keeps parts that failed or are loaded again. */ (source) =>
            toValue(source.failed) || retriedSources.value.has(source),
        ),
  );
  const labels = computed(
    /** Names every failed part once. */ () => [
      ...new Set(failures.value.map(/** Reads the name of a part. */ (source) => toValue(source.label))),
    ],
  );
  const message = computed(
    /** Uses the explanation of a part only when nothing else failed. */ () => {
      const [failure, ...others] = failures.value;
      return failure && others.length === 0 ? toValue(failure.message) : undefined;
    },
  );
  const canRetry = computed(
    /** Offers the retry when it can load at least one part again. */ () =>
      failures.value.some(/** Checks one part. */ (source) => source.retry),
  );

  /** Add the parts of one component and return the function that removes them. */
  function register(sources: readonly PageErrorSource[]): () => void {
    const key = Symbol('page-errors');
    registrations.set(key, sources);
    return /** Removes the parts again. */ () => registrations.delete(key);
  }

  /** Load all failed parts again and keep the message until every part answered. */
  async function retry(): Promise<void> {
    if (retrying.value) return;
    retrying.value = true;
    retriedSources.value = new Set(failures.value);
    const actions = new Set(failures.value.flatMap(/** Reads the retry of a part. */ (source) => source.retry ?? []));
    await Promise.allSettled([...actions].map(/** Starts one retry. */ async (action) => action()));
    retriedSources.value = new Set();
    retrying.value = false;
  }

  return { canRetry, labels, message, register, retry, retrying };
}

const pageScope = createPageErrorScope();

/** Access the failed parts of the current page. */
export function usePageErrorScope(): PageErrorScope {
  return pageScope;
}

/**
 * Report the parts that a component loads to the message of its page.
 * @param sources - Parts with their failure state, name, and retry.
 */
export function usePageErrors(sources: readonly PageErrorSource[]): void {
  onScopeDispose(pageScope.register(sources));
}
