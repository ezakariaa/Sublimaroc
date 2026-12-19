# SubliMaroc — Boutique d'impression

Boutique en ligne pour l'impression 3D, la sublimation, le textile à la demande, les cadeaux personnalisés et l'impression papier / grand format au Maroc.

**Stack :** React 19 + TypeScript + Bootstrap 5 (react-bootstrap) · Node.js / Express 5 · Firestore · Firebase Auth (fichiers et images en base64 dans Firestore, sans Firebase Storage)

## Fonctionnalités

**Boutique**
- Catalogue par catégories, recherche, filtre de prix, tri
- Fiche produit : options (taille, couleur en pastilles, finition…) avec suppléments de prix, **prix dégressifs par quantité**, quantité minimale, texte personnalisé, **envoi de photo / logo**
- Panier persistant, barre « livraison gratuite dès … »
- Commande **sans compte**, villes du Maroc, **paiement à la livraison** ou virement
- Confirmation et **suivi de commande** (n° de commande + téléphone)
- **Impression 3D** : dépôt de fichier STL, analyse dans le navigateur (volume, dimensions), **estimation de prix instantanée** (matière, qualité, remplissage, quantité), puis demande de devis
- Devis professionnel et formulaire de contact avec pièces jointes (PDF, AI, STL…)
- Boutons WhatsApp (bouton flottant, « Commander via WhatsApp » pré-rempli)
- Comptes clients Firebase (e-mail / mot de passe, Google) avec historique des commandes

**Administration** (`/admin`)
- Tableau de bord : chiffre d'affaires du mois, ventes sur 30 jours, commandes en attente, nouveaux devis
- Commandes : filtres par statut, détail, fichiers clients, changement de statut avec historique, lien WhatsApp vers le client
- Devis : fichiers, caractéristiques 3D, prix proposé, réponse WhatsApp pré-remplie
- Produits : création et édition complètes (images, options, paliers, personnalisation, mise en avant, en ligne / masqué)
- Catégories
- Utilisateurs : liste des inscrits, passage client ↔ administrateur

**Utilisateurs et rôles** : chaque inscription ou connexion (e-mail ou Google) crée ou met à jour `users/{email}` avec le rôle `user` par défaut. Le rôle existant n'est jamais écrasé. Le serveur lit ce champ `role` pour autoriser l'administration. Un client peut modifier son nom et son téléphone, jamais son rôle. Un administrateur ne peut pas retirer son propre rôle.

**Sécurité** : le navigateur n'accède jamais directement à Firestore (règles fermées). Toutes les données passent par l'API, qui **recalcule les prix côté serveur**, valide les entrées (zod) et vérifie le rôle administrateur (custom claim Firebase).

## Démarrage rapide (mode démo, sans Firebase)

```bash
npm install
npm run dev
```

- Boutique : http://localhost:5173 (Vite prend le port suivant s'il est occupé : regardez la console)
- API : http://localhost:4000

Sans configuration Firebase, l'API utilise une base locale `server/.data/db.json`, remplie automatiquement avec un catalogue d'exemple (14 produits, 5 catégories). Les fichiers envoyés y sont aussi stockés, en base64. Pour l'administration : `/connexion` puis **Connexion admin démo**. Ce raccourci est désactivé en production.

Pour repartir de zéro en mode démo : supprimez `server/.data/`.

## Connecter Firebase (production)

1. Créez un projet sur https://console.firebase.google.com
2. **Firestore Database** : créez la base (région `eur3` ou `europe-west`), puis collez le contenu de `firestore.rules` dans l'onglet *Règles*.
3. **Storage** : inutile. Images et fichiers sont enregistrés en base64 dans Firestore (collections `files` et `fileChunks`), donc pas besoin du plan Blaze pour eux.
4. **Authentication** : activez *E-mail/Mot de passe* et *Google*. Ajoutez votre domaine dans *Domaines autorisés*.
5. **Compte de service** : *Paramètres du projet → Comptes de service → Générer une nouvelle clé privée*. Gardez ce fichier hors du dépôt git.
6. Copiez `server/.env.example` vers `server/.env` et renseignez :
   - `GOOGLE_APPLICATION_CREDENTIALS=C:/chemin/vers/service-account.json` (ou `FIREBASE_SERVICE_ACCOUNT` avec le JSON sur une seule ligne)
   - `WHATSAPP_NUMBER`, `SHIPPING_FEE`, `FREE_SHIPPING_THRESHOLD`
7. Copiez `client/.env.example` vers `client/.env`. Renseignez la config Web (*Paramètres du projet → Vos applications → Web*).
8. Importez le catalogue d'exemple (facultatif) : `npm run seed`
9. Créez votre compte sur le site, puis donnez-lui le rôle admin :
   `npm run make-admin -- votre@email.com` (ou, dans la console Firestore, passez le champ `role` de `users/votre@email.com` à `admin`). Rechargez la page : le changement est pris en compte en 30 secondes maximum.

### Collections Firestore

