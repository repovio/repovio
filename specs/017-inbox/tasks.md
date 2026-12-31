# Tasks: Inbox for Issues and Pull Requests

**Input**: [plan.md](plan.md), [spec.md](spec.md)

Each task contains its code, tests, and documentation, passes its checks, and is committed and pushed on its own.

- [x] T001 Add the migrations, Prisma models, contracts, and API modules for the inbox, the label settings, and the label
      tasks, with Bruno requests. Check: migrations equal the originals, no schema drift, API and schema tests pass.
- [x] T002 Add the n8n workflow and runner script for labels. Check: script tests against a provider double pass.
- [x] T003 Add the **Inbox** page, its navigation entry, and the settings in 17 languages. Check: web unit and browser
      tests pass; screenshots are reviewed on desktop and mobile.
- [ ] T004 Add the handbook page in 13 languages and update the pages for settings, tokens, and runners. Check:
      documentation checks pass.
- [ ] T005 Run feature-wide checks and a walkthrough with a real API, then add the changesets.
