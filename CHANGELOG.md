# Changelog

## 3.2.0

### Minor Changes

- 7eec009: Show the progress of an import on the workflow runs page of a repository. Jobs, the workflow runs page, and the repository overview explain when a provider rate limit pauses synchronization and when it continues at the earliest.

## 3.1.0

### Minor Changes

- ba5730f: Assign, change, and clear the runner of a repository in the repository settings. Adding a runner now asks only for its
  name, and existing assignments stay. Fix a revoked runner keeping a repository when it was assigned at the same time.
- 90bbf0b: Start every provider account setup from **Add provider**. The dialog now offers GitHub, GitLab, Forgejo, Gitea, GitHub
  App, and GitLab OAuth App, and the GitHub App setup includes a short guide. New accounts can be connected through OAuth
  again.

### Patch Changes

- 3b14c97: Give the auto-refresh browser scenarios enough time to pause the page clock on a busy host.
- c78f4de: Keep tables in repository sections usable on short screens: the section scrolls instead of squeezing the table.
- 2700977: Run the web browser scenarios in a fixed time zone so their expected local times no longer depend on the host.
- 8419e99: Keep tables usable on small screens: summary metrics shrink first, then the whole page scrolls instead of hiding the table.
- fe6098f: Keep the first repository selection after searching in the **Add repositories** dialog. Leaving the search field no longer
  shows a validation error that moved the table and discarded the click.
- f5413b1: Wait for the webhook metadata request in the repository settings browser scenario instead of checking for it once.
- 3ec95c6: Update Prettier to 3.10.3 and apply its formatting to the workspace.
- 4bf9f4b: Update the organization webhook browser scenario to open repository settings through the repositories table link.
- cdf8974: Use PostgreSQL 19 in the handbook's Compose examples and link the upgrade guide for older database volumes.
- 4a642af: Wait for the label menu to close before the work-item filter browser scenario dismisses the filter popover.

## 3.0.0

### Major Changes

- 9e609d1: Upgrade the bundled Compose database to PostgreSQL 19. Restore an existing PostgreSQL 17 or 18 dump into a separate
  PostgreSQL 19 volume before starting the new application. The entrypoint refuses to initialize an empty cluster over
  an older cluster volume.

### Minor Changes

- 0c6a2cc: Create API tokens that let other programs read selected data through the REST API. System administrators can register
  runners and assign repositories to them; runners receive jobs only with later versions. Database conflicts now answer
  with 409 instead of 500, and browsers can change data when the web app and the API use different origins.
- 3bdd3cf: Group every list by its own fields, find issues, pull requests, and actions in the search, and learn each page with short guides. A setup guide leads administrators to the first webhook delivery. A missing database migration and parts of a page that cannot be loaded are reported once and clearly. Users without administrator rights can no longer read the delivery history of notifications.
- 4e5102b: Collect notifications in hourly or daily digests, and choose the severity from which security alerts are still sent at once. Send notifications with Telegram, subscribe to package updates, updates, and inbox entries, select events by group, and see why a delivery failed.
- 51b7142: Group Workflow Runs by status, Issues and Pull Requests by state, and Security Alerts by severity. Switch between
  pagination and infinite scrolling in each table. Update Querry-Kit and patch a high-severity Effect dependency in Prisma.
- 6b7b6e3: Add an inbox to read, approve, and reject issues and pull requests on a computer or a phone. An approval applies only to
  the content that was shown and expires when it changes. Optionally, a runner shows the status as a label in GitHub
  repositories. Descriptions and comments now support the HTML that GitHub allows, for example collapsed sections.
- 83cd688: Keep the opened page and offer to try again while Repovio is temporarily unavailable, instead of opening the sign-in page.
  Malformed identifiers in API requests are answered with status 400. When GitHub rejects one type of security alert, the
  other types are still synchronized. Failed browser notifications show the status code of the push service. The switch for
  OIDC sign-in has a name for screen readers.
- 5ac7b10: Let a runner act on approvals in GitHub repositories. It can merge exactly the approved commit after all checks have
  passed, and a coding agent can plan approved issues. Read the plan in the inbox, approve it, or request changes in the
  same chat. The inbox shows why an approval is not possible yet and why a step failed. The prompts for agents can be
  changed for all repositories or for one. Both automations are off by default.
- 15eb0e1: Show outdated packages and approve updates. A runner in your own network reports newer versions, creates pull requests
  with exactly the approved versions, and merges them after all checks have passed. Major updates and updates that an AI
  changed wait for a second confirmation. Updates are off for each repository until a system administrator turns them on,
  and Repovio itself never writes to a provider.
- 2088eb0: Search tables with Ctrl+F or Command+F and switch between pagination and infinite scrolling directly in list footers.
  Right-aligned controls sit above the results and share the breadcrumb row when space permits. Collapse list metrics
  from the breadcrumb toolbar; dashboard metrics stay visible.

