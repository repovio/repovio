---
title: 'Canaux de notification'
description: 'Créez des destinations de notification globales, abonnez-vous à des événements et testez la livraison.'
---

<a id="access-and-channel-list"></a>

## Accès et liste des chaînes

Ouvrez **Opérations → Notifications → Canaux**. Les canaux sont une configuration globale Repovio et non une
configuration de gestionnaire appartenant au référentiel. Les administrateurs système créent, modifient, testent,
activent/désactivent et suppriment des canaux. Le statut de gestionnaire de référentiel n'accorde pas l'administration
des canaux. Le tableau affiche le nom, le type, les métadonnées de destination sûre, les événements souscrits, l'état
activé et l'heure de mise à jour ; utilisez les filtres de type/activés, le tri, les contrôles de colonne et la
pagination.

<a id="create-a-destination"></a>

## Créer une destination

La création et la modification suivent quatre étapes : **Nom et type**, **Destination**, **Événements** et
**Aperçu et vérification**. Définissez nom, type et activation, configurez la destination, choisissez événements et filtres, puis
vérifiez le résumé et l’aperçu facultatif des workflows avant d’enregistrer. Précédent/Suivant conserve le brouillon.
Les identifiants de destination sont masqués dans le résumé.

Choisissez **Ajouter un canal**, saisissez un nom, sélectionnez un type et configurez la destination :

- **E-mail :** Hôte/port SMTP, sécurité du transport, expéditeur, authentification facultative et destinataires.
- **Gotify :** URL du serveur, jeton d'application et priorité.
- **ntfy :** serveur, sujet, authentification/jeton facultatif et priorité.
- **Discord :** destination du webhook.
- **Telegram :** jeton du bot et chat ; voir [Configurer Telegram](#set-up-telegram).
- **URL Apprise personnalisée :** une URL de service Apprise prise en charge.
- **Push du navigateur :** utilisateurs destinataires ; chaque destinataire doit activer
  [leur appareil](/docs/next/browser-push).

Configurez [abonnements aux événements et aperçu](/docs/next/notification-rules) dans la même boîte de dialogue.
Enregistrez et attendez la demande avant de fermer. Les échecs de validation ou de sauvegarde laissent le formulaire
disponible pour correction.

<a id="choose-immediate-messages-or-digests"></a>

## Choisir des messages immédiats ou des résumés

À la première étape, **Envoi** détermine quand un canal envoie ses événements :

- **Immédiat** envoie un message par événement. C’est la valeur par défaut, y compris pour les canaux existants.
- **Résumé horaire** regroupe les événements et envoie un message à la prochaine heure pile.
- **Résumé quotidien** regroupe les événements et envoie un message à 8 h 00, heure du serveur.

Un résumé regroupe ses événements par dépôt et fournit un lien vers chacun. Il indique aussi combien d’entrées de la
[boîte de réception](/docs/next/inbox) de ces dépôts attendent une décision. Repovio n’envoie aucun résumé sans nouvel
événement et raccourcit les longs résumés. Un résumé en échec est renvoyé en entier, mais jamais après un envoi réussi.

Les alertes de sécurité ouvertes peuvent éviter le résumé. **Envoyer immédiatement à partir de la gravité** fixe la
gravité minimale que Repovio envoie aussitôt. La valeur par défaut est **Élevée ou plus** ; avec **Jamais**, toutes les
alertes restent dans le résumé. Les secrets exposés sans gravité comptent comme élevés.

Un changement de mode d’envoi s’applique aux nouveaux événements. Ceux qui attendent déjà partent avec leur résumé.

Le fuseau horaire du serveur de l’API détermine le résumé quotidien. Les images Docker utilisent UTC. Pour le changer,
définissez `TZ` dans `.env`, par exemple `TZ=Europe/Berlin`, puis recréez le conteneur de l’API.

<a id="set-up-telegram"></a>

## Configurer Telegram

1. Créez un bot avec [@BotFather](https://t.me/BotFather) dans Telegram et copiez son jeton.
2. Envoyez un message au bot ou ajoutez-le au groupe ou au canal qui doit recevoir les notifications.
3. Ajoutez un canal de type **Telegram**. Saisissez le jeton sous **Jeton du bot** et l’ID numérique ou le `@name` d’un
   canal public sous **ID du chat**. Les ID de groupes et de canaux sont négatifs.
4. Enregistrez le canal et envoyez une notification de test depuis la liste.

Après l’étape 2, la réponse de `https://api.telegram.org/bot<token>/getUpdates` contient l’ID numérique du chat. Ne
partagez jamais cette adresse, car elle contient le jeton.

<a id="edit-test-and-remove"></a>

## Modifier, tester et supprimer

La destination est chiffrée au repos. Vous pouvez le sauvegarder, mais vous ne pouvez pas le relire. La modification
conserve ses informations d'identification stockées, sauf si **Remplacer la configuration de destination** est
sélectionné. Le type de canal ne peut pas être modifié ; créez plutôt une nouvelle chaîne. Un canal migré
marqué**Requiert une reconfiguration** ne peut pas être réactivé tant que sa destination n'est pas remplacée. Les canaux
push du navigateur utilisent les abonnements des utilisateurs et rejettent un secret de destination de transport.

Utilisez l'action de test de ligne pour envoyer une véritable notification à la destination configurée ; il ne modifie
pas les données du fournisseur. Vérifiez le résultat dans [Historique de livraison](/docs/next/notification-history).
Désactivez un canal pour suspendre la diffusion ou supprimez-le lorsqu'il n'est plus nécessaire. La suppression
s'exécute immédiatement. Ne collez jamais d’informations d’identification dans des captures d’écran ou des rapports
d’assistance.

Les e-mails, Gotify, ntfy, Discord, Telegram et les destinations personnalisées utilisent la CLI Apprise fournie avec
l'API ; un serveur Apprise distinct n’est pas requis. Si une requête échoue, réessayez après la récupération de l'API.
Une liste vide signifie qu'aucun canal configuré visible ne correspond aux filtres ; effacez les filtres ou créez une
chaîne. Les détails de l’échec de livraison contiennent uniquement des erreurs nettoyées.

<a id="find-out-why-a-delivery-failed"></a>

## Comprendre un échec d’envoi

Un test en échec affiche la raison et ce qu’il faut vérifier. L’[historique des envois](/docs/next/notification-history)
contient la même raison, suivie du code d’état du service s’il en a renvoyé un.

Repovio n’enregistre et ne journalise jamais la sortie complète d’un service, car elle peut contenir des identifiants.
