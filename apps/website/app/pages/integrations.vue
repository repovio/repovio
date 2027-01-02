<template>
  <div>
    <ProductHero :title="t('product_integrations')" :description="t('product_integrationsDescription')" />
    <section class="border-t border-default py-16 sm:py-20">
      <div class="page-width grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <div>
          <h2 class="section-title">
            {{ t('product_providers') }}
          </h2>
          <UButton
            class="mt-6"
            color="neutral"
            variant="outline"
            :to="localePath(docPath(stableDocVersion, 'provider-accounts'))"
          >
            {{ t('provider-accounts') }}
          </UButton>
        </div>
        <dl class="divide-y divide-default">
          <div
            v-for="provider in providers"
            :key="provider.name"
            class="grid gap-x-8 gap-y-2 py-6 first:pt-0 last:pb-0 sm:grid-cols-[8rem_minmax(0,1fr)]"
          >
            <dt class="text-xl font-semibold text-highlighted">
              {{ provider.name }}
            </dt>
            <dd class="leading-7 text-toned">
              {{ t(provider.description) }}
            </dd>
          </div>
        </dl>
      </div>
    </section>
    <section class="border-t border-default py-16 sm:py-20">
      <div class="page-width grid gap-12 lg:grid-cols-2">
        <article>
          <h2 class="section-title">
            {{ t('product_channels') }}
          </h2>
          <p class="mt-4 max-w-xl leading-7 text-toned">
            {{ t('featureNotificationsText') }}
          </p>
          <UButton class="mt-6" color="neutral" variant="outline" :to="localePath('/features/notifications')">
            {{ t('featureNotificationsTitle') }}
          </UButton>
        </article>
        <article>
          <h2 class="section-title">
            {{ t('featureMcpTitle') }}
          </h2>
          <p class="mt-4 max-w-xl leading-7 text-toned">
            {{ t('product_details_mcp_limit') }}
          </p>
          <UButton class="mt-6" color="neutral" variant="outline" :to="localePath('/features/mcp')">
            {{ t('mcp') }}
          </UButton>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { docPath, stableDocVersion } from '#shared/docs';
import ProductHero from '~/components/modules/product/hero.vue';
import { useProductSeo } from '~/composables/app/product-seo';
const { t } = useI18n();
const localePath = useLocalePath();
const providers = [
  { name: 'GitHub', description: 'product_github' },
  { name: 'GitLab', description: 'product_gitlab' },
  { name: 'Forgejo', description: 'product_forgejo' },
  { name: 'Gitea', description: 'product_forgejo' },
];
useProductSeo(
  /** Return `t('product_integrations')` when invoked. */ () => t('product_integrations'),
  /** Return `t('product_integrationsDescription')` when invoked. */ () => t('product_integrationsDescription'),
);
</script>
