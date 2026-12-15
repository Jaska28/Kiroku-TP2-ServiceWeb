# Captures d’écran requises (7)

Placer les images PNG dans ce dossier avec **exactement** les noms ci-dessous. Utiliser uniquement des données fictives (comptes `@exemple.ca`, cartes de test) et ne jamais montrer de clé secrète (`sk_`, `whsec_`) ni de mot de passe : masquer ou rogner avant d’enregistrer.

## Partie A — Laboratoire 2 (4 captures)

| Fichier | Contenu | Comment la prendre |
|---|---|---|
| `a1-catalogue.png` | Catalogue d’œuvres avec prix et disponibilité. | `npm run dev`, ouvrir `/catalog`. |
| `a2-panier.png` | Panier d’un client connecté, édition(s) ajoutée(s). | Se connecter comme `client@exemple.ca`, ajouter une édition depuis `/media/[id]`, ouvrir `/cart`. |
| `a3-recapitulatif.png` | Récapitulatif : lignes, sous-total, TPS, TVQ et total au format `45,99 $`. | Même page `/cart`, bien montrer les trois montants. |
| `a4-admin.png` | Page d’administration réservée au rôle `ADMIN`. | Se connecter comme `admin@exemple.ca`, ouvrir `/admin/refunds`. |

## Partie B — Laboratoire 3 (3 captures)

| Fichier | Contenu | Comment la prendre |
|---|---|---|
| `b1-dashboard-stripe.png` | Paiement dans le Dashboard Stripe (mode test) avec `orderId` dans les métadonnées. | Payer avec `4242 4242 4242 4242`, puis Dashboard Stripe (mode test) → **Paiements** → ouvrir le paiement et montrer la section **Métadonnées**. |
| `b2-stripe-listen.png` | Terminal `stripe listen` avec des réponses `[200]`. | Pendant un paiement, capturer le terminal où tourne `stripe listen --forward-to localhost:3000/api/webhooks/stripe` (masquer le `whsec_...`). |
| `b3-commande-paid.png` | Commande `PAID` dans l’application. | Ouvrir `/purchases` (ou `/admin/refunds`) après le paiement et montrer le statut payé. |

Chaque capture doit être lisible en entier (URL ou titre visible) et être réalisée sur la version remise (étiquette `lab2-3`).