### Patch Changes

- 6c63092: Update Apprise in the API image to 2.2.0.
- 6c63092: Update Querry Kit across the API and web app.
- 6c63092: Update the PWA module and asset generator. Preserve explicit update acceptance and browser push with a dedicated worker entry.
- 6c63092: Update the browser Web Push transport to web-push 4.
- d99652f: Describe how to move an installation of the predecessor to Repovio, including its database, runners, and tokens.
- 6c63092: Update the node-forge resolution used by the web app and website to address security advisories.
- 6c63092: Update Nuxt and its transitive framework packages to patched versions in the web app and website.
- d107cd6: Update the Vite 8.3 security override to 8.3.7 for the web and website builds.
- 6c63092: Update compatible API dependencies and align Fastify Multipart with the Nest platform adapter.
- 1b18051: Update to Node.js 26.15.1 and pnpm 12.31.0, refresh application dependencies and Apprise, and resolve all known dependency security advisories.
- 6c63092: Update compatible frontend dependencies for the web app and website.
- 6c63092: Update Playwright, Nx, and ESLint tooling across the workspace.
- ad67e3f: Harden access checks for API list queries. Filters, sorts, selections, and cursors now use only data that the caller
  can read, and only system administrators receive the delivery history. API clients can no longer query the repositories
  of a provider account, provider account settings beyond ID, type, and name through a repository, or repository member
  details beyond the displayed identity.
- c3d2374: Update the native TypeScript compiler to 7.1.2 and typescript-eslint to 8.79.0.
- 6c63092: Use Node.js 26.13.1 and pnpm 12.21.0 for local development, CI, and container builds.

## 2.3.4

### Patch Changes

- 20fab58: Remove the unused npm CLI from production container images and update the API’s Hono and Apprise dependencies to patched versions.

## 2.3.3

### Patch Changes

- 9eb8451: Fix GitHub repository synchronization by following Dependabot alert pagination cursors.

## 2.3.2

### Patch Changes

- 01dd05c: Make app search, status alignment, workflow table gutters, and mixed-script provider text work in right-to-left languages.
- 01dd05c: Centralize app language metadata and localize built-in interface controls.
- 99091a8: Improve Repository group-access forms with visible picker labels, responsive assignment controls, and bounded long group names.
- 99091a8: Organize Repository Settings into shareable full-width sections while preserving drafts and pending requests during tab switches.
- 99091a8: Replace the Repository quick-detail dialog with canonical detail and Settings pages, preserving legacy links.
- 99091a8: Document canonical Repository navigation and the five Settings sections in the current handbook.
- 9c89ba9: Verify automatic refresh across intervals, lifecycle transitions, repository scope, and localized compact controls.
- 9c89ba9: Unify monitoring refresh controls as accessible icon-only buttons with consistent tooltips and complete busy state.
- 9c89ba9: Add a validated browser-local refresh preference and lifecycle-aware scheduling foundation.
- 9c89ba9: Refresh active issue, pull request, and security alert tables together with their supporting summaries.
- 9c89ba9: Refresh the active dashboard and approval list automatically while preserving complete request lifetimes and period selection.
- 9c89ba9: Configure a persistent monitoring refresh interval from the global navbar in every supported application language.
- 9c89ba9: Refresh workflow monitoring automatically and serialize participating table reads across query, manual, and sync triggers.
- 99091a8: Improve Repository Workflow Filter forms with visible labels, responsive controls, and a labeled primary action.
- 99091a8: Align retention field labels and strengthen canonical Repository navigation regression coverage with complete detail fixtures.
- c666f9a: Keep channel setup actions in the modal footer with validated saves and full request loading.

  Retain the saved draft when the following table refresh fails, so retry refreshes without duplicating the channel.

- c666f9a: Use Nuxt UI Stepper for channel setup while validating every forward navigation path.
- c666f9a: Make the Delivery history toolbar link icon-only with a localized tooltip and accessible name.
- c666f9a: Explain Browser push server availability and allow retrying readiness checks from channel setup.
- c666f9a: Keep the push readiness retry control loading until passive device inspection finishes.
- c666f9a: Distinguish server push readiness from failed reads and current-device enrollment errors.
- 01dd05c: Translate the app into all website languages, preserve existing languages, and validate complete localized catalogs and assets.
- 01dd05c: Keep language controls busy, recover failed translation downloads accessibly, and preserve locale preferences and keyboard focus.
- 7349aae: Organize webhook setup before saved configurations with responsive dialog scrolling.
- 7349aae: Preview canonical organization webhook callbacks before saving local configuration.
- 7349aae: Show copyable organization webhook URLs before saving and isolate setup request state.
- 01dd05c: Verify all app languages in authentication, accessible selectors, role-scoped navigation, and localized dialogs.
- 99091a8: Prevent long Repository breadcrumb labels from overlapping page actions.
- 7349aae: Move provider account row actions into an accessible three-dot menu.
- 7349aae: Preserve GitLab OAuth conversion, retry, and pending protection through provider account menus.
- 99091a8: Shorten Repository alert navigation and simplify the General Settings presentation with full-width retention inputs.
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
- 99091a8: Make Repository membership forms readable at narrow widths while preserving user discovery and role controls.

