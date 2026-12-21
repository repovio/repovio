---
'repovio': major
---

Upgrade the bundled Compose database to PostgreSQL 19. Restore an existing PostgreSQL 17 or 18 dump into a separate
PostgreSQL 19 volume before starting the new application. The entrypoint refuses to initialize an empty cluster over
an older cluster volume.
