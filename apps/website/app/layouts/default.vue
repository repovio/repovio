<template>
  <div class="min-h-screen">
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-default focus:p-4">
      {{ t('skipContent') }}
    </a>
    <header class="sticky top-0 z-40 border-b border-default bg-default/90 backdrop-blur-xl">
      <div class="page-width flex h-(--site-header-height) items-center gap-2 sm:gap-6">
        <BrandMark />
        <ProductNavigation :links="links" />
        <div class="ms-auto flex items-center gap-1 sm:gap-2">
          <UButton
            icon="i-lucide-search"
            color="neutral"
            variant="ghost"
            data-testid="docs-search-open"
            :aria-label="t('searchLabel')"
            :disabled="!hydrated"
            @click="searchOpen = true"
          />
          <ModeSwitch />
          <LanguageSwitch />
          <UButton
            v-if="safeUrl(config.brandRepositoryUrl)"
            icon="i-lucide-github"
            color="neutral"
            variant="ghost"
            target="_blank"
            aria-label="GitHub"
            class="hidden sm:flex"
            :to="safeUrl(config.brandRepositoryUrl)"
          />
          <UButton
            class="ms-2 hidden whitespace-nowrap xl:inline-flex"
            :to="localePath(docPath(stableDocVersion, 'installation'))"
          >
            {{ t('getStarted') }}
          </UButton>
          <UButton
            icon="i-lucide-menu"
            color="neutral"
            variant="ghost"
            class="xl:hidden"
            data-testid="mobile-navigation-open"
            :aria-label="t('navigation')"
            :disabled="!hydrated"
            @click="menuOpen = true"
          />
        </div>
      </div>
    </header>
    <main id="main">
      <slot />
    </main>
    <footer class="border-t border-default bg-muted py-14">
      <div class="page-width">
        <div class="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <div>
            <BrandMark />
            <p class="mt-4 max-w-xs text-sm leading-6 text-muted">
              {{ t('footerLine') }}
            </p>
          </div>
          <div class="grid grid-cols-2 gap-x-6 gap-y-8 text-sm wrap-break-word hyphens-auto sm:grid-cols-4">
            <ul class="space-y-3">
              <li>
                <NuxtLink class="text-muted hover:text-highlighted" :to="localePath('/features')">
                  {{ t('features') }}
                </NuxtLink>
              </li>
              <li>
                <NuxtLink class="text-muted hover:text-highlighted" :to="localePath('/integrations')">
                  {{ t('product_integrations') }}
                </NuxtLink>
              </li>
              <li>
                <NuxtLink class="text-muted hover:text-highlighted" :to="localePath('/self-hosting')">
                  {{ t('product_selfHosting') }}
                </NuxtLink>
              </li>
            </ul>
            <ul class="space-y-3">
              <li>
                <NuxtLink
                  class="text-muted hover:text-highlighted"
                  :to="localePath(docPath(stableDocVersion, 'installation'))"
                >
                  {{ t('getStarted') }}
                </NuxtLink>
              </li>
              <li v-if="docsLink">
                <NuxtLink class="text-muted hover:text-highlighted" :to="docsLink">
                  {{ t('docs') }}
                </NuxtLink>
              </li>
              <li>
                <a
                  href="https://github.com/repovio/repovio"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-muted hover:text-highlighted"
                >
                  {{ t('websiteSource') }}
                </a>
              </li>
            </ul>
            <ul class="space-y-3">
              <li v-if="safeUrl(config.brandRepositoryUrl)">
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-muted hover:text-highlighted"
                  :href="safeUrl(config.brandRepositoryUrl)"
                >
                  {{ t('sourceCode') }}
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/repovio/repovio/security/advisories/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-muted hover:text-highlighted"
                >
                  {{ t('security') }}
                </a>
              </li>
              <li>
                <a
                  href="https://buymeacoffee.com/tobiaswaelde"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-muted hover:text-highlighted"
                >
                  {{ t('support') }}
                </a>
              </li>
            </ul>
            <ul class="space-y-3">
              <li>
                <NuxtLink class="text-muted hover:text-highlighted" :to="localePath('/imprint')">
                  {{ t('imprint') }}
                </NuxtLink>
              </li>
              <li>
                <NuxtLink class="text-muted hover:text-highlighted" :to="localePath('/privacy-policy')">
                  {{ t('privacyPolicy') }}
                </NuxtLink>
              </li>
            </ul>
          </div>
        </div>
        <div
          class="mt-10 flex flex-col gap-3 border-t border-default pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            {{ t('builtWith') }}
            <a href="https://tobiaswaelde.com" class="ms-3 text-muted hover:text-highlighted">
              <span>{{ t('createdBy') }} Tobias Wälde</span>
            </a>
            <a
              v-if="safeUrl(config.brandProductUrl)"
              class="ms-3 text-muted hover:text-highlighted"
              :href="safeUrl(config.brandProductUrl)"
            >
              {{ config.brandName }}
            </a>
          </div>
          <span class="shrink-0 self-end whitespace-nowrap sm:self-auto" data-testid="website-version">
            v{{ appConfig.version }}
          </span>
        </div>
      </div>
    </footer>
    <DocsSearch v-model:open="searchOpen" />
    <UModal v-model:open="menuOpen" :title="t('navigation')" :ui="{ body: 'max-h-[75dvh] overflow-y-auto' }">
      <template #body>
        <MobileProductNavigation :links="links" @navigate="menuOpen = false" />
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import { docPath, stableDocVersion } from '#shared/docs';
import MobileProductNavigation from '~/components/modules/product/mobile-navigation.vue';
import ProductNavigation from '~/components/modules/product/navigation.vue';
const { t } = useI18n();
const localePath = useLocalePath();
const config = useRuntimeConfig().public;
const appConfig = useAppConfig();
const searchOpen = ref(false);
const hydrated = ref(false);
onMounted(
  /** Enable browser-dependent navigation and theme controls after hydration. */ () => {
    hydrated.value = true;
  },
);
const menuOpen = ref(false);
const route = useRoute();
const docsLink = computed(
  /** Return `config.brandDocsUrl === '/docs/overview' ? localePath(docPath(stableDocVersion)) : safeUrl(config.brandDocsUrl)` when invoked. */ () =>
    config.brandDocsUrl === '/docs/overview' ? localePath(docPath(stableDocVersion)) : safeUrl(config.brandDocsUrl),
);
const links = computed(
  /** Return `[ { label: t('product_integrations'), to: localePath('/integrations') }, { label: t('product_selfHosting'), to: localePath('/self-hosting') ` when invoked. */ () =>
    [
      { label: t('product_integrations'), to: localePath('/integrations') },
      { label: t('product_selfHosting'), to: localePath('/self-hosting') },
      { label: t('docs'), to: docsLink.value },
    ].filter(/** Keep entries matching `link.to`. */ (link) => link.to),
);
watch(
  /** Return `route.fullPath` when invoked. */ () => route.fullPath,
  /** Return `(menuOpen.value = false)` when invoked. */ () => (menuOpen.value = false),
);
/** Define shortcut behavior. */
function shortcut(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.altKey) return;
  const editable =
    event.target instanceof Element &&
    event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
  if (
    ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') ||
    (!editable && !event.ctrlKey && !event.metaKey && event.key === '/')
  ) {
    event.preventDefault();
    searchOpen.value = true;
  }
}
onMounted(
  /** Return `window.addEventListener('keydown', shortcut)` when invoked. */ () =>
    window.addEventListener('keydown', shortcut),
);
onBeforeUnmount(
  /** Return `window.removeEventListener('keydown', shortcut)` when invoked. */ () =>
    window.removeEventListener('keydown', shortcut),
);
</script>