## 2.3.1

### Patch Changes

- 779265e: paginate named browser notification recipients.
- 1466da6: Show the pointer cursor on enabled application buttons while preserving disabled and loading control styles.
- 71a06f7: Refresh the handbook for repository detail navigation, four-step notification channel setup, personal notifications,
  and browser-push enrollment across all supported languages. Correct monorepo documentation ownership and complete the
  API environment reference without modifying published archives.
- 779265e: show names in notification summaries.
- 19dada5: Hide invalid final timing for active Workflow Runs in dashboard and history tables, including stale cached responses.
- 19dada5: Clear stale completion and final duration whenever queued or running Workflow Runs are synchronized.
- 19dada5: Return unavailable final timing for previously stored active Workflow Runs before their next synchronization.
- 19dada5: Prevent active Forgejo Workflow Runs from receiving a completion date or final duration. Reject invalid run timestamps.
- 19dada5: Validate Workflow Run timing independently at persistence and response boundaries. Preserve valid terminal and zero durations, and hide stale active timing from Gitea and GitLab.
- 779265e: use names in membership identities.
- d96d3a8: Merge User Group search, sorting, and creation controls into the breadcrumb toolbar.
- 779265e: normalize user identity names.
- 63191f0: Open notification channels directly from one Notifications navigation link, including search and collapsed or mobile navigation.
- 63191f0: Keep administrative notification delivery history accessible through the channel toolbar while preserving personal notifications in the navbar popover.
- 779265e: identify account actions by personal names.
- 779265e: verify user name fallback workflows.
- ee08ac4: Show a read-only callback URL in the organization webhook setup form, with guidance before saving and copying after creation or selection.
- ee08ac4: Complete the organization webhook callback guidance in every supported application locale.
- 5f568b0: Use the three-line Tabler menu-2 icon for the sidebar menu button.
- 779265e: search users by personal names.
- 779265e: show names in user selectors.
- 779265e: show safe delivery requester identities.
- 779265e: expose safe notification recipient names.
- d96d3a8: Move security alert path and date criteria into the shared filtering popover without changing alert query constraints.
- d96d3a8: Move Issue and Pull Request label and updated-date controls into the filtering popover, preserving query semantics.
- 19dada5: Derive Workflow Run duration only from valid start and completion timestamps, preventing sentinel start dates from producing excessive terminal durations.
- 19dada5: Add regression coverage for localized terminal Workflow Run timing and active-to-terminal refreshes.
- d96d3a8: Label updated-date filter boundaries and verify compact toolbars across screen sizes, languages, and keyboard interactions.

## 2.3.0

### Minor Changes

- bc2cd70: Consolidate notification toolbars, guide channel setup through four steps, and add private recent notifications to the
  navbar. Repair browser-push enrollment, account cleanup, expired-device outcomes, and durable recipient attribution.

  Apply the additive notification-attempt migrations before starting the updated API. Existing unattributed attempts stay
  outside personal history; administrative delivery history remains available to System Administrators.

- cc6ecd8: Add administrator-owned organization and GitLab group webhook configuration with encrypted, write-only signing secrets, immutable namespaces, safe configuration APIs, and an additive database migration.
- cc6ecd8: Accept signed organization and GitLab group webhook deliveries, including subgroup namespaces, and schedule read-only synchronization for matching tracked repositories. Persist receipts and queue work atomically, deduplicate repeated deliveries, and preserve existing repository and GitHub App ingress.
- cc6ecd8: Add localized organization/group webhook management and automatic repository inheritance with a blue Organization badge. Preserve repository secrets as fallback and display the most specific GitLab group configuration. Repository webhook metadata now includes its effective source and organization configuration; strict API clients must accept the additional fields.
- 046f210: Add Repository detail pages with six-section navigation, scoped activity and security views, and consistent accessible table-row navigation and hover feedback.

### Patch Changes

