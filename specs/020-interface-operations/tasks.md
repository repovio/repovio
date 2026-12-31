# Tasks: Clear Errors, Grouped Tables, Search, Help Links, and Guides

**Input**: [plan.md](plan.md), [spec.md](spec.md)

Each task contains its code, tests, and documentation, passes its checks, and is committed and pushed on its own.

- [ ] T001 Detect missing migrations in the API, refuse dependent requests, pause background jobs, and hide database
      details in errors. Check: integration tests with a separate PostgreSQL schema pass.
- [ ] T002 Show one banner for missing migrations and one message for all loading errors of a page. Check: browser tests
      fail each request alone and together; screenshots are reviewed.
- [ ] T003 Extend the grouping API to all lists of the contract. Check: for every field, the counts add up to the total for
      an administrator and for a member of a user group.
- [ ] T004 Group all tables by further fields and up to two levels. Check: web unit and browser tests pass.
- [ ] T005 Add the missing results and actions to the search. Check: browser tests pass.
- [ ] T006 Link settings areas to the handbook. Check: a test compares every link with the headings of all languages.
- [ ] T007 Store guides per user and report the progress of the setup. Check: migration equals the original; API tests pass.
- [ ] T008 Add the guides, the help window, and the setup guide. Check: browser tests with keyboard, reduced motion, and
      360 pixels pass; screenshots are reviewed.
- [ ] T009 Update the handbook in 13 languages. Check: documentation checks pass.
- [ ] T010 Run feature-wide checks and a walkthrough with a real API, then add the changesets.
