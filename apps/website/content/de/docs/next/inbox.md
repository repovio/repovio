---
title: 'Inbox'
description: 'Lesen Sie Issues und Pull Requests und geben Sie sie am Computer oder Smartphone frei oder lehnen Sie sie ab.'
---

Die **Inbox** sammelt die Issues und Pull Requests Ihrer Repositories, die auf eine Entscheidung warten. Die Zahl in der
Navigation zeigt, wie viele Einträge warten.

<a id="read-and-decide"></a>

## Lesen und entscheiden

**Zu entscheiden** enthält neue Einträge, **In Arbeit** freigegebene und **Erledigt** abgeschlossene und abgelehnte. Die
Liste ist nach Repository gruppiert. Filtern Sie sie nach Typ oder Repository oder bewegen Sie sich mit den Pfeiltasten
durch die Liste.

Ein Eintrag zeigt Beschreibung, Kommentare und Verlauf. Bei einem Pull Request stehen die Branches und der
Workflow-Status zuerst. Repovio liest die Kommentare beim Anbieter, wenn Sie einen Eintrag öffnen, derzeit nur für
GitHub.

Manager des Repositorys und Systemadministratoren können entscheiden, andere Benutzer können nur lesen. API-Tokens
können nicht entscheiden. Sie können mehrere Einträge auf einmal ablehnen, geben aber jeden Eintrag einzeln frei. Mit
**Rückgängig** nehmen Sie eine Entscheidung zurück.

<a id="status"></a>

## Status

**Neu** wartet auf Ihre Entscheidung und **Freigegeben** bedeutet, dass Sie den angezeigten Inhalt freigegeben haben.
Ein Eintrag mit dem Status **Abgelehnt** bleibt beim Anbieter offen. **Erledigt** bedeutet, dass das Issue geschlossen
oder der Pull Request zusammengeführt oder geschlossen wurde.

**Geplant** bedeutet, dass der Plan eines Agenten auf Ihre Entscheidung wartet, und **In Arbeit**, dass Sie den Plan
freigegeben haben. **Fehlgeschlagen** zeigt den Grund eines fehlgeschlagenen Schritts. Beheben Sie die Ursache und
wählen Sie **Neu starten**. Ein Eintrag, der beim Anbieter wieder geöffnet wird, erhält wieder den Status **Neu**.

<a id="when-an-approval-expires"></a>

## Wann eine Freigabe erlischt

Eine Freigabe gilt nur für den Inhalt, den Sie gesehen haben. Der Eintrag erhält wieder den Status **Neu**, wenn:

- sich der Titel oder die Beschreibung eines Issues ändert,
- ein Pull Request einen neuen Commit oder einen anderen Ziel-Branch erhält,
- der Benutzer, der ihn freigegeben hat, das Repository nicht mehr verwalten kann.

Ändert sich der Inhalt, während Sie ihn lesen, lehnt Repovio Ihre Entscheidung ab und zeigt den neuen Inhalt.

<a id="what-an-approval-does"></a>

## Was eine Freigabe bewirkt

Repovio liest nur bei Ihren Anbietern und speichert die Freigabe. In GitHub-Repositories kann ein
[Runner](/docs/next/runners) darauf reagieren: Er führt freigegebene Pull Requests zusammen oder lässt [freigegebene
Issues von einem Agenten planen](/docs/next/agent-plans). Beides ist standardmäßig ausgeschaltet.

Über Pull Requests von [Paket-Updates](/docs/next/package-updates) entscheiden Sie auf der Seite des Updates. Die Inbox
verlinkt darauf.

<a id="merge-approved-pull-requests"></a>

## Freigegebene Pull Requests zusammenführen

Nach Ihrer Freigabe wartet der Runner, bis alle Prüfungen des freigegebenen Commits bestanden sind, und führt den Pull
Request dann zusammen. Er führt nie einen anderen Commit oder Ziel-Branch zusammen und kann den Schutz eines Branches
nicht umgehen.

Einen Entwurf oder einen Pull Request ohne bekannte Prüfung können Sie nicht freigeben. Schlägt eine Prüfung fehl oder
erscheint innerhalb einer Stunde keine, erhält der Eintrag den Status **Fehlgeschlagen**. Beheben Sie die Ursache und
wählen Sie **Neu starten**.

Erstellen Sie für den Runner ein Token mit der Berechtigung **Genehmigte Pull Requests zusammenführen** und folgen Sie
der englischen [Anleitung für die n8n-Workflows](https://github.com/repovio/repovio/tree/main/integrations/n8n).
Schalten Sie dann unter **Repository-Einstellungen** > **Updates und Automatisierung** die Option **Freigegebene Pull
Requests mergen** ein. Nur Freigaben ab diesem Zeitpunkt führen zu einem Merge.

<a id="show-the-status-as-labels"></a>

## Status als Labels anzeigen

Ein [Runner](/docs/next/runners) kann den Status in GitHub-Repositories als Label anzeigen. Das ist standardmäßig
ausgeschaltet. Die Labels zeigen den Status nur an: Wenn Sie sie beim Anbieter ändern, bleibt der Status in Repovio
gleich.

1. Erstellen Sie für den Runner ein Token mit der Berechtigung **Statuslabels setzen** und folgen Sie der englischen
   [Anleitung für die n8n-Workflows](https://github.com/repovio/repovio/tree/main/integrations/n8n).
2. Öffnen Sie als Systemadministrator **Repository-Einstellungen** > **Updates und Automatisierung** und schalten Sie
   **Status als Label anzeigen** ein.
3. Ändern Sie bei Bedarf die Namen der Labels unter **Einstellungen** > **System**. Ein leerer Name setzt kein Label.
   Der Runner akzeptiert nur Namen mit seinem eingestellten Präfix, standardmäßig `repovio-`.

Nur spätere Statusänderungen setzen ein Label. Nach mehreren schnellen Änderungen setzt der Runner nur den letzten
Status.