- b2d2390: Add reusable authenticated PWA browser fixtures and explicit cache-boundary assertions.
- b2d2390: Verify service-worker caches exclude protected responses across local sign-out and account switching.
- b2d2390: Verify uncached dynamic responses fail offline and recover through fresh network requests.
- b2d2390: Ensure denied PWA authorization fixtures contain no private record data and assert the response body boundary.
- b2d2390: Start disposable PWA integration web servers from the current build to avoid stale asset metadata across rebuilds.
- b2d2390: Cover production sign-in, deep-link reloads, and denied repository navigation without custom installation APIs.
- b2d2390: Cover repeated service-worker releases, explicit acceptance across tabs, and recoverable registration failures.
- b2d2390: Verify installation identity remains stable across runtime branding configurations.
- b2d2390: Add opt-in PWA verification against disposable local API accounts and repository permissions.
- b2d2390: Isolate production service-worker tests and restore worker bytes after every scenario.
- b2d2390: Announce PWA update status and activation failures to assistive technology, with regression coverage for loading and retry.
- cd5a0c4: Document workflow lifecycle visibility, provider limitations, and the additive migration rollout.
- d9cb3c6: Update Scalar API reference to 1.2.35 to include the HTML content-type fix for API documentation rendering.
- cd5a0c4: Persist provider-confirmed workflow lifecycle state independently of historical run outcomes with an additive migration.
- cd5a0c4: Read explicit workflow lifecycle metadata from GitHub and Gitea and repository CI availability from Forgejo and GitLab.
- cd5a0c4: Reconcile workflow lifecycle before processing runs and suppress new notifications for confirmed inactive workflows.
- cd5a0c4: Exclude removed and disabled workflows from current attention, approval, and active-run lists and counters.
- cd5a0c4: Expose projectable workflow lifecycle state and check time consistently in API, dashboard, MCP, and OpenAPI contracts.
- cd5a0c4: Show localized lifecycle badges and accessible check-time tooltips in retained workflow-run history.

## 2.2.0

### Minor Changes

- 6882997: Allow system administrators to permanently remove tracked repositories and their local history, with synchronization
  conflict protection and confirmation in English and German. Preserve provider resources and notification scope.

### Patch Changes

- 293676b: Keep localized alert troubleshooting consistent with the canonical GitHub App permission reference.
- 6882997: Complete repository deletion guidance and matching section anchors in every supported handbook language.
- 293676b: Fix Dependabot read permissions in GitHub App installation tokens and add readable synchronization warnings with provider-specific troubleshooting details.
- 0d77674: Document legacy and modern MCP protocol compatibility in every supported handbook language.
- 0d77674: Restore MCP compatibility with Codex clients using protocol revision 2025-06-18 while preserving modern 2026-07-28
  requests, per-request bearer authentication, and read-only tool access.
- 3c40032: Expand the next handbook with Keycloak, Microsoft Entra ID, and Auth0 setup guides in all 13 languages, including a
  complete Keycloak Compose example and provider-specific group mapping and recovery instructions.
- 574a9cc: Display the website package version on the right side of the footer.

## 2.1.0

### Minor Changes

- a385804: Import verified OIDC profile pictures as a separately stored fallback while preserving custom avatars and exposing the displayed image source.
- 992f2dc: Convert and reauthorize GitLab connections in place with protected identity binding and actionable OAuth status.
- 992f2dc: Persist encrypted GitLab OAuth refresh tokens and renew expiring credentials with database-serialized rotation.

### Patch Changes

- 1131ce4: Remove the obsolete legacy authentication key from current application screenshot captures.
- 4cb0998: Fix CI formatting for agent tooling and exclude generated Graphify output from formatting checks.
- 992f2dc: Keep interrupted GitLab OAuth response bodies retryable without exposing credentials or provider payloads.
- 992f2dc: Show reauthorization failures even when the provider page retains an earlier OAuth success notice.
- 1131ce4: Consolidate the website and documentation into the monorepo with affected-area CI and independently versioned website images.
- 93bdb29: Update NestJS core from 12.3.2 to 12.3.3 and retain the compatible common package update.
- 93bdb29: Update the NestJS Socket.IO platform adapter from 12.3.2 to 12.3.3 with compatible core and common packages.
- 93bdb29: Update NestJS WebSockets to 12.3.3 alongside the matching core, common, and Socket.IO adapter packages.
- a385804: Align settings navigation, user actions, account labels, and the provider approval notice with the shared page layout.
- 4cb0998: Share the Graphify graph through Git and rebuild it from staged sources before commits, with a union merge driver and
  local runtime data.
- a385804: Confirm destructive actions with accessible Nuxt UI dialogs, pending protection, and retryable errors.
- 93bdb29: Wait for committed documentation navigation before opening the mobile menu in website regression checks.

## 2.0.0

### Major Changes

- d42791a: Use PostgreSQL 18 and mount its volume at /var/lib/postgresql. Existing PostgreSQL 17 installations must follow the documented backup and restore procedure into a separate volume before using the new Compose configuration.
- 5da0384: Rename the product, packages, runtime configuration and container images to Repovio. Existing deployments must update
  product-prefixed environment variables, explicitly select their existing PostgreSQL volume and sign in again. Move public
  documentation to the bilingual, versioned Repovio website.

### Minor Changes

- 999df5d: Add user group administration, searchable member selection, and repository group assignment controls in English and German.
- ac6b7ca: Add GitHub App configuration, credential rotation, installation discovery and connection controls to provider
  administration, including connection status, editable account names, and localized loading and error states.
