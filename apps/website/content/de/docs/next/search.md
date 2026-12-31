---
title: 'Globale Suche'
description: 'Seiten, Aktionen, Repositories, Issues, Pull Requests und Workflow-Ausführungen finden.'
---

<a id="search-the-installation"></a>

## Durchsuchen Sie die Installation

Öffnen Sie die Suche in der App-Leiste oder drücken Sie `Ctrl+K`, `Cmd+K` oder `/`. Ohne Eingabe listet sie die Seiten und Aktionen auf, die Ihr Konto nutzen kann. Ab zwei Zeichen findet sie auch Repositories, Issues, Pull Requests und Workflow-Ausführungen, für Systemadministratoren außerdem Anbieterkonten.

- Geben Sie eine Nummer wie `264` oder `#264` ein, um die Issues und Pull Requests mit dieser Nummer zuerst zu sehen.
- Bewegen Sie sich mit den Pfeiltasten, öffnen Sie ein Ergebnis mit `Enter` und schließen Sie die Suche mit `Escape`. Workflow-Ausführungen öffnen sich beim Anbieter.
- Aktionen fügen Repositories, ein Anbieterkonto oder einen Benachrichtigungskanal hinzu, ändern den Farbmodus oder die Sprache, öffnen die Hilfe, das Handbuch oder die Tastenkürzel und melden Sie ab.

Lässt sich eine Gruppe nicht laden, bleiben die anderen Ergebnisse sichtbar. Wählen Sie in dieser Gruppe **Erneut versuchen**. Die Suche nutzt nur Daten, die Repovio bereits synchronisiert hat.

<a id="access-and-failure-states"></a>

## Zugriffs- und Fehlerzustände

Die Ressourcensuche verwendet die Repository-Berechtigungen des aktuellen Benutzers. Die Ergebnisse von Anbieterkonten
sind auf Administratoren beschränkt. Keine Ergebnisse können auf eine kurze Abfrage, keine passenden gespeicherten
Datensätze oder eine unzureichende Mitgliedschaft hinweisen. Versuchen Sie es mit einem spezifischeren Namen und
überprüfen Sie das Repository/den Job, wenn synchronisierte Daten fehlen. Der Ladevorgang wird angezeigt, während eine
Abfrage ausgeführt wird. Bei einem Anforderungsfehler wiederholen Sie die Abfrage, nachdem die API-Konnektivität
wiederhergestellt ist. Bei der Suche werden niemals Anbieter-Tokens oder Anmeldeinformationen für Benachrichtigungen
angezeigt.
