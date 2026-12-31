---
'repovio': patch
---

Harden access checks for API list queries. Filters, sorts, selections, and cursors now use only data that the caller
can read, and delivery history queries require a system administrator. API clients can no longer query the repositories
of a provider account, provider account settings beyond ID, type, and name through a repository, or repository member
details beyond the displayed identity.