- ac6b7ca: Add optional administrator-configured GitHub App connections with encrypted credentials, automatically renewed read-only
  installation tokens, central signed webhooks, and installation lifecycle handling. Existing PAT and OAuth connections
  remain supported.
- 999df5d: Add local user groups and additive repository grants with current, query-scoped permission resolution.
- 999df5d: Add local account creation and administrative password resets to user management, including session invalidation.
- 8c146a6: Export the installed API contract deterministically for a versioned, bilingual documentation reference without starting
  network listeners, database connections, background jobs, or provider requests.
- 97c6f42: Add validated runtime theme and branding settings with public metadata and private mounted asset support.
- 97c6f42: Serve PWA installation metadata from runtime branding and document Docker environment and mounted asset configuration.
- 97c6f42: Apply runtime branding and theme settings to sign-in, navigation, browser metadata, typography, and optional links.

### Patch Changes

- 8ae7aa9: Add persistent theme and language selectors to the sign-in and first-administrator setup pages.
- ae53e7a: Replace authentication-page preference menus with a cycling theme button and a language select with local flags.
- 5da0384: Add the Branch R logo, outlined wordmarks, monochrome variants, regenerated application icons, and the Indigo/Mint palette.
- eb1be63: Centralize the user and operations handbook in the documentation repository and update upgrade guidance links.
- d42791a: Update Swagger, OpenID Connect, Vue typechecking, and the GitHub App token action. Align Fastify versions to preserve cookie plugin types and offline OpenAPI builds.

  Preserve notification form reactivity with explicit refs for the updated Vue template typechecker.

- d42791a: Replace vulnerable glob and minimatch versions and remove deepmerge from runtime and build consumers in favor of prototype-safe merging.
- 4593ebe: Run guideline and shared-script checks in CI and invalidate lint caches when tooling changes.
- 32aae75: Add decorative local SVG flags beside language names in the language selector.
- 4593ebe: Apply deterministic Vue formatting while preserving compiled template behavior.
- 4593ebe: Apply documentation and Vue layout checks to the newly merged GitHub App integration.
- 6a5a15f: Make page and table toolbars wrap on mobile devices, with full-width search fields, larger touch targets, and responsive navigation and filter popovers.

  Restore focus to Query Kit toolbar triggers after Escape and update browser assertions for current wordmark assets and repository fixtures.

- 6c2d5af: Migrate the Nest API to Fastify and share Zod contracts with the frontend, including validation for all forms.
- 4593ebe: Document repository-wide coding standards and contributor verification commands.
- 93a9f47: Allow all three development targets to run concurrently so the schema watcher and API do not block the web application.
- 4593ebe: Check documentation coverage across handwritten sources, tests, and configuration.
- 66b17aa: Combine global search and the command palette into one navbar entry for resource search, navigation, and actions.

## 1.0.1

### Patch Changes

- dcf3b82: Align the dependency graph with the newly published VueUse-compatible Querry libraries. Scope legacy documentation-tool security overrides to their actual parent packages so modern application peers retain supported versions.

## 1.0.0

### Major Changes

- b864610: Update stable dependencies and security fixes, and move development, CI, and application images to Node.js 26 LTS. Application container runtimes use Node.js 26; published library and VS Code host compatibility is preserved. TypeScript 7 builds use the TypeScript 6 compatibility API for lint and test tooling.

  Refresh compatible transitive security fixes without forcing incompatible Minimatch or Glob major versions into their upstream consumers.

## 0.8.2

### Patch Changes

- c25de60: Update compatible npm dependencies, remediate transitive security advisories, and restore the shared CI lint check.
- 6e2cef6: Hide stale workflow approval requests after their pull request is closed or merged.
- 80fc8fd: Add optional OpenID Connect sign-in with PKCE, group-based roles, and a secure browser session handoff.

## 0.8.1

### Patch Changes

- 4393654: Persist long-running workflow durations without integer overflow and restore notification channel table loading.

## 0.8.0

### Minor Changes

- 8063e88: Track read-only dependency, code scanning, and secret scanning alerts across supported providers.

## 0.7.1

### Patch Changes

- eaa4dfe: Expand workflow-run tables to fill the available page width.

## 0.7.0

### Minor Changes

- 958b7b7: Add configurable global and repository retention for closed issues and pull requests.
- 1dfc8bb: Preview workflow notification rules and show distinct provider synchronization failures.

### Patch Changes

- 0cb6e37: Reconcile every active workflow run during repository synchronization and mark provider-missing runs as unknown.
- 0d7bd35: Prevent wide workflow-run tables from collapsing at narrow viewport widths and expand focused browser accessibility
  coverage.
- e38c427: Update supported tooling, frontend, and API dependencies while preserving compatibility pins.

