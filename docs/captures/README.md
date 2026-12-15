# Captures d’écran de Kiroku

Les laboratoires demandent au moins quatre captures pour la partie A et trois pour la partie B. Une huitième capture montre la demande de remboursement côté client.

## Partie A — Du panier au remboursement

| Étape | Ce que montre la capture |
|---|---|
| [Catalogue](a1-catalogue.png) | Le client parcourt les animes et consulte leurs notes. |
| [Panier](a2-panier.png) | Le client a choisi l’épisode 7 de la saison 3 de *Demon Slayer*. Le sous-total est de 4,99 $ avant taxes. |
| [Récapitulatif Stripe Checkout](a3-recapitulatif.png) | La TPS de 0,25 $ et la TVQ de 0,50 $ portent le total à 5,74 $ CA. |
| [Demande du client](demande-refund.png) (complément) | Après le paiement, « Mes achats » affiche « Demande de remboursement reçue ». La commande reste payée pendant le traitement de la demande. |
| [Administration](a4-admin.png) | Dans « Demandes de remboursement », l’administrateur retrouve le même épisode et peut rembourser les 5,74 $. |

## Partie B — Vérification du paiement en mode test

Les captures du Dashboard et de « Mes achats » concernent un autre achat de 5,74 $, l’épisode 1 d’*Attack on Titan*.

| Vérification | Éléments à repérer |
|---|---|
| [Dashboard Stripe](b1-dashboard-stripe.png) | Dans Workbench, l’événement `checkout.session.completed` contient `metadata.orderId` et `payment_status` vaut `paid`. |
| [Terminal Stripe CLI](b2-stripe-listen.png) | La commande `stripe listen` transfère les événements vers `localhost:3000/api/webhooks/stripe`. Les réponses `[200]` confirment que le serveur les a acceptés. |
| [Commande dans Kiroku](b3-commande-paid.png) | Dans « Mes achats », la commande d’*Attack on Titan* porte le statut « Payée » (`PAID`). |

Pour reproduire la vérification locale, lancer cette commande dans un second terminal et le laisser ouvert pendant le paiement de test.

```sh
stripe listen --events checkout.session.completed,payment_intent.succeeded,charge.succeeded --forward-to localhost:3000/api/webhooks/stripe
```

Utiliser le même compte de test dans Stripe CLI et dans Kiroku. Vérifier que `STRIPE_WEBHOOK_SECRET` correspond au secret de cette écoute, puis redémarrer le serveur si la configuration a changé. Attendre les lignes `[200] POST` avant de prendre la capture. Exclure du cadrage les clés, les secrets de signature et les mots de passe.
