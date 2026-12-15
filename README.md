# Kiroku — Guide de test

Application d’évaluation d’œuvres avec Next.js (autorisé par le professeur), Prisma/Neon, Clerk et AniList avec Axios.

## 1. Installer et lancer

Prérequis : Node.js 24 LTS, npm, une base Neon et les clés d’une application Clerk dont vous pouvez consulter les utilisateurs dans le tableau de bord. Une connexion Internet est nécessaire.

Créer `.env` à la racine avec votre configuration :

```env
DATABASE_URL="postgresql://..."
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/
ADMIN_USR_ID=
DEMO_MODE=false
ANIME_API=
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Les clés Clerk doivent appartenir à la même application. Ne pas committer `.env` (il est ignoré par `.gitignore`; seul `.env.example` est versionné, sans valeur secrète). Utiliser ce même fichier pour le serveur et le seed afin de cibler la même base.

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Base PostgreSQL (Neon). |
| `NEXT_PUBLIC_CLERK_*`, `CLERK_SECRET_KEY` | Authentification Clerk (mêmes clés, même application). |
| `ADMIN_USR_ID` | Identifiant Clerk (`user_...`) du compte administrateur. |
| `DEMO_MODE` | `true` pour le bouton de bascule Admin / User (développement seulement). |
| `ANIME_API` | URL de l’API AniList (optionnelle). |
| `STRIPE_SECRET_KEY` | Clé secrète Stripe, **mode test seulement** : une clé qui ne commence pas par `sk_test_` est refusée au démarrage. |
| `STRIPE_WEBHOOK_SECRET` | Secret `whsec_...` affiché par `stripe listen` (voir section Paiement). |
| `NEXT_PUBLIC_APP_URL` | URL de base de l’application, utilisée pour les URL de retour de Stripe (`http://localhost:3000` en local). |

Le correcteur peut aussi partir de `.env.example` : `cp .env.example .env`, puis remplir les valeurs.

À la racine du dépôt (depuis un clone neuf) :

```bash
git clone https://github.com/Jaska28/Kiroku-TP2-ServiceWeb.git
cd Kiroku-TP2-ServiceWeb
git checkout lab2-3
cp .env.example .env        # puis remplir .env avec VOTRE base et VOS clés
npm install                 # lance aussi « prisma generate »
npx prisma migrate deploy   # applique les migrations à la base vide
npx prisma db seed          # équivalent de « npm run db:seed » (voir section 3)
npm run build
npm test
npm run dev
```



`npm install` génère le client Prisma dans `generated/prisma/`. Après une modification du schéma, relancer `npx prisma generate`.

