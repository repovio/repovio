# Upgrade to PostgreSQL 19

The bundled Compose stack now uses `postgres:19-alpine`. Existing PostgreSQL 17 and 18 clusters need a logical
dump and restore into a **separate, empty volume**. The entrypoint rejects older cluster layouts. Keep the old
configuration, volume, and backup until the recovery window ends.

1. In the previous release directory, stop application and external writers. Dump and record verification counts
   using the [backup procedure for the previous release](../apps/website/content/en/docs/next/postgresql-18-upgrade.md#stop-writers-and-back-up-postgresql-17).
   The same commands work on PostgreSQL 18. Retain the exact old volume name and the original `.env`.
2. In the new release directory, retain the database credentials, `TOKEN_ENCRYPTION_KEY`, and `AUTH_JWT_SECRET`. Set
   `REPOVIO_POSTGRES_VOLUME` in `.env` to a new name. Create the volume and start only PostgreSQL. Restore the dump
   using the external-volume override:

   ```sh
   export REPOVIO_POSTGRES_VOLUME=repovio-postgresql19-upgrade
   backup=/absolute/path/to/repovio-postgresql.dump
   docker volume create "$REPOVIO_POSTGRES_VOLUME"
   docker compose -f compose.yml -f compose.upgrade.yml up --detach --wait postgres
   docker compose -f compose.yml -f compose.upgrade.yml exec -T postgres sh -ec \
     'pg_restore --exit-on-error --no-owner --no-privileges --username "$POSTGRES_USER" --dbname "$POSTGRES_DB"' < "$backup"
   ```

3. Before allowing writes, check the server is on PostgreSQL 19 and uses `/var/lib/postgresql/19/docker`. Compare the
   restored data with the baseline, restart PostgreSQL, and verify persistence. Then run the application migrations and
   start the application:

   ```sh
   docker compose -f compose.yml -f compose.upgrade.yml run --rm migrate
   docker compose -f compose.yml -f compose.upgrade.yml up --detach --wait api web
   ```

Rehearse with disposable volumes. `pnpm test:postgres-upgrade` verifies fresh initialization, restoration from
both supported source versions, and protection against accidentally mounting an existing data volume.
Before resuming writes, you can recover by stopping the new stack and restarting the previous release with its old
volume. After writes resume, the old volume is stale; reconcile new data before falling back.
