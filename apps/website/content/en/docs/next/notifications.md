---
title: 'Notification channels'
description: 'Create global notification destinations, subscribe to events, and test delivery.'
---

<a id="access-and-channel-list"></a>

## Access and channel list

Open **Operations → Notifications → Channels**. Channels are global Repovio configuration, not repository-owned manager
configuration. System administrators create, edit, test, enable/disable, and delete channels. Repository-manager status
does not grant channel administration. The table shows name, type, safe destination metadata, subscribed events, enabled
state, and updated time; use type/enabled filters, sorting, column controls, and pagination.

<a id="create-a-destination"></a>

## Create a destination

The create/edit dialog has four steps: **Name and type**, **Destination**, **Events**, and **Preview and review**. Set the
name, type, and enabled state; configure the destination; choose event subscriptions and filters; then review the summary
and optional workflow preview before saving. Back/Next preserves the draft. Destination credentials are hidden in the review.

Choose **Add channel**, enter a name, select a type, and configure the destination:

- **Email:** SMTP host/port, transport security, sender, optional authentication, and recipients.
- **Gotify:** server URL, application token, and priority.
- **ntfy:** server, topic, optional authentication/token, and priority.
- **Discord:** webhook destination.
- **Telegram:** bot token and chat; see [Set up Telegram](#set-up-telegram).
- **Custom Apprise URL:** a supported Apprise service URL.
- **Browser push:** recipient users; each recipient must enable [their device](/docs/next/browser-push).

Configure [event subscriptions and preview](/docs/next/notification-rules) in the same dialog. Save and wait for the
request before closing. Validation or save failures leave the form available for correction.

<a id="choose-immediate-messages-or-digests"></a>

## Choose immediate messages or digests

In the step **Name and type**, **Delivery** controls when a channel sends its events:

- **Immediately** sends one message per event. This is the default, also for existing channels.
- **Hourly digest** collects events and sends one message at the next full hour.
- **Daily digest** collects events and sends one message at 8:00 AM server time.

A digest groups its events by repository and links each of them. It also shows how many [inbox](/docs/next/inbox)
entries of these repositories wait for a decision. Repovio sends no digest without new events and shortens long digests.
A failed digest is sent again as a whole, but never after a successful delivery.

Opened security alerts can skip the digest. **Send immediately from severity** sets the lowest severity that Repovio
sends at once. The default is **High or above**; **Never** keeps all alerts in the digest. Exposed secrets without a
severity count as high.

A changed delivery mode applies to new events. Events that already wait are still sent with their digest.

The time zone of the API server determines the daily digest. Docker images use UTC. Set `TZ` in `.env` to change it, for
example `TZ=Europe/Berlin`, and recreate the API container.

<a id="set-up-telegram"></a>

## Set up Telegram

1. Create a bot with [@BotFather](https://t.me/BotFather) in Telegram and copy its token.
2. Send the bot a message, or add it to the group or channel that receives the notifications.
3. Add a channel of the type **Telegram**. Enter the token under **Bot token** and the numeric ID or the `@name` of a
   public channel under **Chat ID**. IDs of groups and channels are negative.
4. Save the channel and send a test notification from the list.

After step 2, the response of `https://api.telegram.org/bot<token>/getUpdates` contains the numeric chat ID. Never share
this address, because it contains the token.

<a id="edit-test-and-remove"></a>

## Edit, test, and remove

The destination is encrypted at rest. You can save it, but you cannot read it back. Editing preserves its stored
credentials unless **Replace destination configuration** is selected. Channel type cannot be changed; create a new
channel instead. A migrated channel marked **Requires reconfiguration** cannot be reenabled until its destination is
replaced. Browser-push channels use user subscriptions and reject a transport destination secret.

Use the row test action to send a real notification to the configured destination; it does not modify provider data.
Review the result in [Delivery history](/docs/next/notification-history). Disable a channel to pause delivery, or delete
it when no longer needed. Deletion executes immediately. Never paste credentials into screenshots or support reports.

Email, Gotify, ntfy, Discord, Telegram, and custom destinations use the API's bundled Apprise CLI; a separate Apprise
server is not required. If a request fails, retry after API recovery. An empty list means no visible configured channels
match filters; clear the filters or create a channel. Delivery failure details contain sanitized errors only.

<a id="find-out-why-a-delivery-failed"></a>

## Find out why a delivery failed

A failed test shows the reason and what to check. The [delivery history](/docs/next/notification-history) contains the
same reason, followed by the status code of the service if it returned one.

Repovio never stores or logs the full output of a transport, because it can contain credentials.
