# Journal d’utilisation de l’IA — Kiroku

Les entrées décrivent trois interventions de Codex dans cette conversation.

| Date | Membre | Outil | Demande | Contenu conservé | Corrections et raison | Vérification |
|---|---|---|---|---|---|---|
| 24 novembre 2026 | Jean-Simon Cyr | Codex | Adapter le cahier à l’achat d’animes et de mangas numériques. | Panier, paiement en mode test et bibliothèque. | L’achat par édition a remplacé la proposition d’export CSV afin de refléter l’idée retenue par l’équipe. | Recherche des anciennes mentions d’export et comptage des stories et critères d’acceptation. |
| 24 novembre 2026 | Jean-Simon Cyr | Codex et recherche Web | Compléter l’analyse concurrentielle. | AniList, Rakuten Kobo et Crunchyroll. | Le tableau distingue le suivi des œuvres, l’achat à l’unité et l’accès par abonnement. | Offres et prix comparés aux pages officielles citées dans le cahier. |
| 24 novembre 2026 | Jean-Simon Cyr | Codex | Préciser pourquoi Camille achèterait une édition numérique. | Le persona de Camille et son budget indicatif. | Ajout de situations concrètes comme lire la suite d’une saison ou revoir un anime. | Le prix du persona concorde avec le tarif de 4,99 $ avant taxes retenu ensuite par l’équipe. |

## Laboratoires 2 et 3

> **À RELIRE PAR L’UTILISATEUR AVANT LA REMISE.** Ces trois entrées ont été rédigées à partir de l’historique Git réel (commits et PR du 12 au 14 décembre 2026), sans accès aux conversations d’origine. L’outil, le prompt et les corrections sont à confirmer ou à corriger pour refléter ce qui s’est réellement passé.

| Date | Membre | Outil | Demande | Contenu conservé | Corrections et raison | Vérification |
|---|---|---|---|---|---|---|
| 12 décembre 2026 | Jean-Simon Cyr (à confirmer) | À confirmer | Créer des commandes `PENDING` pour Stripe Checkout et traiter les événements de remboursement du webhook (commits `7729975`, `ce1fe4d`). | Flux commande → session Checkout, tables `Order` et `WebhookEvent`, traitement de `refund.created`. | À compléter : ce qui a été réécrit à la main (par exemple la vérification du montant et de la devise avant de marquer `PAID`). | Paiements en mode test avec `stripe listen`; commande `PAID` puis `REFUNDED`. |
| 12 décembre 2026 | Jean-Simon Cyr (à confirmer) | À confirmer | Valider les entrées avec Zod et corriger les frontières `Suspense` (PR #32, #35, #36). | Schémas dans `src/lib/validation/`, `safeParse` dans les actions. | À compléter : erreurs corrigées après `npm run lint` ou `npm run build`. | `npm run build` et `npm run lint`. |
| 14 décembre 2026 | Jean-Simon Cyr (à confirmer) | À confirmer | Ajouter le panier, l’historique d’achats et la page d’administration des remboursements (PR #40 à #52). | Panier par cookie, remboursement intégral sur demande dans les 14 jours, annulation d’une commande en attente depuis la page d’annulation. | À compléter : corrections apportées après relecture (par exemple les cookies de panier invalides, commit `3370afb`). | Parcours manuel complet avec la carte `4242 4242 4242 4242`. |
