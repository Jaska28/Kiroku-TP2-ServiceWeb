# Journal d’utilisation de l’IA — Kiroku

Les entrées décrivent trois interventions de Codex dans cette conversation.

| Date | Membre | Outil | Demande | Contenu conservé | Corrections et raison | Vérification |
|---|---|---|---|---|---|---|
| 24 novembre 2026 | Jean-Simon Cyr | Codex | Adapter le cahier à l’achat d’animes et de mangas numériques. | Panier, paiement en mode test et bibliothèque. | L’achat par édition a remplacé la proposition d’export CSV afin de refléter l’idée retenue par l’équipe. | Recherche des anciennes mentions d’export et comptage des stories et critères d’acceptation. |
| 24 novembre 2026 | Jean-Simon Cyr | Codex et recherche Web | Compléter l’analyse concurrentielle. | AniList, Rakuten Kobo et Crunchyroll. | Le tableau distingue le suivi des œuvres, l’achat à l’unité et l’accès par abonnement. | Offres et prix comparés aux pages officielles citées dans le cahier. |
| 24 novembre 2026 | Jean-Simon Cyr | Codex | Préciser pourquoi Camille achèterait une édition numérique. | Le persona de Camille et son budget indicatif. | Ajout de situations concrètes comme lire la suite d’une saison ou revoir un anime. | Le prix du persona concorde avec le tarif de 4,99 $ avant taxes retenu ensuite par l’équipe. |

## Laboratoires 2 et 3

| Date | Membre | Outil | Demande | Contenu conservé | Corrections et raison | Vérification |
|---|---|---|---|---|---|---|
| 12 décembre 2026 | Jean-Simon Cyr | GitHub Copilot et Codex | Créer des commandes `PENDING` pour Stripe Checkout et traiter les événements de remboursement du webhook (commits `7729975`, `ce1fe4d`). | Flux commande → session Checkout, tables `Order` et `WebhookEvent`, traitement de `refund.created`. | Code généré en grande partie par l’IA ; relecture, tests et captures faits par Jean-Simon. Exemple conservé : vérification du montant et de la devise avant de marquer `PAID`. | Paiements en mode test avec `stripe listen`; commande `PAID` puis `REFUNDED`. |
| 12 décembre 2026 | Jean-Simon Cyr | GitHub Copilot et Codex | Valider les entrées avec Zod et corriger les frontières `Suspense` (PR #32, #35, #36). | Schémas dans `src/lib/validation/`, `safeParse` dans les actions. | Code généré en grande partie par l’IA ; relecture, tests et captures faits par Jean-Simon. Erreurs signalées par `npm run lint` ou `npm run build` corrigées. | `npm run build` et `npm run lint`. |
| 14 décembre 2026 | Jean-Simon Cyr | GitHub Copilot et Codex | Ajouter le panier, l’historique d’achats et la page d’administration des remboursements (PR #40 à #52). | Panier persistant en base depuis la PR #56 (cookie seulement pour les visiteurs anonymes), remboursement intégral sur demande dans les 14 jours, annulation d’une commande en attente depuis la page d’annulation. | Code généré en grande partie par l’IA ; relecture, tests et captures faits par Jean-Simon. Exemple conservé : correction des cookies de panier invalides (commit `3370afb`). | Parcours manuel complet avec la carte `4242 4242 4242 4242`. |
| 14 décembre 2026 | Jean-Simon Cyr | GitHub Copilot et Codex | Taxes + Vitest, scripts, panier en base, README et correctifs finaux (PR #53 à #58). | Calcul des taxes avec tests Vitest, scripts, panier persistant en base, README à jour. | Code généré en grande partie par l’IA ; relecture, tests et captures faits par Jean-Simon. | `npm test`, `npm run build`, `npm run lint` et `script:concurrence` exécutés par Jean-Simon. |
