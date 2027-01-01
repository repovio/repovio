---
title: 'Help and guides'
description: 'Play short guides on the pages of Repovio and set up the first repository.'
---

<a id="open-the-help"></a>

## Open the help

Open the user menu and select **Help**. The [settings](/docs/next/settings) and the [search](/docs/next/search) contain the same entry. You only see guides for pages that your role can open.

<a id="guides"></a>

## Play a guide

Select a guide in the help. Repovio opens the matching page, highlights the most important functions, and explains them. A guide never changes anything by itself.

- **Next** and **Back** move through the steps. **Skip** or `Escape` ends the guide.
- The book icon opens the matching section of this handbook in a new tab.
- Steps for something that is not on the page, such as the entry of an empty list, are left out.

The help shows whether a guide is new, finished, skipped, or updated. Repovio stores this for your account, so it applies to all your devices.

A new guide starts by itself on your first visit of its page, but not while a dialog is open or you have unsaved changes. To stop this, turn off **Show guides automatically** in the help. To see every guide again, select **Show all guides again**.

<a id="first-repository"></a>

## Set up the first repository

In an empty installation, the setup guide starts for system administrators. It waits until each step is done:

1. Connect a [provider account](/docs/next/provider-accounts).
2. Add a [repository](/docs/next/repositories).
3. Save a [webhook secret](/docs/next/provider-webhooks) in Repovio.
4. Create the webhook at the provider yourself, because Repovio only reads from providers.
5. Wait for the first delivery.

You can leave the guide at any time and continue at the first open step from the help, the search, or **Settings → System**. You can also continue without a webhook or without waiting for the delivery.

<a id="guide-problems"></a>

## Solve problems

- **A guide cannot be selected:** It explains a single entry, such as a repository. It becomes available as soon as you can access one.
- **No guide starts by itself:** **Show guides automatically** is turned off, or you already finished or skipped the guide of this page. You can always play it from the help.
- **The setup guide waits for the first delivery:** Run a workflow at the provider. If nothing arrives, check the public address, the secret, and the event of the webhook.
