# @repovio/website

## 0.4.0

### Minor Changes

- be57d57: Redesign the website and handbook around the branch graph from the logo, with the application's fonts served locally,
  navy-tinted colors, and a full navigation from 1280 px. Translate the handbook sidebar labels that showed raw page names,
  and stop rendering bookmark targets as focusable, invisible buttons.

### Patch Changes

- 7eec009: Describe the import status of workflow runs and pauses caused by provider rate limits.
- 6fe1b4a: Keep the API reference check from replacing the locked website dependencies through its temporary copy.
- cec5545: Keep the API reference search disabled until the page is interactive so early input is no longer lost.
- b178252: Wait for the release notes anchor scroll to finish before the browser scenario reloads the page.

## 0.3.1

### Patch Changes

- ba5730f: Describe how to assign a runner in the repository settings and that adding a runner needs only a name.
- 90bbf0b: Start every provider account setup from **Add provider**. The dialog now offers GitHub, GitLab, Forgejo, Gitea, GitHub
  App, and GitLab OAuth App, and the GitHub App setup includes a short guide. New accounts can be connected through OAuth
  again.
- 3ec95c6: Update Prettier to 3.10.3 and apply its formatting to the workspace.
- cdf8974: Use PostgreSQL 19 in the handbook's Compose examples and link the upgrade guide for older database volumes.

## 0.3.0

### Minor Changes

- 0c6a2cc: Explain API tokens and runners in all handbook languages.
- 3bdd3cf: Explain table groups, the extended search, guides, and a missing database migration.
- 6b7b6e3: Explain the inbox and status labels in all handbook languages.
- 5ac7b10: Explain merges after an approval, agent plans, and prompts in all handbook languages.
- 15eb0e1: Explain package updates in all handbook languages.
- 83cd688: Explain what to do when Repovio is temporarily unavailable.
- 4e5102b: Explain notification digests, Telegram, the new events, and reasons of failed deliveries.

### Patch Changes

- 6c63092: Update the node-forge resolution used by the web app and website to address security advisories.
- 6c63092: Update Nuxt and its transitive framework packages to patched versions in the web app and website.
- 1b18051: Update to Node.js 26.15.1 and pnpm 12.31.0, refresh application dependencies and Apprise, and resolve all known dependency security advisories.
- 6c63092: Update compatible frontend dependencies for the web app and website.
- 6c63092: Update Playwright, Nx, and ESLint tooling across the workspace.
- c3d2374: Update the native TypeScript compiler to 7.1.2 and typescript-eslint to 8.79.0.
- 6c63092: Use Node.js 26.13.1 and pnpm 12.21.0 for local development, CI, and container builds.

## 0.2.4

### Patch Changes

- 20fab58: Remove the unused npm CLI from production container images and update the API’s Hono and Apprise dependencies to patched versions.

## 0.2.3

### Patch Changes

- 01dd05c: Document complete app language support, right-to-left behavior, and translation maintenance in every current handbook language.
- ce1ff86: Improve release history keyboard focus, mobile touch targets, and English prose isolation in right-to-left locales.
- ce1ff86: Wait for completed release-anchor navigation before testing reload preservation.
- ce1ff86: Keep website release-history browser coverage synchronized with every canonical published version.
- ce1ff86: Publish localized release-history metadata and sitemap destinations across all website languages.
- ce1ff86: Preserve canonical release history in the isolated API-reference validation fixture.
- ce1ff86: Invalidate website build caches and run website validation when canonical application release notes change.
- ce1ff86: Add release table of contents and mobile navigation using canonical Markdown heading links.
- ce1ff86: Bundle canonical application release history in website builds with source validation.
- ce1ff86: Add a localized fourth documentation tab and public application release history.

## 0.2.2

### Patch Changes

- 71a06f7: Refresh the handbook for repository detail navigation, four-step notification channel setup, personal notifications,
  and browser-push enrollment across all supported languages. Correct monorepo documentation ownership and complete the
  API environment reference without modifying published archives.

## 0.2.1

### Patch Changes

- 3c40032: Expand the next handbook with Keycloak, Microsoft Entra ID, and Auth0 setup guides in all 13 languages, including a
  complete Keycloak Compose example and provider-specific group mapping and recovery instructions.
- 574a9cc: Display the website package version on the right side of the footer.

## 0.2.0

### Minor Changes

- 1131ce4: Replace combined handbook pages with versioned feature guides and application-aligned Overview, Operations, and
  Administration navigation. Preserve legacy page bookmarks and keep internal handbook links in the selected language.
- 1131ce4: Add a native, bilingual API reference with local search, schema details, and versioned OpenAPI downloads. Generate and
  verify API snapshots during application documentation publication without contacting a running application.
- 1131ce4: Add seven dedicated product feature pages and an overview in all 13 languages, with reusable product components,
  localized metadata, and synthetic screenshots from the stable application release.

  Add integrations and self-hosting pages that explain provider capability differences and link setup to the stable handbook.

  Add accessible desktop and mobile product navigation, active section indicators, sitemap entries, and product links in the footer.

- 1131ce4: Add the bilingual Repovio product website, versioned documentation and reproducible publication workflow.
- 1131ce4: Translate the complete website and versioned handbook into 13 languages. Share canonical locale metadata across
  routing, collections, SEO, and language controls, support Arabic and Urdu right-to-left layout, and identify English
  screenshots when localized application images are unavailable.

### Patch Changes

- 1131ce4: Remove the obsolete legacy authentication key from current application screenshot captures.
- 1131ce4: Consolidate the website and documentation into the monorepo with affected-area CI and independently versioned website images.
- 1131ce4: Preserve native API reference navigation, schema provenance, and publication recovery across all 13 website languages.
  Keep preview-only API sources unpublished and validate the reference in every locale, theme, and viewport size.
- 1131ce4: Keep API endpoint paths and method links in left-to-right order within Arabic and Urdu documentation so leading
  slashes and parameter braces remain readable.
- 1131ce4: Align Guides navigation with application destinations, expandable feature links, and an equivalent mobile menu.
- 1131ce4: Archive and hash every canonical documentation locale during release promotion. Validate all translations before
  writing the archive, preserve immutable publication content on retries, and stage every language in the publication
  workflow.
- 1131ce4: Fix vulnerable glob, minimatch, esbuild, and Zod dependency paths and replace Rollup's unsafe deepmerge dependency.
