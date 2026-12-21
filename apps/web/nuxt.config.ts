import { version as appVersion } from '../../package.json';
import { brandingDefaults, brandingFileDefaults } from './shared/branding';
import { appLocales } from './shared/locales';

/** Nuxt configuration for the Repovio single-page dashboard. */
export default defineNuxtConfig({
  compatibilityDate: '2025-05-15',
  css: ['~/assets/css/main.css'],
  devtools: { enabled: true },
  modules: ['@nuxt/ui', '@nuxtjs/i18n', '@nuxtjs/color-mode', '@pinia/nuxt', '@querry-kit/nuxt-ui', '@vite-pwa/nuxt'],
  runtimeConfig: {
    ...brandingFileDefaults,
    public: {
      ...brandingDefaults,
      apiBaseUrl: process.env.NUXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1',
      appVersion,
    },
  },
  ssr: false,
  srcDir: 'app',
  app: {
    head: {
      htmlAttrs: { class: 'h-full' },
      bodyAttrs: { class: 'h-full bg-default' },
      link: [{ rel: 'manifest', href: '/manifest.webmanifest' }],
      meta: [
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
      ],
      script: [{ src: '/oidc-handoff.js' }],
    },
  },
  colorMode: {
    fallback: 'dark',
    preference: 'dark',
  },
  icon: {
    aliases: {
      'tabler-pin-off': 'tabler:pinned-off',
    },
    collections: ['lucide', 'simple-icons', 'tabler'],
    fallbackToApi: false,
    provider: 'none',
    serverBundle: false,
    clientBundle: {
      icons: [
        'tabler:adjustments',
        'tabler:list-tree',
        'tabler:list-numbers',
        'tabler:infinity',
        'tabler:arrows-sort',
        'tabler:cancel',
        'tabler:device-desktop',
        'tabler:filter',
        'tabler:filter-2',
        'tabler:layers-intersect-2',
        'tabler:layers-union',
        'tabler:moon',
        'tabler:pin',
        'tabler:pinned-off',
        'tabler:sort-ascending',
        'tabler:sort-descending',
        'tabler:sun',
      ],
      scan: {
        globInclude: ['app/**', 'node_modules/@nuxt/ui/dist/**', 'node_modules/@querry-kit/nuxt-ui/dist/**'],
      },
    },
  },
  i18n: {
    detectBrowserLanguage: {
      cookieKey: 'repovio-locale',
      fallbackLocale: 'en',
      redirectOn: 'root',
      useCookie: true,
    },
    defaultLocale: 'en',
    locales: appLocales.map(
      /** Register catalog loading and document metadata without exposing presentation-only fields. */
      ({ code, file, name, language, dir }) => ({ code, file, name, language, dir }),
    ),
    strategy: 'no_prefix',
    vueI18n: './i18n.config.ts',
  },
  ui: {
    colorMode: true,
  },
  pwa: {
    client: {
      registerPlugin: true,
    },
    manifest: false,
    registerType: 'prompt',
    filename: 'sw.js',
    strategies: 'buildSW',
    buildSW: {
      swSrc: 'service-worker.js',
      globPatterns: ['**/*.{css,ico,js,png,svg,woff2}'],
    },
  },
});