Ouvrir [http://localhost:3000](http://localhost:3000).

## 2. Devenir admin

1. S’inscrire dans Kiroku, puis se connecter.
2. Dans le tableau de bord de l’application Clerk utilisée, ouvrir **Users**, sélectionner votre compte et copier son **User ID** (`user_...`).
3. Mettre cet identifiant dans `.env` :

   ```env
   ADMIN_USR_ID=user_votre_identifiant
   ```

4. Arrêter le serveur avec `Ctrl+C`, puis relancer `npm run dev`.
5. Ouvrir **Mes listes** avec ce compte connecté. Cela crée ou met à jour l’utilisateur Prisma avec le rôle `ADMIN`. Le titre **Toutes les listes** et le badge **Admin** confirment le rôle.

Changer `ADMIN_USR_ID` ne retire pas le rôle des anciens admins. Le seed ne crée pas votre compte Clerk : effectuer ces étapes avant de le lancer.

## 3. Générer les exemples

Script : [prisma/seed.ts](prisma/seed.ts).

Pour tester les deux rôles avec ce même compte, ajouter `DEMO_MODE=true` dans
`.env` et redémarrer `npm run dev`. Le bouton **Test : Admin / User**, à gauche
de l’avatar, affiche le rôle actuel et permet de basculer vers l’autre rôle.
Il change le rôle dans Prisma et actualise les permissions. Il est réservé au
compte `ADMIN_USR_ID` et fonctionne uniquement en développement.
En mode démo, le rôle choisi est conservé lors de la synchronisation.
Pour quitter ce mode, retirer `DEMO_MODE=true` et redémarrer le serveur :
le compte configuré redevient admin à la prochaine synchronisation.

Dans un deuxième terminal, à la racine du dépôt :

```bash
npm run db:seed
```

**Chaque exécution supprime toutes les listes et leurs éléments, pour tous les utilisateurs**, puis crée les quatre exemples ci-dessous. Les comptes, œuvres et évaluations sont conservés. En cas d’échec, la transaction annule les changements.

| Liste | Propriétaire | Visibilité |
|---|---|---|
| Demo 1 | Utilisateur fictif | Publique |
| Demo 2 | Utilisateur fictif | Publique |
| Demo 3 | Votre compte (`ADMIN_USR_ID`) | Publique |
| Demo 4 | Votre compte (`ADMIN_USR_ID`) | Privée |

L’utilisateur fictif `kiroku_demo_fictif` a le rôle `USER` et existe uniquement dans Prisma : il ne peut pas se connecter. `SEED_USER_CLERK_ID` n’est pas nécessaire.

La base modifiée dépend de `DATABASE_URL`, pas de l’ordinateur utilisé. Avec la même
base Neon que l’équipe, le seed supprime aussi les listes de l’équipe, puis attribue
`Demo 3` et `Demo 4` au compte indiqué par `ADMIN_USR_ID` dans votre `.env`.
Avec une base Neon distincte, les données de l’équipe ne sont pas touchées.

Si le seed indique que le compte est absent de Prisma, vérifier `ADMIN_USR_ID`, puis ouvrir **Mes listes** avec ce compte connecté avant de relancer la commande.

## 4. Tester

1. **Afficher** : actualiser **Mes listes** comme admin; les quatre listes apparaissent avec leur créateur.
2. **Créer et modifier** : créer une liste, puis modifier son nom, sa description et sa visibilité. Recharger pour vérifier la sauvegarde.
3. **Gérer les œuvres** : depuis le catalogue, ajouter une œuvre à une liste personnelle, la noter, retirer la note puis noter à nouveau. Retirer ensuite l’œuvre de la liste.
4. **Supprimer comme admin** : supprimer `Demo 1`, qui appartient à l’utilisateur fictif. L’admin peut supprimer les listes des autres; leur modification reste réservée au propriétaire.
5. **Vérifier la confidentialité** : copier l’URL de `Demo 4`, se déconnecter et l’ouvrir. La liste privée doit être inaccessible; les listes publiques restent consultables.
6. **Comparer les rôles** : créer un deuxième compte Clerk sans changer `ADMIN_USR_ID`. Il peut gérer ses listes, mais ne voit pas de bouton pour supprimer celles des autres. Le serveur vérifie aussi cette permission.

Relancer le seed pour rétablir les exemples si nécessaire.

### Comptes de démonstration (fictifs)

L’authentification passe par Clerk : le seed ne crée pas de compte de connexion. Pour la démonstration, créer ces comptes dans l’application Clerk avec des courriels fictifs en `@exemple.ca` :

| Courriel | Rôle | Mise en place |
|---|---|---|
| `admin@exemple.ca` | Administrateur | Copier son **User ID** Clerk dans `ADMIN_USR_ID` (section 2). |
| `client@exemple.ca` | Client (`USER`) | Aucune configuration : c’est le rôle par défaut. |

Utiliser uniquement des données fictives. Ne jamais saisir de vraie carte : seules les cartes de test Stripe sont acceptées.


## 5. Scénario de démonstration

1. Se connecter comme `client@exemple.ca` et ouvrir **Catalogue**.
2. Ouvrir une œuvre (**media/[id]**) et ajouter une édition (volume de manga ou épisode) au panier.
3. Ouvrir **Panier** : vérifier le sous-total, la TPS (5 %), la TVQ (9,975 %) et le total, calculés par le serveur.
4. Cliquer sur **Payer** : redirection vers Stripe Checkout (voir section Paiement).
5. Payer avec la carte `4242 4242 4242 4242` : la page de succès affiche « en attente », puis « confirmé ».
6. Ouvrir **Mes achats** : la commande est `PAID` et l’œuvre est dans la bibliothèque.
7. Se connecter comme `admin@exemple.ca`, ouvrir **/admin/refunds** (réservé au rôle `ADMIN`, vérifié sur le serveur) et rembourser une commande dont le remboursement a été demandé (14 jours).
8. Vérifier que la commande passe à `REFUNDED` une fois le webhook reçu.

## 6. Paiement (Stripe, mode test)

### Flux Checkout

1. **Payer** (Server Action `startCheckout`) relit les prix dans la base : le navigateur n’envoie que les identifiants de produit.
2. Une commande `PENDING` est créée avec son *snapshot* (nom et prix en cents de chaque ligne), le sous-total, la TPS, la TVQ et le total, en cents.
3. La Checkout Session est créée à partir de la commande : une ligne par œuvre, plus une ligne **TVQ** et une ligne **TPS**. Le code vérifie que la somme envoyée est exactement le total de la commande.
4. La session est liée à la commande (`client_reference_id` et `metadata.orderId`), utilise `idempotencyKey = checkout-<orderId>` et expire après 31 minutes. Son identifiant est enregistré dans `stripeCheckoutSessionId`.
5. Si la création de la session échoue, la commande passe à `CANCELED`.
6. Le client est redirigé vers Stripe. À son retour, `/payment/success?session_id=...` **n’affiche** que l’état : seul le webhook marque une commande payée.

### Tester le webhook en local

Route du webhook : **`POST /api/webhooks/stripe`**.

```bash
stripe login
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

`stripe listen` affiche `Your webhook signing secret is whsec_...` : copier cette valeur dans `STRIPE_WEBHOOK_SECRET` de `.env`, puis redémarrer `npm run dev`. Garder `stripe listen` ouvert dans un deuxième terminal pendant les essais.

### Scénarios à suivre par le correcteur

| Scénario | Action | Résultat attendu |
|---|---|---|
| Succès | Carte `4242 4242 4242 4242`, date future, CVC et code postal quelconques. | `checkout.session.completed` → commande `PAID`; `[200]` dans `stripe listen`. |
| Refus | Carte `4000 0000 0000 9995`. | Stripe refuse la carte sur sa page; aucun événement de paiement, la commande reste `PENDING`. |
| Abandon | Cliquer sur « Retour » depuis Checkout. | Page `/payment/cancel` : la commande en attente est annulée (`CANCELED`) et la session Stripe est expirée. |
| Expiration | Laisser expirer la session (31 min) ou la faire expirer avec `script:expirer`. | `checkout.session.expired` → commande `EXPIRED`. |
| Rejeu | `stripe events resend evt_...` | Réponse `200` avec `duplicate: true`, aucun changement. |
| Signature invalide | `curl -X POST localhost:3000/api/webhooks/stripe` | Réponse `400`, base inchangée. |

### Idempotence

La table `WebhookEvent` a pour clé l’identifiant `evt_...` de Stripe. L’enregistrement de l’événement et le changement de statut se font dans **la même transaction** : si le traitement échoue, l’événement n’est pas enregistré et Stripe pourra le renvoyer. Un événement déjà reçu est reconnu par la contrainte d’unicité, ne change rien et reçoit une réponse `200`. Les mises à jour de statut portent aussi la condition `status: "PENDING"` (ou `"PAID"` pour un remboursement) dans la requête, et vérifient le montant et la devise.

### États d’une commande

```mermaid
stateDiagram-v2
    [*] --> PENDING: Payer (commande créée)
    PENDING --> PAID: checkout.session.completed
    PENDING --> EXPIRED: checkout.session.expired
    PENDING --> CANCELED: page d'annulation ou échec de la session
    PAID --> REFUNDED: refund.created / refund.updated (intégral)
    EXPIRED --> [*]
    CANCELED --> [*]
    REFUNDED --> [*]
```

Une commande `PAID` ne revient jamais à `PENDING`, `EXPIRED` ni `CANCELED`. Contrairement à l’énoncé, une session expirée donne `EXPIRED` (et non `CANCELED`), pour distinguer l’expiration de l’annulation par le client; les deux états sont finaux.

Remboursement : le client le demande dans les 14 jours suivant le paiement; l’administrateur l’accorde intégralement dans **/admin/refunds**, et le webhook fait passer la commande à `REFUNDED`.

### Routes

| Route | Accès | Rôle |
|---|---|---|
| `/` | Public | Accueil. |
| `/catalog` | Public | Catalogue d’œuvres (AniList). |
| `/media/[id]` | Public | Détail d’une œuvre; ajout au panier et aux listes. |
| `/cart` | Public (payer : connecté) | Panier et récapitulatif avec taxes; bouton **Payer**. |
| `/payment/success` | Connecté | Retour de Stripe; affiche l’état de la commande (`session_id` validé). |
| `/payment/cancel` | Connecté | Retour après abandon; annule la commande en attente (`order_id` validé). |
| `/purchases` | Connecté | Bibliothèque d’achats du compte; demande de remboursement. |
| `/admin/refunds` | `ADMIN` | Remboursements intégraux; contrôle du rôle sur le serveur. |
| `/admin/refunds/result` | `ADMIN` | Résultat d’un remboursement. |
| `/my-lists`, `/lists/[id]` | Connecté / selon visibilité | Listes d’œuvres. |
| `POST /api/webhooks/stripe` | Signature Stripe | Webhook : paiement, expiration, remboursement. |

### Décisions de conception

- **Panier : persistant en base, lié à l’utilisateur.** Depuis la PR #56, le panier d’un utilisateur connecté est stocké dans les tables `Cart` (un panier par utilisateur) et `CartItem` (une ligne par édition, unique par panier). Il suit donc l’utilisateur d’un navigateur à l’autre. Un visiteur non connecté garde un cookie `kiroku-cart-<productId>` (`httpOnly`, 30 jours, identifiant seulement, jamais le prix) jusqu’à sa connexion. Le prix est relu dans la base à l’affichage et à la création de la commande.
- **Pas de stock ni de concurrence.** Les éditions sont numériques et illimitées : il n’y a rien à réserver ni à survendre, donc aucune condition de stock dans la requête. Les produits sont créés à l’ajout au panier (`upsert`), et la quantité est toujours 1. Le script `script:concurrence` vérifie que des tentatives simultanées ne produisent pas de commande en double.
- **Sortie de `script:concurrence` : non collée.** Le script exige une base Neon, des clés Stripe de test (`sk_test_`, `whsec_`) et l’application en marche (`npm run dev`). Ces ressources n’étaient pas disponibles lors de cette PR (aucun `.env`) : aucune sortie n’est donc fournie plutôt que d’en inventer une. À lancer par l’équipe avec `npm run script:concurrence` et à coller ici.
- **Scripts :** `script:expirer` (fait expirer une session Checkout pour tester `checkout.session.expired`) et `script:concurrence` (tentatives simultanées de livraison d’un même paiement). Ils sont dans `package.json`.

## 7. Captures d’écran

Les 7 captures requises sont listées dans [docs/captures/README.md](docs/captures/README.md).

## 8. Liens utiles
Root query: https://docs.anilist.co/reference/query
Informations graphQl = https://docs.anilist.co/guide/graphql/
Informations sur les tables d'anilist = https://studio.apollographql.com/sandbox/schema/visualization