## 0.6.0

### Minor Changes

- d8c532f: Add permission-aware repository detail pages with synchronization freshness, recent activity, and provider links.

### Patch Changes

- 2f2ecfc: Persist the Jobs table page size alongside the existing per-table filters and pagination preferences.

## 0.5.4

### Patch Changes

- be872b4: Refine the dashboard and sidebar with notification subitems, live attention badges, and a subtle update indicator.

## 0.5.3

### Patch Changes

- b6705ee: Document API functions and methods with complete TSDoc, enforce documentation coverage during linting, and clarify avatar downloads, synchronization, and notification delivery with focused helper methods.
- b1abd14: Reconcile legacy branch-scoped workflow runs with pull requests and hide completed change requests from Needs Attention.

## 0.5.2

### Patch Changes

- 7366fd4: Prevent excessive backtracking while validating notification email addresses.

## 0.5.1

### Patch Changes

- 999cbe1: Fix API startup by providing repository workflow filters to the notifications module.

## 0.5.0

### Minor Changes

- e087053: Replace repository-scoped notification rules with global channels that directly subscribe to workflow, pull-request,
  and issue lifecycle events, including optional repository and workflow filters and multi-user browser push.

### Patch Changes

- d200ec8: Make dashboard KPI cards keyboard-accessible links to the relevant filtered overview and update the Querry Kit
  packages.
- 8696ddf: Add a localized keyboard-shortcuts dialog to the user menu and share global shortcut definitions with their handlers.

## 0.4.1

### Patch Changes

- 0a600a5: Keep the repository webhook status column out of API field projections.

## 0.4.0

### Minor Changes

- 1119e3f: Move webhook callback URLs, encrypted secrets, and delivery status from provider accounts to individual repositories.
  Existing provider-account webhook configurations are removed during migration and must be recreated per repository.

## 0.3.0

### Minor Changes

- 2709d76: Add routed notification channel, rule, and delivery-history management with guided Apprise transports and optional
  native browser push.

### Patch Changes

- 7bcfeb8: Add installable PWA support with generated application icons, online-only caching, and a localized update prompt.
- f005d74: Bundle all web application icons into the client build and disable runtime icon CDN requests.

## 0.2.9

### Patch Changes

- e46a414: Keep the provider webhook status column from being requested as a persisted provider-account field.

## 0.2.8

### Patch Changes

- ac08969: Add secure provider webhook setup controls and refresh open workflow tables after synchronized data changes.

## 0.2.7

### Patch Changes

- 652b7ac: Refresh failed workflow runs, preserve synchronization cursors, and fully paginate provider results so resolved
  failures leave Needs attention reliably.
- 90d79c4: Expand the VitePress user guide and add Repovio branding to the documentation landing page.

## 0.2.6

### Patch Changes

- b03e7ba: Add pull-request tracking with workflow status and provider approval visibility.
- b03e7ba: Add permission-aware read-only issue synchronization, filtering, summaries, and detail views.
- 42c2077: Split every Prisma model and enum into its own schema file.
- 17fd0e0: Add a permission-aware repository synchronization jobs console and group the sidebar navigation.

## 0.2.5

### Patch Changes

- b082487: Add the Repovio logo and favicon, and recognize Changesets release tags in the update check.

## 0.2.4

### Patch Changes

- 27e9cce: Show workflow names alongside run titles in workflow-run tables.
- 6841b37: Resolve GitHub pull-request workflow failures whose Action payload omits the associated pull request.

## 0.2.3

### Patch Changes

- f29c7f9: Queue an initial workflow synchronization for newly tracked repositories and add a manual workflow retrieval action.

## 0.2.2

### Patch Changes

- 67cd92f: Move API and web container health checks into their Docker images.

## 0.2.1

### Patch Changes

- a06a9b1: Fix the release deployment workflow so it can publish API and web images to GitHub Container Registry.

## 0.2.0

### Minor Changes

- 572d86c: Add a permission-aware command palette for navigation, resource search, and existing creation workflows.
- a963004: Add permission-aware workflow health metrics, repository health ranking, an accessible status distribution, and a
  more readable dashboard trend visualization.
- 36676e2: Add OAuth and personal-access-token provider account setup, improve the administration experience, and add browser-backed form validation.
- 81f01bd: Standardize authenticated pages on a shared full-page toolbar and breadcrumb layout, add dismissible introductory
  banners with per-user persistence, and let users restore hidden introductions from settings.
- e7b83bd: Move repository configuration into a deep-linkable dialog and add tooltips to table row actions.
- 1e361be: Search permission-aware provider accounts, repositories, workflow runs, and navigation from one responsive global search.
- b987d7a: Use one permission-aware navigation definition for workflow-run sidebar children and global search destinations.
- 77c6690: Add an authorized, server-paginated needs-attention workflow-run view and limit the matching dashboard preview to the
  15 newest failures.