| Collection | Contenu |
|---|---|
| `users` | **un document par utilisateur, identifiant = e-mail** (minuscules) : `email`, `uid`, `displayName`, `phone`, `photoURL`, `provider`, **`role` (`admin` ou `user`)**, `createdAt`, `updatedAt`, `lastSeenAt` |
| `options` | bibliothèque d'options (Admin → Options) : `name` (ex : Couleur), `type` (`select` ou `color`), `values` (`label`, `hex` pour les couleurs, `icon` — nom Bootstrap Icons — pour les autres). Copiée dans le produit quand on l'ajoute à une fiche |
| `banners` | bannières du hero de l'accueil (Admin → Bannières hero) : `tag`, `title` (en blanc), `highlight` (en dégradé animé), `description`, `price` (null = pas de prix), `priceMode` (`from` à partir de, `quantity` selon la quantité, `unit` par pièce, `m2` par m², `fixed` prix fixe, `custom` unité libre), `priceUnit`, `priceNote`, `priceStyle` (`card` encart sous le texte, `stamp` pastille ronde, `tag` étiquette suspendue, `ribbon` ruban en coin), `image` (`/api/files/...`, vide = fond par défaut), `overlay` (assombrissement de l'image, 0–90 %), `active`, `order`. Lecture publique des bannières actives ; plusieurs bannières actives défilent toutes les 5 s |
| `carriers` | transporteurs (Admin → Transporteurs & livraison) : `name`, `description`, `delay` (délai par défaut), `freeFrom` (livraison offerte dès ce montant, null = jamais), `zones` (`{ id, cities[], price, delay }` : des villes au même prix ; une ville dans une seule zone), `trackingUrl` (`{tracking}` = n° de colis), `active`, `order`. Dès qu'un transporteur est actif, la commande exige `carrierId` et le serveur calcule la livraison selon la ville du client (comparaison sans accents ni majuscules) ; la commande garde `carrier: { id, name, delay }`. Sans transporteur actif, le forfait `SHIPPING_FEE` / `FREE_SHIPPING_THRESHOLD` s'applique |
| `paymentMethods` | modes de paiement (Admin → Modes de paiement) : `name`, `description`, `kind` (`cod` à la livraison, `transfer` virement / versement, `other` : Cash Plus, Wafacash…), `icon` (classe Bootstrap Icons), `instructions` (RIB, compte… affichés à la confirmation et sur la facture), `active`, `order`. Dès qu'un mode est actif, la commande exige l'identifiant d'un mode actif dans `paymentMethod` ; la commande garde `paymentMethod` = le `kind` et `payment: { id, name, instructions }`. Sans mode actif : « à la livraison » et « virement bancaire », comme à l'origine |
| `categories` | nom, slug, icône, `image` facultative (adresse `/api/files/{id}`), description, ordre, visible |
| `files` | un document par fichier envoyé : `name`, `type` (MIME), `size`, `chunks`, `folder` (`products`, `categories`, `customizations`, `quotes`). Servi par l'API à l'adresse `/api/files/{id}` |
| `fileChunks` | contenu des fichiers en base64, découpé en morceaux de 700 Ko (`{id}_0`, `{id}_1`…) pour rester sous la limite de 1 Mo par document Firestore |
| `subcategories` | sous-catégories (Admin → Catégories → colonne « Sous-catégories ») : `categoryId`, `name`, `slug`, `order`, `active`. Titres affichés dans le panneau de la barre des catégories ; un produit s'y rattache par son champ `subcategoryId` |
| `suppliers` | fournisseurs (Admin → Achats & fournisseurs) : `name`, `contact`, `phone`, `email`, `address`, `city`, `ice`, `notes`. Réservé aux administrateurs ; un fournisseur qui a des achats ne peut pas être supprimé |
| `purchases` | achats de produits et de consommables : `number` (AC26xxxxx), `date`, `supplierId`, `supplierName`, `invoiceRef`, `items[]` (`type` produit/consommable, `label`, `productId` — obligatoire pour un produit, choisi parmi les produits à imprimer —, `categoryId`, `subcategoryId`, `options` — variante achetée, ex. `{ Anse: 'Rouge' }` —, `unit`, `quantity`, `unitPrice`, `lineTotal`), `subtotal`, `shipping`, `total`, `paymentStatus` (paye / partiel / a-payer), `amountPaid`, `paymentMethod`, `notes`. Totaux recalculés par le serveur |
| `stockMovements` | mouvements manuels de stock (Admin → Stock) : `key` (article), `label`, `kind` (sortie / entree / inventaire), `quantity`, `reason`, `note`, `date`. Le stock = achats − commandes confirmées (articles reliés au catalogue) − sorties ± entrées et inventaires |
| `stockSettings` | seuil d'alerte par article (id = clé de l'article) : `minQty` |
| `messageTemplates` | texte du message envoyé au client pour chaque statut (id = statut : pending, confirmed, in_production, shipped, delivered, cancelled) : `enabled`, `body` avec variables `{prenom}`, `{nom}`, `{commande}`, `{total}`, `{articles}`, `{ville}`, `{adresse}`, `{suivi}`, `{lien}`. Absent = texte par défaut |
| `messages` | messages envoyés ou à envoyer aux clients : `orderId`, `orderNumber`, `status`, `customerName`, `phone`, `body`, `channel` (whatsapp-api / manuel), `state` (sent / to_send / failed), `error`, `createdAt`, `sentAt` |
| `products` | prix, options, paliers, personnalisation, images… |
| `orders` | articles (prix figés), client, totaux, statut, historique |
| `quotes` | demandes de devis et messages, fichiers, estimation |
| `counters` | numérotation des commandes (SM…) et devis (DV…) |

