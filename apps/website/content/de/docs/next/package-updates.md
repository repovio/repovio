---
title: 'Paket-Updates'
description: 'Sehen Sie neue Versionen Ihrer Pakete und geben Sie sie für einen Runner frei.'
---

**Paket-Updates** zeigt neuere Versionen der Pakete in Ihren Repositories. Repovio sucht nicht selbst nach Updates und
schreibt nie bei einem Anbieter. Beides übernimmt ein [Runner](/docs/next/runners) in Ihrem eigenen Netzwerk, der jede
Verbindung selbst aufbaut.

<a id="review-updates"></a>

## Updates prüfen

Alle Benutzer sehen die Updates der zugewiesenen Repositories. Updates, die eine offene Schwachstelle beheben, sind
markiert, allerdings nur für Benutzer, die die Sicherheitswarnungen des Repositorys lesen dürfen. Repovio warnt Sie,
wenn die letzte Prüfung eines Repositorys mehr als 48 Stunden zurückliegt.

<a id="approve-updates"></a>

## Updates freigeben

Manager eines Repositorys geben genaue Versionen frei. Unterstützt werden nur GitHub-Repositories.

1. Wählen Sie die Updates in der Tabelle aus, auch aus mehreren Repositories. Die Auswahl bleibt erhalten, wenn Sie die
   Seite oder die Filter ändern.
2. Wählen Sie **Auswahl freigeben** und prüfen Sie die geplanten Pull Requests: einen für die Patch- und Minor-Updates
   jedes Repositorys und einen für jedes Major-Update.
3. Bestätigen Sie den Dialog. Schlägt ein Teil fehl, bleiben die betroffenen Updates ausgewählt.

<a id="after-the-approval"></a>

## Nach der Freigabe

1. Der Runner erstellt einen Pull Request mit genau den freigegebenen Versionen. Findet er andere Versionen, schreibt er
   nichts und das Update endet.
2. Die Workflows des Repositorys testen den Pull Request. Sind alle Prüfungen bestanden, führt der Runner Patch- und
   Minor-Updates zusammen. Ein Major-Update wartet, bis Sie den Merge bestätigen.
3. Schlägt eine Prüfung fehl, versucht der Runner jede eingerichtete Reparaturregel einmal. Hilft das nicht, zeigt das
   Update **Braucht Hilfe**. Korrigieren Sie den Pull Request selbst oder erlauben Sie eine KI-Reparatur.

Sie können ein Update jederzeit vor dem Merge abbrechen. Ein vorhandener Pull Request bleibt offen.

<a id="set-up-a-repository"></a>

## Repository einrichten

1. Das Repository benötigt einen Workflow, der für Pull Requests läuft. Ohne erfolgreiche Prüfungen führt der Runner nie
   zusammen.
2. Öffnen Sie als Systemadministrator **Repository-Einstellungen** > **Updates und Automatisierung** und schalten Sie
   **Updates für dieses Repository erlauben** ein.
3. Weisen Sie das Repository einem [Runner](/docs/next/runners) zu und folgen Sie der englischen
   [Anleitung für die n8n-Workflows](https://github.com/repovio/repovio/tree/main/integrations/n8n).

<a id="allow-an-ai-repair"></a>

## KI-Reparatur erlauben

KI ist optional und startet nie von selbst. Ein Manager kann pro Update genau einen Versuch erlauben. Eine
Coding-Sitzung erhält dann die Dateien des Pull Requests und die Protokolle der fehlgeschlagenen Prüfungen und kann nur
Dateien ändern. Danach bestätigen Sie immer den Merge.

Die Dateien und Protokolle gehen an den Modellanbieter, den Sie eingerichtet haben. Protokolle können Anweisungen
Dritter enthalten. Prüfen Sie daher die Änderungen, bevor Sie den Merge bestätigen.
