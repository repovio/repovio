# Validation: Runner Assignment in Repository Settings

## Automated checks

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm --dir apps/web e2e tests/e2e/runners.spec.ts tests/e2e/repository-settings.spec.ts
```

The API integration tests need the PostgreSQL test database. The contracts are in [contracts/api.md](contracts/api.md).

## Scenarios

1. Add a Runner. The dialog asks only for a name, the list shows no Repositories, and the token dialog opens.
2. Open a Repository, then **Settings** > **Updates and automation**. Select the Runner and save.
   `GET /runner/repositories` with its token returns the Repository.
3. Select a second Runner. The same request with the first token no longer returns the Repository.
4. Clear the assignment. Neither token returns the Repository.
5. Rename a Runner with Repositories. The list still shows them.
6. Check the card in English and German at 390 and 1440 pixels, and in Arabic from right to left.
