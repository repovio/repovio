---
title: 'Runner'
description: 'Registrieren Sie Programme in Ihrem eigenen Netzwerk und weisen Sie ihnen Repositories zu.'
---

Ein Runner ist ein Programm in Ihrem eigenen Netzwerk, das an zugewiesenen Repositories arbeitet. Er baut jede
Verbindung selbst auf und erhält nie die Zugangsdaten Ihrer Anbieter-Konten.

Mit der passenden Berechtigung meldet ein Runner Pakete und führt [Paket-Updates](/docs/next/package-updates) aus, die
Sie freigeben. Weitere Arten von Aufträgen folgen in späteren Versionen.

<a id="add-a-runner"></a>

## Runner hinzufügen

1. Öffnen Sie als Systemadministrator **Einstellungen** > **Runner** und wählen Sie **Runner hinzufügen**.
2. Geben Sie einen Namen ein. Der Runner hat zunächst keine Repositories.
3. Erstellen Sie ein Token mit den nötigen Berechtigungen und kopieren Sie es in den Geheimnisspeicher des Runners.
   Weitere Tokens erstellen Sie später mit **Token erstellen**.

<a id="assign-a-runner"></a>

## Runner einem Repository zuweisen

1. Öffnen Sie als Systemadministrator das Repository und wählen Sie **Repository-Einstellungen** > **Updates und
   Automatisierung**.
2. Wählen Sie unter **Runner** den Runner und dann **Runner speichern**. **Kein Runner** entfernt die Zuweisung.

Ein Repository kann höchstens einen Runner haben. Wenn Sie die Zuweisung ändern oder entfernen, verliert der bisherige
Runner sofort den Zugriff auf dieses Repository. Bereits begonnene Arbeit wird dem neuen Runner nach höchstens zehn
Minuten angeboten.

Ist ein Token auf ausgewählte Repositories beschränkt, umfasst es später zugewiesene Repositories nicht. Erstellen Sie
dafür ein neues Token.

<a id="token-permissions"></a>

## Berechtigungen des Tokens

Tokens eines Runners bieten die Berechtigungen **Pakete melden und freigegebene Updates anwenden**, **Statuslabels
setzen**, **Genehmigte Pull Requests zusammenführen** und **Genehmigte Issues mit einem Agenten bearbeiten**. Die erste
Berechtigung umfasst auch Paketdaten und Update-Aufträge. Die zweite Berechtigung umfasst die Label-Aufträge der
[Inbox](/docs/next/inbox). Die letzten beiden Berechtigungen umfassen das Zusammenführen und die
[Agenten-Pläne](/docs/next/agent-plans). Das Token umfasst nur Repositories, die dem Runner zugewiesen sind.

Ein Token hängt vom Konto ab, das es erstellt hat. Es funktioniert nicht mehr, wenn dieses Konto gelöscht wird oder die
Administratorrolle verliert.

<a id="connect-a-runner"></a>

## Runner verbinden

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/runner/repositories
```

Die Antwort enthält Kennung, Anbieter, Adresse, Eigentümer und Namen jedes aktivierten Repositorys. Repovio zeigt den
Zeitpunkt des letzten Kontakts in der Liste der Runner.

<a id="revoke-a-runner"></a>

## Runner widerrufen

Wählen Sie **Widerrufen** neben dem Runner. Alle seine Tokens funktionieren sofort nicht mehr, und seine Repositories
sind für einen anderen Runner verfügbar.