- b987d7a: Promote repositories to permission-aware top-level navigation with assigned read-only views for non-administrators.
- bd68d4e: Promote repositories to canonical top-level routes while preserving redirects from legacy administration URLs.
- f7a0a58: Add a production Docker Compose stack with PostgreSQL, Prisma migrations, API and web readiness checks, and release smoke-test support.
- 41de66b: Add permission-aware read-only MCP access with user-managed bearer tokens and operational workflow tools.
- 142e936: Replace transport-specific notification channels with encrypted Apprise URLs.

### Patch Changes

- 5c9f126: Rename the visible application branding to Repovio and point users to the renamed GitHub repository.
- c57496a: Retry failed notification deliveries with bounded exponential backoff and persisted attempt history.
- 4fd5744: Upgrade Changesets CLI and release action together with the v3 workflow inputs.
- bc0c144: Encrypt provider credentials through a dedicated AES-GCM service.
- beec73e: Add browser coverage for sign-in redirects, role-aware navigation, and dashboard states.
- 2ef790f: Add an authorized dashboard summary of workflows whose latest terminal run failed.
- d55047c: Add the workflow dashboard with latest runs, failures, and trend charts.
- 73fa065: Keep Dependabot major updates separate from grouped minor and patch updates.
- fde99ab: Refresh compatible workspace dependencies while preserving the supported TypeScript and Node.js versions.
- 4c2440d: Publish the project documentation as a validated VitePress site on GitHub Pages.
- b7e29d0: Add repository-scoped notification channel persistence and API configuration endpoints.
- 2f8fe30: Add recorded GitHub, GitLab, and Forgejo adapter and webhook fixtures to the API test suite.
- fc51c72: Add provider-backed repository discovery and a multi-stage repository administration dialog.
- bb5ff57: Add repository workflow configuration and a filterable workflow-runs history view.
- fd919aa: Show the all-time workflow runtime on the dashboard, including repository-scoped retention history.
- 3f0cc3a: Align workflow administration tables with the compact tenant layout and persistent right-pinned actions.
- 340c866: Update Querry Kit Nuxt UI and use its shared toolbar for administration tables and workflow runs.
- 982a60c: Add read-only GitHub Actions repository and workflow run adapter support.
- 65378d6: Add read-only Forgejo Actions adapter support with version capability errors.
- 5e78f7e: Align the web dashboard layout with the Machine Admin application.
- 3bae2c8: Refresh renamed repository metadata automatically during synchronization and manually from repository details.
- 8721285: Simplify workflow run tables, show workflow-run counts for repositories, support searchable multi-repository
  selection, show loading feedback for API-backed actions, and add a live global API status bar with provider
  synchronization progress.
  Add administrative global settings for workflow-run retention and a shared selectable 24-hour date/time format.
  Only show a failing workflow when its newest provider run in the same repository is still failed.
  Show approval-gated workflows in a highlighted dashboard card and a searchable detail page with read-only provider
  and pull-request links.
- 2976195: Debounce webhook synchronization through a durable queue, honor provider rate limits, and use a 30-minute fallback
  polling interval.
- 5142879: Track provider workflows separately from their runs and limit needs-attention failures to stable execution contexts.
- aa0c348: Replace usable environment-template secrets with intentionally invalid placeholders.
- fbaa20e: Add authorized success and error workflow-run trends for requested UTC time ranges.
- 519077f: Validate email, Gotify, and ntfy channel configuration and encrypt write-only notification credentials.
- 7e5368d: Add Node 24 production Dockerfiles for the API and web applications.
- 02ee3ed: Expose notification delivery history only to authorized repository managers and system administrators.
- f357232: Fix API development startup by providing authorization dependencies to the MCP token controller.
- 5142879: Generate release changelogs from pending Changesets.
- 4432f70: Resolve known vulnerabilities in transitive API and web dependencies.
- 08e7319: Add uploadable, cropped user avatars and repository member avatar groups.
- 8119ca9: Add scheduled incremental provider synchronization with bounded retries.
- 0743cf2: Add CodeQL security analysis for application source and GitHub Actions workflows.
- 3434800: Document all Repovio API environment variables and their validation constraints.
- c92a3e7: Report database and persisted provider synchronization status from the health endpoint.
- 725a9f7: Make full workspace validation exclude the recursive root project and always run API tests in test mode.
- 0ddc7d8: Exclude superseded workflow runs from approval queues, active dashboard counts, and provider refreshes.
- bffe8ef: Add the web sign-in form and authenticated application layout.
- 4249a2b: Fix Forgejo Actions synchronization by mapping the native workflow-run response, preserving pull-request context and
  approval state, and bounding incremental pagination.
