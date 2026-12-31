---
'repovio': minor
---

Create API tokens that let other programs read selected data through the REST API. System administrators can register
runners and assign repositories to them; runners receive jobs only with later versions. Database conflicts now answer
with 409 instead of 500, and browsers can change data when the web app and the API use different origins.
