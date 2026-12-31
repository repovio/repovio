---
title: 'Agenten-Pläne'
description: 'Lassen Sie freigegebene Issues von einem Coding-Agenten planen, prüfen Sie die Pläne und ändern Sie die Prompts.'
---

Ein Agent in Ihrem eigenen Netzwerk kann einen Plan für ein freigegebenes GitHub-Issue ausarbeiten. Sie lesen den Plan
in der [Inbox](/docs/next/inbox) und entscheiden, wie es weitergeht. Das ist standardmäßig ausgeschaltet.

<a id="from-the-issue-to-the-plan"></a>

## Vom Issue zum Plan

1. Wählen Sie bei einem Issue **Freigeben und Plan erstellen**. Der Runner startet den Agenten mit dem Titel und der
   Beschreibung, die Sie freigegeben haben.
2. Der Agent arbeitet in einer isolierten Kopie des Repositorys. Der Runner prüft das Ergebnis, schreibt die geänderten
   Dateien in einen neuen Branch und veröffentlicht die Zusammenfassung als Kommentar am Issue. Der Eintrag erhält den
   Status **Geplant**.
3. Lesen Sie den Plan. Mit **Änderungen anfordern** beschreiben Sie, was sich ändern soll, und setzen denselben Chat
   fort. Jede Antwort ist eine neue Revision.
4. Wählen Sie **Plan freigeben**. Der Agent setzt den Plan noch nicht um. Das übernehmen Sie selbst, zum Beispiel auf
   dem Branch.

Wenn Sie die Freigabe zurückziehen oder sich Titel oder Beschreibung ändern, während der Agent arbeitet, stoppt der
Runner den Agenten und veröffentlicht nichts.

<a id="set-up-agent-plans"></a>

## Agenten-Pläne einrichten

1. Erstellen Sie für den Runner ein Token mit der Berechtigung **Genehmigte Issues mit einem Agenten bearbeiten** und
   folgen Sie der englischen [Anleitung für die
   n8n-Workflows](https://github.com/repovio/repovio/tree/main/integrations/n8n). Schränken Sie zuerst Workflows ein,
   die bei jedem Push starten, denn sie würden Dateien ausführen, die der Agent geschrieben hat.
2. Wählen Sie unter **Repository-Einstellungen** > **Updates und Automatisierung** im Bereich **Coding-Agent** den
   Agenten und geben Sie sein Projekt ein. Geben Sie einen Namen ein, nie einen Pfad. Der Runner legt fest, welches
   Programm und welches Verzeichnis dazu gehören.
3. Schalten Sie im selben Tab **Freigegebene Issues von einem Agenten planen lassen** ein und wählen Sie ein Zeitlimit.
   Es gilt der niedrigere Wert aus diesem Limit und dem des Runners.

<a id="change-the-prompts"></a>

## Prompts ändern

Systemadministratoren ändern die Prompts für alle Repositories unter **Einstellungen** > **Prompts** und für ein
einzelnes Repository unter **Repository-Einstellungen** > **Updates und Automatisierung**. Manager finden **Prompts für
Agenten** auf der Seite ihres Repositorys. Ein geänderter Prompt gilt nur für neue Aufgaben.

Ein Prompt kann diese Platzhalter enthalten:

| Platzhalter        | Wird ersetzt durch                                |
| ------------------ | ------------------------------------------------- |
| `{{issue.number}}` | Nummer des Issues                                 |
| `{{issue.title}}`  | Titel zum Zeitpunkt der Freigabe                  |
| `{{issue.body}}`   | Beschreibung zum Zeitpunkt der Freigabe           |
| `{{issue.url}}`    | Adresse des Issues                                |
| `{{repository}}`   | Eigentümer und Name des Repositorys               |
| `{{branch}}`       | Branch, den Repovio für das Issue gewählt hat     |
| `{{feedback}}`     | Ihr Kommentar, nur im Prompt für Änderungswünsche |

Der Prompt für einen Plan muss die Beschreibung enthalten, der für Änderungswünsche Ihren Kommentar. **Vorschau** zeigt
das Ergebnis für ein Beispiel-Issue. **Zurücksetzen** entfernt Ihre Änderung.

<a id="if-a-plan-fails"></a>

## Wenn ein Plan fehlschlägt

Der Eintrag zeigt den Grund. **Neu starten** setzt denselben Chat fort.

- Der Runner lehnt einen Schritt ab, wenn seine eigene Konfiguration das Repository oder das Projekt nicht erlaubt oder
  der Agent eine geschützte Datei wie einen Workflow geändert hat.
- Hat jemand in den Branch des Agenten gepusht, lehnen Sie den Eintrag ab, nehmen die Ablehnung zurück und geben ihn
  erneut frei. Der Agent beginnt dann auf einem neuen Branch.
- Hat der Agent kein Ergebnis geliefert, lesen Sie den Chat mit der angezeigten ID. Er lässt sich nur in Ihrem lokalen
  Netzwerk öffnen.

<a id="security"></a>

## Sicherheit

Ein Issue kann oft jeder schreiben. Repovio kennzeichnet Titel und Beschreibung als Text von Dritten, und Kommentare
gehen nie an den Agenten. Lesen Sie ein Issue vollständig, bevor Sie es freigeben.

Der Agent hat keinen Zugriff auf GitHub oder Repovio, kann aber den Schlüssel seines Modellanbieters lesen und Daten an
die erlaubten Hosts senden. Lesen Sie die geänderten Dateien, bevor Sie einen Branch verwenden.
