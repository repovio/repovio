#!/bin/sh
set -eu

# Refuse to initialize an empty cluster over a volume containing an older cluster.
for version_file in /var/lib/postgresql/PG_VERSION \
  /var/lib/postgresql/data/PG_VERSION /var/lib/postgresql/*/docker/PG_VERSION; do
  if [ -f "$version_file" ] && [ "$version_file" != "$PGDATA/PG_VERSION" ]; then
    echo "Incompatible PostgreSQL data directory: ${version_file%/PG_VERSION}." \
      'Restore into a separate volume; see' \
      'https://github.com/repovio/repovio/blob/main/docs/postgresql-19-upgrade.md' >&2
    exit 1
  fi
done

exec /usr/local/bin/docker-entrypoint.sh "$@"
