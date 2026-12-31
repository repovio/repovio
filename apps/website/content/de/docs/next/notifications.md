---
title: 'Benachrichtigungskanäle'
description: 'Erstellen Sie globale Benachrichtigungsziele, abonnieren Sie Ereignisse und testen Sie die Zustellung.'
---

<a id="access-and-channel-list"></a>

## Zugriff und Kanalliste

Öffnen Sie **Operationen → Benachrichtigungen → Kanäle**. Kanäle sind globale Repovio-Konfigurationen, keine
Repository-eigene Managerkonfiguration. Systemadministratoren erstellen, bearbeiten, testen, aktivieren/deaktivieren und
löschen Kanäle. Der Repository-Manager-Status gewährt keine Kanalverwaltung. In der Tabelle werden Name, Typ, sichere
Zielmetadaten, abonnierte Ereignisse, aktivierter Status und Aktualisierungszeit angezeigt. Verwenden Sie
Typ-/aktivierte Filter, Sortierung, Spaltenoptionen und Paginierung.

<a id="create-a-destination"></a>

## Erstellen Sie ein Ziel

Der Dialog zum Erstellen und Bearbeiten hat vier Schritte: **Name und Typ**, **Ziel**, **Ereignisse** und **Vorschau und Prüfung**.
Legen Sie Name, Typ und Aktivierung fest, konfigurieren Sie das Ziel, wählen Sie Ereignisse und Filter und prüfen Sie
Zusammenfassung und optionale Workflow-Vorschau vor dem Speichern. Zurück/Weiter erhält den Entwurf.
Zugangsdaten werden in der Zusammenfassung nicht angezeigt.

Wählen Sie **Kanal hinzufügen**, geben Sie einen Namen ein, wählen Sie einen Typ aus und konfigurieren Sie das Ziel:

