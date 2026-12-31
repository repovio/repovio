---
title: 'API-Tokens'
description: 'Lassen Sie andere Programme ausgewählte Daten über die REST-API lesen.'
---

Mit einem API-Token liest ein anderes Programm ausgewählte Daten über die REST-API mit Ihrem Konto. Es hat nie mehr
Rechte als Sie. MCP-Clients benötigen stattdessen ein [MCP-Token](/docs/next/mcp).

<a id="create-a-token"></a>

## Token erstellen

1. Öffnen Sie **Einstellungen** > **API-Tokens** und wählen Sie **Token erstellen**.
2. Geben Sie einen Namen ein und wählen Sie nur die Berechtigungen, die das Programm benötigt.
3. Beschränken Sie das Token auf einzelne Repositories und legen Sie nach Möglichkeit ein Ablaufdatum fest.
4. Kopieren Sie das Token in den Geheimnisspeicher des Programms. Repovio zeigt es nur einmal an und speichert nur einen
   Hash davon.

<a id="permissions"></a>

## Berechtigungen

| Berechtigung                       | Pfade                                                        |
| ---------------------------------- | ------------------------------------------------------------ |
| **Repositories lesen**             | `GET /api/v1/repositories`                                   |
| **Issues und Pull Requests lesen** | `GET /api/v1/issues`, `GET /api/v1/pull-requests`            |
| **Workflow-Ausführungen lesen**    | `GET /api/v1/workflow-runs`                                  |
| **Paket-Updates lesen**            | `GET /api/v1/package-updates`, `GET /api/v1/update-requests` |
| **Sicherheitswarnungen lesen**     | `GET /api/v1/security-alerts`                                |

Repovio prüft bei jeder Anfrage Ihre aktuellen Rechte. Verlieren Sie den Zugriff auf ein Repository, verlieren ihn auch
Ihre Tokens. Nur Manager und Administratoren können Zugriff auf Sicherheitswarnungen geben, und nur für Repositories,
die sie verwalten.

Ein Token für alle Repositories umfasst auch Repositories, auf die Sie später Zugriff erhalten. Ein Token für
ausgewählte Repositories umfasst nie mehr als diese Auswahl.

<a id="use-a-token"></a>

## Token verwenden

Senden Sie das Token im Autorisierungs-Header:

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/issues
```

Repovio antwortet mit `401`, wenn das Token ungültig ist oder der Pfad keine Tokens annimmt, mit `403`, wenn eine
Berechtigung fehlt, und mit `404`, wenn ein Eintrag außerhalb der Repositories des Tokens liegt. Ein Filter auf Daten,
die das Token nicht lesen darf, erhält die Antwort `400`.

Schreiben Sie ein Token nie in eine URL, eine versionierte Datei oder ein Protokoll.

<a id="revoke-a-token"></a>

## Token widerrufen

Wählen Sie **Widerrufen** neben dem Token. Es funktioniert sofort nicht mehr. Administratoren sehen und widerrufen auch
die Tokens anderer Benutzer.
