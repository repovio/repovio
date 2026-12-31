# Tasks: Package Updates

**Input**: [plan.md](plan.md), [spec.md](spec.md)

Each task contains its code, tests, and documentation, passes its checks, and is committed and pushed on its own.

- [x] T001 Add the migrations, Prisma models, contracts, and API modules for inventories, update requests, and runner
      jobs, with Bruno requests. Check: migrations equal the originals, no schema drift, API and schema tests pass.
- [x] T002 Add the n8n workflows and runner scripts for lookup, apply, repair, AI repair, and merge. Check: script tests
      against a provider double pass.
- [x] T003 Add the **Package updates** page, approval dialogs, request details, and repository settings in 17 languages.
      Check: web unit and browser tests pass; screenshots are reviewed on desktop and mobile.
- [ ] T004 Add the handbook page in 13 languages and update the pages for repositories, tokens, and runners. Check:
      documentation checks pass.
- [ ] T005 Run feature-wide checks and a walkthrough with a real API, then add the changesets.