- **E-Mail:** SMTP-Host/-Port, Transportsicherheit, Absender, optionale Authentifizierung und Empfänger.
- **Gotify:** Server-URL, Anwendungstoken und Priorität.
- **ntfy:** Server, Thema, optionale Authentifizierung/Token und Priorität.
- **Discord:** Webhook-Ziel.
- **Telegram:** Bot-Token und Chat, siehe [Telegram einrichten](#set-up-telegram).
- **Benutzerdefinierte Apprise-URL:** eine unterstützte Apprise-Dienst-URL.
- **Browser-Push:** Empfängerbenutzer; Jeder Empfänger muss [ihr Gerät](/docs/next/browser-push) aktivieren.

Konfigurieren Sie [Ereignisabonnements und Vorschau](/docs/next/notification-rules) im selben Dialog. Speichern Sie und
warten Sie auf die Anfrage, bevor Sie schließen. Bei Validierungs- oder Speicherfehlern steht das Formular zur Korrektur
zur Verfügung.

<a id="choose-immediate-messages-or-digests"></a>

## Sofort oder gesammelt benachrichtigen

Im ersten Schritt legt **Zustellung** fest, wann ein Kanal seine Ereignisse sendet:

- **Sofort** sendet eine Nachricht pro Ereignis. Das ist der Standard, auch für bestehende Kanäle.
- **Stündlich gesammelt** sammelt Ereignisse und sendet eine Nachricht zur nächsten vollen Stunde.
- **Täglich gesammelt** sammelt Ereignisse und sendet eine Nachricht um 8:00 Uhr Serverzeit.

Eine Sammelmeldung ordnet ihre Ereignisse nach Repository und verlinkt jedes davon. Außerdem zeigt sie, wie viele
Einträge der [Inbox](/docs/next/inbox) in diesen Repositories auf eine Entscheidung warten. Ohne neue Ereignisse sendet
Repovio nichts, lange Sammelmeldungen werden gekürzt. Eine fehlgeschlagene Sammelmeldung wird vollständig wiederholt,
aber nie nach einer erfolgreichen Zustellung.

Neue Sicherheitswarnungen müssen nicht auf die Sammelmeldung warten. **Sofort senden ab Schweregrad** legt den
niedrigsten Schweregrad fest, den Repovio sofort sendet. Voreingestellt ist **Hoch oder höher**; mit **Nie** bleiben
alle Warnungen in der Sammelmeldung. Offengelegte Secrets ohne Schweregrad gelten als hoch.

Eine geänderte Zustellung gilt für neue Ereignisse. Bereits wartende Ereignisse kommen noch mit ihrer Sammelmeldung.

Für die tägliche Sammelmeldung gilt die Zeitzone des API-Servers. Docker-Images verwenden UTC. Setzen Sie `TZ` in
`.env`, um sie zu ändern, zum Beispiel `TZ=Europe/Berlin`, und erstellen Sie den API-Container neu.

<a id="set-up-telegram"></a>

## Telegram einrichten

1. Erstellen Sie in Telegram mit [@BotFather](https://t.me/BotFather) einen Bot und kopieren Sie sein Token.
2. Senden Sie dem Bot eine Nachricht oder fügen Sie ihn der Gruppe oder dem Kanal hinzu, der die Benachrichtigungen
   erhalten soll.
3. Fügen Sie einen Kanal vom Typ **Telegram** hinzu. Tragen Sie das Token unter **Bot-Token** ein und unter **Chat-ID**
   die numerische ID oder den `@name` eines öffentlichen Kanals. IDs von Gruppen und Kanälen sind negativ.
4. Speichern Sie den Kanal und senden Sie in der Liste eine Testbenachrichtigung.

Nach Schritt 2 enthält die Antwort von `https://api.telegram.org/bot<token>/getUpdates` die numerische Chat-ID. Geben
Sie diese Adresse nie weiter, denn sie enthält das Token.

<a id="edit-test-and-remove"></a>

## Bearbeiten, testen und entfernen

Das Ziel ist im Ruhezustand verschlüsselt. Sie können es speichern, aber nicht wieder lesen. Beim Bearbeiten bleiben die
gespeicherten Anmeldeinformationen erhalten, es sei denn, **Zielkonfiguration ersetzen** ist ausgewählt. Der Kanaltyp
kann nicht geändert werden; Erstellen Sie stattdessen einen neuen Kanal. Ein migrierter Kanal mit der Markierung
**Neukonfiguration erforderlich** kann erst wieder aktiviert werden, wenn sein Ziel ersetzt wird. Browser-Push-Kanäle
nutzen Benutzerabonnements und lehnen ein Transportzielgeheimnis ab.

Verwenden Sie die Testaktion der Zeile, um eine echte Benachrichtigung an das konfigurierte Ziel zu senden. Es werden
keine Anbieterdaten geändert. Überprüfen Sie das Ergebnis in [Lieferhistorie](/docs/next/notification-history).
Deaktivieren Sie einen Kanal, um die Zustellung zu unterbrechen, oder löschen Sie ihn, wenn er nicht mehr benötigt wird.
Der Löschvorgang wird sofort ausgeführt. Fügen Sie niemals Anmeldeinformationen in Screenshots oder Supportberichte ein.

E-Mail, Gotify, ntfy, Discord, Telegram und benutzerdefinierte Ziele verwenden die gebündelte Apprise-CLI der API. Ein
separater Apprise-Server ist nicht erforderlich. Wenn eine Anfrage fehlschlägt, versuchen Sie es nach der
API-Wiederherstellung erneut. Eine leere Liste bedeutet, dass keine sichtbaren konfigurierten Kanäle den Filtern
entsprechen. Löschen Sie die Filter oder erstellen Sie einen Kanal. Details zu Lieferfehlern enthalten nur bereinigte
Fehler.

<a id="find-out-why-a-delivery-failed"></a>

## Fehlgeschlagene Zustellung klären

Ein fehlgeschlagener Test zeigt den Grund und was zu prüfen ist. Der [Zustellverlauf](/docs/next/notification-history)
enthält denselben Grund und dahinter den Statuscode des Dienstes, falls es einen gab.

Repovio speichert oder protokolliert nie die vollständige Ausgabe eines Dienstes, weil sie Zugangsdaten enthalten kann.
