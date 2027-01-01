---
title: 'Boîte de réception'
description: 'Lisez les tickets et pull requests, et approuvez-les ou refusez-les sur un ordinateur ou un téléphone.'
---

La **Boîte de réception** rassemble les tickets et pull requests de vos dépôts qui attendent une décision. Le nombre
dans la navigation indique combien d’entrées attendent.

<a id="read-and-decide"></a>

## Lire et décider

**À décider** contient les nouvelles entrées, **En cours** les entrées approuvées et **Terminés** les entrées terminées
ou refusées. La liste est groupée par dépôt. Filtrez-la par type ou par dépôt, ou parcourez-la avec les touches
fléchées.

Une entrée affiche sa description, ses commentaires et son historique. Pour une pull request, les branches et l’état du
workflow viennent en premier. Repovio lit les commentaires chez le fournisseur quand vous ouvrez une entrée, pour
l’instant uniquement pour GitHub.

Les gestionnaires du dépôt et les administrateurs système peuvent décider ; les autres utilisateurs peuvent seulement
lire. Les jetons d’API ne peuvent pas décider. Vous pouvez refuser plusieurs entrées à la fois, mais vous approuvez
chaque entrée séparément. Sélectionnez **Annuler** pour revenir sur une décision.

<a id="status"></a>

## État

**Nouveau** attend votre décision et **Approuvé** signifie que vous avez approuvé le contenu affiché. Une entrée à
l’état **Refusé** reste ouverte chez le fournisseur. **Terminé** signifie que le ticket a été fermé, ou que la pull
request a été fusionnée ou fermée.

**Planifié** signifie que le plan d’un agent attend votre décision, et **En cours** que vous avez approuvé le plan.
**Échoué** indique la raison d’une étape échouée ; corrigez la cause, puis sélectionnez **Relancer**. Une entrée
rouverte chez le fournisseur repasse à l’état **Nouveau**.

<a id="when-an-approval-expires"></a>

## Quand une approbation expire

Une approbation ne vaut que pour le contenu que vous avez vu. L’entrée repasse à l’état **Nouveau** quand :

- le titre ou la description d’un ticket change,
- une pull request reçoit un nouveau commit ou une autre branche cible,
- l’utilisateur qui l’a approuvée ne peut plus gérer le dépôt.

Si le contenu change pendant votre lecture, Repovio refuse votre décision et affiche le nouveau contenu.

<a id="what-an-approval-does"></a>

## Effet d’une approbation

Repovio lit seulement chez vos fournisseurs et enregistre l’approbation. Dans les dépôts GitHub, un
[runner](/docs/next/runners) peut agir : il fusionne les pull requests approuvées ou laisse un [agent planifier les
tickets approuvés](/docs/next/agent-plans). Les deux options sont désactivées par défaut.

Pour les pull requests des [mises à jour de paquets](/docs/next/package-updates), décidez sur la page de la mise à jour.
La boîte de réception y renvoie.

<a id="merge-approved-pull-requests"></a>

## Fusionner les pull requests approuvées

Après votre approbation, le runner attend la réussite de toutes les vérifications du commit approuvé, puis fusionne la
pull request. Il ne fusionne jamais un autre commit ou une autre branche cible et ne peut pas contourner la protection
d’une branche.

Vous ne pouvez pas approuver un brouillon ni une pull request sans vérification connue. Si une vérification échoue ou si
aucune n’apparaît en une heure, l’entrée passe à **Échoué**. Corrigez la cause et sélectionnez **Relancer**.

Créez pour le runner un jeton avec l’autorisation **Fusionner les pull requests approuvées** et suivez le [guide des
workflows n8n, en anglais](https://github.com/repovio/repovio/tree/main/integrations/n8n). Activez ensuite **Fusionner
les pull requests approuvées** sous **Paramètres du dépôt** > **Mises à jour et automatisation**. Seules les
approbations ultérieures entraînent une fusion.

<a id="show-the-status-as-labels"></a>

## Afficher l’état comme étiquettes

Un [runner](/docs/next/runners) peut afficher l’état comme étiquette dans les dépôts GitHub. Cette option est désactivée
par défaut. Les étiquettes montrent seulement l’état : si vous les modifiez chez le fournisseur, l’état dans Repovio ne
change pas.

1. Créez pour le runner un jeton avec l’autorisation **Définir les étiquettes d’état** et suivez le
   [guide des workflows n8n, en anglais](https://github.com/repovio/repovio/tree/main/integrations/n8n).
2. En tant qu’administrateur système, ouvrez **Paramètres du dépôt** > **Mises à jour et automatisation** et activez
   **Afficher l’état comme étiquette**.
3. Si nécessaire, modifiez les noms des étiquettes sous **Paramètres** > **Système**. Un nom vide n’applique aucune
   étiquette. Le runner accepte uniquement les noms avec son préfixe configuré, `repovio-` par défaut.

Seuls les changements d’état ultérieurs appliquent une étiquette. Après plusieurs changements rapides, le runner
applique seulement le dernier état.
