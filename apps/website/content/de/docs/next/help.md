---
title: 'Hilfe und Guides'
description: 'Kurze Guides auf den Seiten von Repovio abspielen und das erste Repository einrichten.'
---

<a id="open-the-help"></a>

## Hilfe öffnen

Öffnen Sie das Benutzermenü und wählen Sie **Hilfe**. Die [Einstellungen](/docs/next/settings) und die [Suche](/docs/next/search) enthalten denselben Eintrag. Sie sehen nur Guides für Seiten, die Ihre Rolle öffnen kann.

<a id="guides"></a>

## Guide abspielen

Wählen Sie in der Hilfe einen Guide. Repovio öffnet die passende Seite, hebt die wichtigsten Funktionen hervor und erklärt sie. Ein Guide ändert nie selbst etwas.

- **Weiter** und **Zurück** wechseln zwischen den Schritten. **Überspringen** oder `Escape` beendet den Guide.
- Das Buchsymbol öffnet den passenden Abschnitt dieses Handbuchs in einem neuen Tab.
- Schritte zu etwas, das nicht auf der Seite steht, zum Beispiel zum Eintrag einer leeren Liste, entfallen.

Die Hilfe zeigt, ob ein Guide neu, abgeschlossen, übersprungen oder aktualisiert ist. Repovio speichert das für Ihr Konto, es gilt also auf allen Ihren Geräten.

Ein neuer Guide startet beim ersten Besuch seiner Seite von selbst, aber nicht, solange ein Dialog offen ist oder Änderungen nicht gespeichert sind. Um das zu verhindern, schalten Sie in der Hilfe **Guides automatisch anzeigen** aus. Um alle Guides erneut zu sehen, wählen Sie **Alle Guides erneut anzeigen**.

<a id="first-repository"></a>

## Erstes Repository einrichten

In einer leeren Installation startet für Systemadministratoren der Einrichtungs-Guide. Er wartet, bis der jeweilige Schritt erledigt ist:

1. Ein [Anbieterkonto](/docs/next/provider-accounts) verbinden.
2. Ein [Repository](/docs/next/repositories) hinzufügen.
3. Ein [Webhook-Secret](/docs/next/provider-webhooks) in Repovio speichern.
4. Den Webhook selbst beim Anbieter anlegen, denn Repovio liest dort nur.
5. Auf die erste Zustellung warten.

Sie können den Guide jederzeit verlassen und beim ersten offenen Schritt fortsetzen: über die Hilfe, die Suche oder **Einstellungen → System**. Sie können auch ohne Webhook oder ohne Warten auf die Zustellung fortfahren.

<a id="guide-problems"></a>

## Probleme lösen

- **Ein Guide lässt sich nicht auswählen:** Er erklärt einen einzelnen Eintrag, zum Beispiel ein Repository. Er ist verfügbar, sobald Sie auf einen zugreifen können.
- **Kein Guide startet von selbst:** **Guides automatisch anzeigen** ist ausgeschaltet, oder Sie haben den Guide dieser Seite schon abgeschlossen oder übersprungen. Über die Hilfe können Sie ihn immer abspielen.
- **Der Einrichtungs-Guide wartet auf die erste Zustellung:** Starten Sie beim Anbieter einen Workflow. Kommt nichts an, prüfen Sie öffentliche Adresse, Secret und Ereignis des Webhooks.