- bde0b96: Add read-only Gitea Actions synchronization, signed webhook handling, and self-hosted provider account setup.
- 39e655c: Enforce and verify repository membership restrictions for every dashboard aggregate.
- 0b5f5e2: Add a typed web API client with bearer authentication and browser timezone headers.
- 5391163: Redesign provider-account administration with Query Kit tables, verified credentials, optional base URLs, and aligned navigation controls.
- 7601f67: Ensure pull-request test workflows fetch Changesets' local main reference.
- dfa70d2: Add global and repository-specific workflow run retention cleanup.
- 59ecec0: Add read-only GitLab project and pipeline adapter support.
- 7ed78a7: Deliver pending notifications through SMTP email, Gotify, and ntfy channel adapters.
- 28beb6d: Group workspace dependency updates so Dependabot retains a consistent pnpm lockfile.
- a07af96: Verify current Forgejo webhook signatures and delivery IDs while retaining Gitea compatibility.
- c2366d8: Create idempotent notification delivery records for matching workflow runs.
- de1d8b3: Add notification channel, rule, and delivery history screens.
- e507643: Add an authorized dashboard endpoint for the ten newest workflow runs.
- c3cb555: Package the API Prisma client, migrations, and production dependencies in the Docker image.
- b6110a1: Add system administrator provider-account management endpoints.
- bdc6c61: Add provider account administration screens.
- b3a50c7: Add repository, provider, and duration filters to workflow-run tables.
- 5f6ffac: Add a route-aware Query Kit table adapter that preserves local column metadata.
- ff21f49: Evaluate matching enabled notification rules whenever a terminal workflow run is persisted.
- 64af0ae: Clear obsolete change-request workflow failures after closure or successful validation on the merge target.
- c1f7134: Restore Changesets action compatibility with the pinned v2 CLI.
- ff526f6: Add persisted web authentication state, current-user refresh, and global route guards.
- b37d9b2: Verify current GitLab HMAC webhook signing tokens and preserve their delivery IDs for idempotency.
- c58f0b0: Prevent repository-scoped data access without a membership and validate workflow-run authorization against PostgreSQL.
- d67d592: Add workflow-run query, dashboard, and retention indexes.
- 6bdfe81: Add system administrator repository tracking configuration endpoints.
- 39c7e0f: Add repository tracking administration screens.
- c233ea8: Resolve security vulnerabilities in transitive Vite, esbuild, and smol-toml dependencies.
- 4f9cab5: Harden remote avatar downloads and refresh compatible dependencies.
- 5d48bde: Add guided first-run administrator setup, password management, and secure local password recovery.
- 911920e: Accept verified GitHub, GitLab, and Forgejo webhooks for idempotent targeted workflow synchronization.
- 338a6e5: Expand the web interface with Spanish, French, Italian, Dutch, Polish, and Portuguese translations and persistent locale selection.
- d5c5278: Define the read-only provider adapter contract.
- 6c20836: Strengthen unit-test coverage for workflow status normalization, retention policies, and credential integrity.
- e07ce7f: Centralize provider workflow status normalization while retaining raw statuses.
- cd6187e: Include safe workflow, repository, and provider context in dashboard run DTOs.
- a1021b5: Add safe API DTOs and ability-aware resource mappings.
- e511268: Show dashboard workflow successes and errors as responsive stacked bars.
- e8ce290: Keep full-page toolbars fixed below the application header while the page content scrolls independently, and let the
  dashboard use the complete available panel width.
- 206e383: Add authorized paginated, searchable, filterable, and sortable workflow-run queries.
- 35c5017: Align repository and user administration with the full-page Query Kit table layout and server-side resource queries.
- dae3cf1: Configure reviewed Dependabot updates for workspace dependencies and GitHub Actions.
- 9aeeea1: Document production deployment, reverse-proxy TLS, upgrade, backup, restore, and rollback procedures.
- 1e74fa9: Split settings into focused tabs and let users manage their personal names and login username.
- 5cc8b26: Present dismissible introductions as compact toolbars on full-page table views.
- 4b08d43: Improve the web interface structure with modular dashboard and repository components and enforce readable Vue formatting.
- 17a4cae: Add typed web API resource contracts and Query Kit endpoint wrappers.
- 30ec96c: Document manual signed webhook setup for GitHub, GitLab, and Forgejo.
- e525e8c: Add repository-scoped workflow notification rules with outcome and channel selection.
- e8ce290: Update Querry Kit Nuxt UI to version 3.3.1.
- 5d86933: Add system administrator user management endpoints.
- 0bab987: Add system user administration screens.
- d5bf0b7: Align the awaiting-approval workflow view with the full-page workflow-run table layout.
- 2c1dc3f: Verify idempotent workflow-run persistence for repeated provider synchronization.
- 4b1c711: Localize web administration and notification screens in English and German.
- c578682: Add the Nuxt 4 dashboard application foundation with UI, state, i18n, and Query Kit dependencies.

All notable changes to Repovio are documented in this file by Changesets.