## Mise en production

Le site et l'API sont hébergés séparément, tous deux gratuitement et sans carte bancaire :

| Partie | Hébergeur | Adresse |
|---|---|---|
| Site React (`client/dist`) | Firebase Hosting | https://sublimaroc-927c4.web.app |
| API Express (fonction `netlify/functions/api.mjs`) | Netlify | https://sublimaroc-api.netlify.app |

**API (Netlify)** : le site Netlify est relié au dépôt GitHub. À chaque `git push` sur `main`, Netlify
compile `server/` et redéploie la fonction (voir `netlify.toml`). Les variables se saisissent dans
*Site configuration → Environment variables* :

| Variable | Valeur |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | le JSON du compte de service, ou mieux sa version base64 sur une ligne (`project_id`, `client_email`, `private_key` suffisent) |
| `CLIENT_ORIGIN` | `https://sublimaroc-927c4.web.app,https://sublimaroc-927c4.firebaseapp.com` |
| `SITE_URL` | `https://sublimaroc-927c4.web.app` |
| `WHATSAPP_NUMBER`, `SHIPPING_FEE`, `FREE_SHIPPING_THRESHOLD` | comme dans `server/.env` |
| `WHATSAPP_PHONE_ID`, `WHATSAPP_TOKEN` | facultatif, envoi automatique des messages |

Limites d'une fonction Netlify, déjà prises en compte : environ 6 Mo par requête et par réponse
(les fichiers des clients de plus de 3 Mo sont envoyés et relus en plusieurs parties), 10 s par
requête, 4 Ko pour l'ensemble des variables d'environnement.

**Site (Firebase Hosting)** : l'adresse de l'API est fixée dans `client/.env.production`
(`VITE_API_URL`), intégrée au moment du build. Pour publier :

```bash
firebase deploy --only hosting     # compile le client (predeploy) puis publie client/dist
```

En local, rien ne change : `npm run dev` lance l'API sur le port 4000 et Vite la relaie sur `/api`.

## Structure

```
client/                React + TypeScript + Bootstrap (Vite)
  src/pages/           pages boutique (+ admin/ chargé à la demande)
  src/components/      en-tête, pied de page, cartes produit, formulaires…
  src/context/         panier, authentification, paramètres boutique
  src/lib/             API, prix, analyse STL, formatage
  src/styles/          thème Bootstrap (SCSS)
server/                API Express + TypeScript
  src/routes/          products, categories, orders, quotes, uploads, admin
  src/lib/store.ts     accès données : Firestore ou base démo JSON
  src/scripts/         seed, make-admin, catalogue d'exemple
firestore.rules        règles Firestore (accès direct refusé)
```

## Pistes d'évolution

- Paiement en ligne (CMI, carte bancaire)
- Notifications e-mail / SMS au client à chaque changement de statut
- Éditeur visuel de personnalisation (aperçu du design sur le produit)
- Codes promo, avis clients, version arabe (RTL)
- Pagination côté Firestore quand le volume de commandes devient important


## Messages clients (WhatsApp)

À chaque nouvelle commande et à chaque changement de statut, un message est préparé pour le client à partir du modèle écrit dans **Admin → Messages clients**.

- **Sans configuration** : le message est enregistré « à envoyer » ; un clic dans l'admin ouvre WhatsApp avec le texte déjà rempli.
- **Envoi automatique** : renseignez dans `server/.env` les identifiants d'un compte **WhatsApp Business Platform (Cloud API)** de Meta : `WHATSAPP_TOKEN` (jeton d'accès permanent d'un utilisateur système) et `WHATSAPP_PHONE_ID` (identifiant du numéro d'envoi). `SITE_URL` sert au lien de suivi.
- Règle de Meta : un message libre n'est accepté que dans les 24 h qui suivent le dernier message du client. Au-delà, Meta exige un *modèle approuvé* ; le message passe alors en « Échec » avec l'erreur de Meta et reste envoyable en un clic.

### Mesure d'audience et SEO
- Collection `analyticsDays` : un document par jour (`AAAA-MM-JJ`, fuseau du Maroc) avec des compteurs — visites, visiteurs, pages vues, ajouts au panier, pays, villes, sources, campagnes (`utm_campaign`), appareils, vues et paniers par produit. Aucune IP ni donnée personnelle ; robots et administrateurs exclus. Écrit par `POST /api/track`, lu par `GET /api/admin/marketing/analytics`.
- `GET /api/admin/marketing/seo` : score SEO de chaque fiche produit.
- `client/scripts/gen-sitemap.mjs` génère `sitemap.xml` et `robots.txt` à chaque compilation du site, à partir du catalogue en ligne.
