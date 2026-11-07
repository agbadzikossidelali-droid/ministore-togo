# Plan d'Architecture & d'Ingénierie — MINISTORE (Togo)

MINISTORE est une plateforme SaaS e-commerce multi-tenant conçue spécifiquement pour les réalités du commerce togolais (Lomé et villes de l'intérieur). Elle permet à tout commerçant de créer et gérer plusieurs boutiques en ligne, d'exposer son catalogue (vêtements, cosmétiques, électronique, alimentation, etc.), d'automatiser ses stocks et de recevoir des commandes fluides couplées à WhatsApp et aux moyens de paiement mobile locaux (Moov Money / Flooz et Yas / Mixx).

---

## Synthèse des Décisions Critiques Validées

> [!IMPORTANT]
> Les 4 décisions structurantes ci-dessous ont été arbitrées et validées pour orienter l'architecture initiale :

- **Format d'URL & Partage** : Format standard `/boutique/:slug` avec génération automatique de QR Code HD téléchargeable et liens de partage WhatsApp instantanés.
- **Parcours de Commande** : Approche **hybride** : panier web réactif complet (sélection variantes, adresses de livraison Togo ou retrait) + génération automatique du récapitulatif formaté sur WhatsApp vers le numéro du commerçant avec lien de suivi d'état de commande.
- **Paiements d'Abonnement (Flooz / Mixx)** : Soumission par le commerçant de la référence de transaction SMS + upload d'une capture d'écran du transfert, soumise à validation en 1 clic par le Super-Admin dans sa console de supervision.
- **Réservation des Stocks** : Réservation et décrémentation effectives dès la **confirmation manuelle de la commande par le commerçant**, avec restitution immédiate et automatique en cas d'annulation ou de rejet.

---

## 1. Vue d'Ensemble & Analyse de Faisabilité (Marché Togolais)

### 1.1 Contexte & Réalités Locales du Togo
1. **Écosystème Mobile & Connectivité** :
   - Plus de 85% du trafic e-commerce s'effectue sur smartphones Android à bande passante variable (réseaux 3G/4G Togocom et Moov Africa).
   - Impératif d'optimisation extrême des assets : compression d'images côté client avant envoi (WebP/JPEG max 200 Ko), mise en cache locale, zéro fioritures lourdes.
2. **Usages Commerciaux (WhatsApp Commerce)** :
   - WhatsApp est le canal commercial numéro 1 au Togo. MINISTORE ne remplace pas WhatsApp, il le structure : il apporte un catalogue ordonné, la traçabilité des stocks, les calculs de montants automatiques et un suivi d'état professionnel.
3. **Paiements Locaux** :
   - Monnaie exclusive : **Franc CFA (FCFA / XOF)**.
   - Les paiements de commandes s'effectuent de gré à gré (paiement à la livraison ou transfert direct Flooz/Mixx au numéro du commerçant).
   - Les abonnements SaaS sont payés aux numéros marchands officiels de MINISTORE avec vérification administrative au lancement, prévus pour une bascule transparente vers une passerelle d'agrégation (CinetPay, FedaPay, PayTech ou FeexPay) en phase 2.
4. **Logistique Locale & Adressage** :
   - Absence de système strict de codes postaux au Togo. Adressage par quartier / repères notables (ex: *Lomé - Tokoin Ramco*, *Agoè Assiyéyé*, *Bè Kpota*, *Adidogomé*, *Hédzranawoé*, *Kara Marché*, *Kpalimé Centre*).
   - Support natif de deux modes : **Livraison à domicile/bureau** (avec frais par zone/ville) et **Retrait en boutique (Click & Collect)**.

---

## 2. Architecture Système & Isolation Multi-Tenant

### 2.1 Diagramme Global d'Architecture

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 MINISTORE PLATFORM                                    │
└────────────────────────────────────────────────────────────────────────────────────────┘
          │                                 │                                 │
          ▼                                 ▼                                 ▼
┌───────────────────┐             ┌───────────────────┐             ┌───────────────────┐
│   ESPACE PUBLIC   │             │ ESPACE COMMERÇANT │             │ ESPACE SUPER-ADMIN│
│ (Acheteurs Togo)  │             │   (Multi-Stores)  │             │   (MINISTORE HQ)  │
│ - Vitrine /:slug  │             │ - Dashboard       │             │ - Validation Flooz│
│ - Panier & Variantes            │ - Gestion Produits│             │ - Gestion Stores  │
│ - Checkout + WA   │             │ - Commandes/Stock │             │ - Pilotes 30 j    │
│ - Suivi & Avis    │             │ - Abonnements     │             │ - Métriques SaaS  │
└─────────┬─────────┘             └─────────┬─────────┘             └─────────┬─────────┘
          │                                 │                                 │
          └────────────────────────┬────────┴─────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        FRONTEND REACT 19 + TAILWIND CSS V4                             │
│  - Palette : Blanc Pur (#FFF), Gris Doux (#F8FAFC), Bleu Togo (#1D4ED8), Nuit (#0F172A)│
│  - Typographie : Plus Jakarta Sans (Corps) + Outfit (Titres) + Tabular Nums (Prix)   │
│  - Responsive Android-First, Caching Firestore, Modal WhatsApp, Image Compression      │
└──────────────────────────────────┬─────────────────────────────────────────────────────┘
                                   │
        ┌──────────────────────────┴──────────────────────────┐
        ▼                                                     ▼
┌──────────────────────────────────────┐    ┌──────────────────────────────────────────┐
│      FIREBASE AUTHENTICATION         │    │           FIREBASE STORAGE               │
│ - Google Popup                       │    │ - /stores/{storeId}/products/{imgId}.webp│
│ - Email / Mot de passe               │    │ - /subscriptions/{subId}/proof_{ref}.jpg │
│ - Facebook (roadmap)                 │    │ - Quota & compression < 500 Ko / image   │
└──────────────────┬───────────────────┘    └─────────────────────┬────────────────────┘
                   │                                              │
                   └──────────────────────┬───────────────────────┘
                                          ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                             CLOUD FIRESTORE (ENTERPRISE)                               │
│                      Isolation Multi-Tenant par Store ID Strict                        │
│                                                                                        │
│  ┌────────────────────────┐  ┌────────────────────────┐  ┌────────────────────────┐    │
│  │     users/{userId}     │  │    stores/{storeId}    │  │ subscriptions/{subId}  │    │
│  │ - Profil commerçant    │  │ - Métadonnées boutique │  │ - Flooz / Mixx Réf     │    │
│  │ - Rôles & permissions  │  │ - Slug unique garanti  │  │ - Capture SMS preuve   │    │
│  │ - Stores possédés      │  │ - Statut & Plan actif  │  │ - Validation Admin     │    │
│  └────────────────────────┘  └───────────┬────────────┘  └────────────────────────┘    │
│                                          │                                             │
│       ┌──────────────────────────────────┴──────────────────────────────────┐          │
│       ▼                                  ▼                                  ▼          │
│  ┌────────────────────────┐         ┌────────────────────────┐         ┌───────────┐   │
│  │  .../products/{pId}    │         │  .../orders/{orderId}  │         │.../reviews│   │
│  │ - Tailles, Couleurs    │         │ - Lignes d'articles    │         │ - Avis    │   │
│  │ - Stock disponible     │         │ - Statut commande      │         │ - Note /5 │   │
│  │ - Prix FCFA & Promo    │         │ - Infos client & WA    │         │ - Commande│   │
│  └────────────────────────┘         └────────────────────────┘         │   vérifiée│   │
│                                                                        └───────────┘   │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Stratégie d'Isolation Multi-Tenant
1. **Cloisonnement au Niveau Firestore** :
   - Chaque entité de données commerciale vit sous l'arborescence dédiée `stores/{storeId}/...`.
   - Les requêtes d'un commerçant sont toujours bornées par son `storeId` authentifié.
   - Les règles de sécurité Firestore interdisent formellement à un commerçant A de lire ou manipuler les commandes, stocks ou revenus du commerçant B.
2. **Unicité des Slugs Publics** :
   - Collection centrale `store_slugs/{slug}` agissant comme registre verrouillé en écriture atomique (Transaction Firestore) :
     `{ storeId: "...", ownerId: "...", createdAt: timestamp }`.
   - Empêche les collisions et usurpations d'URL publiques au Togo (ex: `/boutique/lome-fashion`).
3. **Plafond Multi-Boutiques par Compte** :
   - Tout utilisateur peut créer **1 boutique Gratuite** (10 produits).
   - Pour créer des boutiques additionnelles ou lever les plafonds, chaque boutique souscrit son propre abonnement indépendant.

---

## 3. Spécification des 3 Espaces & Écrans

### 3.1 Espace Client & Acheteur (Public / Mobile-First)
- **Écran Accueil Boutique (`/boutique/:slug`)** :
  - En-tête : Logo/Bannière, nom de la boutique, quartier/ville (Togo), badge officiel si Starter/Business, contact direct WhatsApp/Appel.
  - Sélecteur de Catégories : Puces de filtrage horizontales tactiles.
  - Grille Produits (2 colonnes Android) : Image optimisée, nom, prix en FCFA (chiffres tabulaires), disponibilité en stock, bouton d'ajout rapide.
- **Fiche Produit (Modal / Vue Dédiée)** :
  - Galerie photos, sélecteur de variantes interactif (tailles : S, M, L, XL, 42, 44... ; couleurs avec pastilles visuelles), indicateur de stock restant.
  - Boutons d'action : "Ajouter au Panier" ou "Commander directement sur WhatsApp".
- **Panier & Tunnel de Commande** :
  - Tiroir coulissant (Drawer) récapitulant les articles, quantités et sous-total.
  - Choix du mode : "Livraison à domicile/bureau" (sélection de la zone de Lomé/ville + repère précis) ou "Retrait sur place".
  - Saisie coordonnées acheteur : Nom complet, Téléphone togolais (90/91/92/93/70/71...), note optionnelle.
  - Choix de commande avec ou sans compte acheteur.
- **Confirmation & Génération WhatsApp** :
  - Message récapitulatif généré instantanément avec lien de redirection direct vers l'application WhatsApp du commerçant :
    ```text
    Bonjour [Nom Boutique], je souhaite finaliser ma commande #MN-8492 passée sur MINISTORE :
    - 2x Robe Wax Africaine (Taille M, Bleu) : 16 000 FCFA
    - 1x Sandales Cuir (Pointure 41) : 9 000 FCFA
    Total : 25 000 FCFA
    Mode : Livraison à Lomé (Tokoin Ramco, face pharmacie)
    Client : Jean Mensah (Tél: +228 90 XX XX XX)
    Suivi : https://ministore.tg/suivi/MN-8492
    ```
- **Écran Suivi de Commande & Avis (`/suivi/:orderCode`)** :
  - Jauge visuelle de statut (En attente → Confirmée → En préparation → Prête → Livrée/Récupérée).
  - Après livraison ou retrait effectif : activation du formulaire d'évaluation (Note 1 à 5 étoiles, commentaire, publication sur la fiche boutique).

### 3.2 Espace Commerçant (Merchant Hub)
- **Sélecteur de Boutiques & Création** :
  - Menu déroulant permettant de basculer instantanément entre ses différentes boutiques.
  - Modal de création d'une nouvelle boutique : Nom, slug personnalisé, secteur d'activité, ville/quartier, numéro WhatsApp de réception des commandes.
- **Tableau de Bord Commercial** :
  - KPI synthétiques : Chiffre d'affaires estimé, commandes du jour, alertes stock faible, visites de la boutique.
  - Raccourci de partage : Lien unique de la boutique, bouton copie rapide, téléchargement du QR Code officiel MINISTORE pour impression vitrine/flyers.
- **Gestion du Catalogue & Variantes** :
  - Liste des produits avec statut de publication, niveau de stock en direct et filtres par secteur.
  - Formulaire Produit complet : Titre, description, catégorie, prix normal, prix promo, gestion multi-variantes (matrices de stock par taille/couleur), upload multi-images avec recadrage et compression locale.
  - Blocage automatique si le quota du plan (ex: 10 produits pour l'offre Gratuite) est atteint.
- **Gestion des Commandes & Stocks** :
  - Onglets par statut : *En attente*, *Confirmée*, *En préparation*, *Prête*, *Livrée*, *Récupérée*, *Annulée*, *Refusée*.
  - Boutons d'action unifiés :
    - "Confirmer la commande" -> Déclenche la réservation ferme du stock.
    - "Refuser / Annuler" -> Libère automatiquement le stock s'il avait été réservé.
    - "Marquer comme Livrée / Récupérée" -> Clôture la vente et ouvre l'éligibilité aux avis clients.
- **Gestion de l'Abonnement de la Boutique** :
  - Affichage de l'offre en cours (Gratuit, Starter, Business ou Pilote 30j restant).
  - Interface de souscription / renouvellement : choix Mensuel ou Annuel (avec 2 mois offerts).
  - Instructions de paiement Mobile Money Togo :
    - Numéros Flooz (Moov) et Mixx (Yas) officiels de MINISTORE.
    - Champs de saisie : Numéro émetteur, ID / Référence de transaction SMS, upload de la capture d'écran.
    - Historique des factures et reçus validés par l'administration.
- **Paramètres de la Boutique** :
  - Horaires, politique de livraison (zones desservies et frais associés à Lomé/villes), message de bienvenue personnalisé.

### 3.3 Espace Super-Administrateur (MINISTORE HQ)
- **Console d'Approbation des Abonnements Flooz & Mixx** :
  - File d'attente des paiements soumis en temps réel.
  - Visualisation de la capture d'écran du SMS de transfert et de l'ID de transaction.
  - Actions en 1 clic : "Valider le paiement" (active instantanément le plan Starter/Business avec calcul précis de la date d'expiration) ou "Rejeter avec motif" (notification au commerçant).
- **Supervision & Modération des Boutiques** :
  - Annuaire global de toutes les boutiques créées au Togo, triées par secteur, propriétaire et statut d'abonnement.
  - Activation manuelle du **Pilote Gratuit 30 jours** pour les commerçants VIP ou partenaires sélectionnés.
  - Possibilité de suspendre une boutique en cas de fraude ou de non-respect des règles.
- **Métriques Globales Plateforme** :
  - Nombre total de boutiques actives, volume de commandes générées, conversion des pilotes vers les offres payantes, répartition Flooz vs Mixx.

---

## 4. Modèle de Données Firestore

### 4.1 Entités & Schémas

```typescript
// users/{userId}
interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phoneNumber?: string;
  photoURL?: string;
  role: 'merchant' | 'admin';
  ownedStoreIds: string[];
  createdAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}

// stores/{storeId}
interface Store {
  id: string;
  ownerId: string;
  name: string;
  slug: string; // Ex: "lome-glamour"
  description: string;
  sector: 'vetements' | 'chaussures' | 'sacs' | 'cosmetiques' | 'electronique' | 'alimentation' | 'maison' | 'materiaux' | 'autres';
  logoUrl?: string;
  bannerUrl?: string;
  whatsappNumber: string; // Ex: "+22890123456"
  callNumber?: string;
  city: string; // "Lomé", "Kara", "Sokodé", "Kpalimé", etc.
  neighborhood: string; // "Tokoin", "Agoè", etc.
  addressDetails: string;
  deliverySettings: {
    pickupEnabled: boolean;
    homeDeliveryEnabled: boolean;
    zones: Array<{ zoneName: string; feeXOF: number; estimatedTime: string }>;
  };
  subscription: {
    plan: 'free' | 'starter' | 'business';
    status: 'active' | 'trial' | 'expired' | 'pending_verification';
    trialEndDate?: FirebaseFirestore.Timestamp;
    currentPeriodEnd?: FirebaseFirestore.Timestamp;
    maxProducts: number; // 10 (Free), 50 (Starter), 1000 (Business)
  };
  metrics: {
    totalOrders: number;
    totalRevenueXOF: number;
    viewsCount: number;
    ratingAvg: number;
    reviewCount: number;
  };
  isActive: boolean;
  createdAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}

// stores/{storeId}/products/{productId}
interface Product {
  id: string;
  storeId: string;
  title: string;
  description: string;
  category: string;
  priceXOF: number;
  compareAtPriceXOF?: number; // Prix barré
  isPublished: boolean;
  images: Array<{ id: string; url: string; isMain: boolean }>;
  hasVariants: boolean;
  options?: Array<{ name: string; values: string[] }>; // Ex: "Taille", ["S", "M", "L"]
  variants?: Array<{
    id: string;
    combination: Record<string, string>; // {"Taille": "M", "Couleur": "Bleu"}
    stockQuantity: number;
    reservedQuantity: number;
    priceXOF?: number;
    sku?: string;
  }>;
  stockQuantity: number; // Global si pas de variante
  reservedQuantity: number;
  lowStockThreshold: number;
  createdAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}

// stores/{storeId}/orders/{orderId}
interface Order {
  id: string;
  orderCode: string; // Ex: "MN-7842"
  storeId: string;
  customerId?: string; // Optionnel (commandes sans compte autorisées)
  customerInfo: {
    fullName: string;
    phone: string; // Format Togo
    email?: string;
    deliveryAddress?: string;
    city: string;
    neighborhood: string;
    notes?: string;
  };
  items: Array<{
    productId: string;
    variantId?: string;
    title: string;
    variantLabel?: string;
    unitPriceXOF: number;
    quantity: number;
    totalPriceXOF: number;
    imageUrl?: string;
  }>;
  deliveryMode: 'pickup' | 'delivery';
  deliveryFeeXOF: number;
  subtotalXOF: number;
  totalXOF: number;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'picked_up' | 'cancelled' | 'rejected';
  rejectionReason?: string;
  stockReserved: boolean;
  source: 'web_direct' | 'whatsapp';
  createdAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}

// stores/{storeId}/reviews/{reviewId}
interface Review {
  id: string;
  storeId: string;
  orderId: string; // Preuve d'achat vérifiée
  customerName: string;
  rating: number; // 1 à 5
  comment: string;
  isPublished: boolean;
  createdAt: FirebaseFirestore.Timestamp;
}

// subscriptions_payments/{paymentId}
interface SubscriptionPayment {
  id: string;
  storeId: string;
  merchantId: string;
  plan: 'starter' | 'business';
  period: 'monthly' | 'yearly';
  amountXOF: number; // 1 500, 15 000, 3 000 ou 30 000
  provider: 'moov_flooz' | 'yas_mixx';
  senderPhoneNumber: string;
  transactionReference: string; // ID reçu par SMS
  screenshotProofUrl: string;
  status: 'submitted' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedByAdminId?: string;
  reviewedAt?: FirebaseFirestore.Timestamp;
  createdAt: FirebaseFirestore.Timestamp;
}
```

---

## 5. Matrice Détaillée des Abonnements & Offres

| Caractéristiques | Gratuit (Freemium) | Starter (Croissance) | Business (Pro & Équipes) | Pilote Découverte 30j |
| :--- | :--- | :--- | :--- | :--- |
| **Tarif Mensuel** | **0 FCFA** | **1 500 FCFA / mois** | **3 000 FCFA / mois** | **0 FCFA pendant 30 jours** |
| **Tarif Annuel** | 0 FCFA | **15 000 FCFA / an** (2 mois off) | **30 000 FCFA / an** (2 mois off) | - |
| **Produits publiés max** | **10 produits** | **50 produits** | **Illimité (jusqu'à 1 000)** | Équivalent Starter (50) |
| **Variantes (Tailles/Couleurs)** | Basique (1 option) | Multi-variantes complètes | Multi-variantes complètes | Complètes |
| **Images par produit** | 2 photos max | 5 photos max | 8 photos max | 5 photos max |
| **QR Code & Partage** | Standard PNG | HD personnalisable | HD Haute Résolution Vectoriel | HD |
| **Statistiques & Rapports** | Vues globales | Vues + Ventes 30 jours | Tableau analytique complet + Export CSV | Vues + Ventes 30j |
| **Badge de Confiance** | Non | Badge Commerçant Actif | Badge Certifié MINISTORE Pro | Badge Pilote Vérifié |
| **Support Commerçant** | Communautaire | WhatsApp Standard | WhatsApp Prioritaire Dédié | WhatsApp Prioritaire |
| **Commission sur ventes** | **0%** | **0%** | **0%** | **0%** |
| **Issue à l'échéance** | À vie | Rétrogradation Gratuit si non renouvelé | Rétrogradation Gratuit si non renouvelé | Rétrogradation automatique Gratuit |

---

## 6. Gestion des Stocks, Concurrence & Machine à États des Commandes

### 6.1 Règles Strictes de Réservation
1. **Commande Créée (Statut `pending`)** :
   - Le stock **n'est pas décrémenté** immédiatement afin d'éviter qu'un panier fantôme ou un message WhatsApp non finalisé ne bloque les articles pour les autres clients togolais.
   - Les disponibilités sont vérifiées lors de la validation du panier.
2. **Commande Confirmée par le Commerçant (Statut `confirmed`)** :
   - Le commerçant vérifie la disponibilité effective et clique sur "Confirmer la commande".
   - Une **Transaction Firestore Atomique** réserve les quantités :
     `variant.stockQuantity -= qty` et `variant.reservedQuantity += qty`.
   - Si un article est devenu indisponible entre-temps en raison d'une commande concurrente, la transaction échoue avec un message explicite : *"Stock insuffisant pour [Article]"*.
3. **Annulation ou Refus (Statuts `cancelled` ou `rejected`)** :
   - Si la commande était à l'état `confirmed`, `preparing` ou `ready`, la transaction restitue immédiatement les quantités :
     `variant.stockQuantity += qty` et `variant.reservedQuantity -= qty`.
   - Aucune perte de marchandise.
4. **Vente Finalisée (Statuts `delivered` ou `picked_up`)** :
   - Le stock réservé est purgé définitivement (`variant.reservedQuantity -= qty`), la commande est verrouillée comme terminée.

### 6.2 Machine à États

```
          ┌────────────────────────────────────────────────────────┐
          │                    EN ATTENTE (pending)                 │
          └─────────────────┬──────────────────┬───────────────────┘
                            │ (Refus)          │ (Confirmation)
                            ▼                  ▼
              ┌────────────────────┐   ┌───────────────────────────┐
              │  REFUSÉE (rejected)│   │    CONFIRMÉE (confirmed)   │
              └────────────────────┘   │ *Réservation ferme stock* │
                                       └─────────────┬─────────────┘
                                                     │
                                                     ▼
                                       ┌───────────────────────────┐
                                       │ EN PRÉPARATION (preparing)│
                                       └─────────────┬─────────────┘
                                                     │
                                                     ▼
                                       ┌───────────────────────────┐
                                       │       PRÊTE (ready)       │
                                       └───────┬───────────┬───────┘
                               (Livraison)     │           │ (Retrait)
                                               ▼           ▼
                               ┌───────────────────┐   ┌───────────────────┐
                               │ LIVRÉE (delivered)│   │RÉCUPÉRÉE(picked_up│
                               └───────────────────┘   └───────────────────┘
                               (Éligible Avis Client)  (Éligible Avis Client)
```

---

## 7. Sécurité, Rôles & Règles Firestore (ABAC)

### 7.1 Principes de Sécurité Non Négociables
1. **Master Gate Pattern** :
   - Pour toute opération sur `stores/{storeId}/products/{productId}` ou `stores/{storeId}/orders/{orderId}`, la règle vérifie que `request.auth.uid == get(/databases/$(database)/documents/stores/$(storeId)).data.ownerId`.
2. **Sanctuarisation des Champs Système** :
   - Le commerçant **ne peut pas modifier lui-même** le champ `subscription.status`, `subscription.plan` ou `subscription.maxProducts`.
   - Seul un compte validé présent dans la collection `/admins/{adminUid}` a le privilège d'écrire ou mettre à jour ces valeurs lors de la validation d'un paiement Flooz/Mixx.
3. **Protection des Données Personnelles (PII)** :
   - Les coordonnées des clients (téléphone, adresse de livraison précise) dans les commandes ne sont visibles **que** par le commerçant propriétaire de la boutique concernée et l'acheteur lui-même.
4. **Validation des Payloads (Anti-Update Gap)** :
   - Vérification de la taille des chaînes (`title.size() <= 120`), bornes numériques (`priceXOF > 0`), et expressions régulières pour les numéros de téléphone togolais.

---

## 8. Intégration Flooz / Mixx & Évolution vers Passerelle Automatisée

### 8.1 Phase 1 : Validation Manuelle Sécurisée (Lancement)
1. Le commerçant choisit son opérateur :
   - **Moov Money (Flooz)** : Transfert vers le numéro marchand MINISTORE Moov.
   - **Yas (Mixx)** : Transfert vers le numéro marchand MINISTORE Yas.
2. Le commerçant reçoit le SMS de débit de l'opérateur avec le code de référence officiel (ex: `TXN20261103.8472`).
3. Dans son interface MINISTORE, il saisit son numéro émetteur, colle la référence et attache une capture d'écran du SMS.
4. Le statut passe en `pending_verification`.
5. L'administrateur MINISTORE reçoit une alerte dans sa console, vérifie la réception réelle des fonds sur son terminal Flooz/Mixx, et clique sur **Valider**.
6. La boutique passe automatiquement en statut `active` et le quota est étendu immédiatement.

### 8.2 Phase 2 : Automatisation par Passerelle Agréée (Évolution)
- L'architecture isole ce processus dans un service abstrait `SubscriptionPaymentGateway`.
- En phase 2, ce service appellera l'API Webhook d'un agrégateur (ex: CinetPay Togo ou FedaPay) pour déclencher l'activation automatique sans intervention humaine.

---

## 9. Stratégie d'Optimisation des Médias (Firebase Storage)

1. **Compression Côté Client Obligatoire** :
   - Utilisation de Canvas API pour redimensionner toute photo prise avec un smartphone à un maximum de **1200x1200px** et compression en WebP (qualité 0.82) avant upload.
   - Poids moyen réduit de 5 Mo à moins de 150 Ko : économie majeure de forfait data pour le commerçant togolais et chargement ultra-rapide pour l'acheteur.
2. **Chemins de Stockage Cloisonnés** :
   - `/stores/{storeId}/products/{filename}`
   - `/subscriptions/{storeId}/{paymentId}_{filename}`
3. **Règles Storage** :
   - Upload produit restreint au propriétaire de la boutique (`request.auth.uid == storeOwnerId`).
   - Taille maximale de fichier autorisée : 1 Mo par image.

---

## 10. Plan de Réalisation par Phases de Développement

### Phase 1 : Socle Technique & Authentification Multi-Rôles
- Mise en place du modèle TypeScript complet et des contextes d'authentification (Google Popup & Email/Password).
- Gestion des profils marchands et détection du statut Super-Admin.
- Système de routage propre (`/`, `/dashboard`, `/boutique/:slug`, `/suivi/:orderCode`, `/admin`).

### Phase 2 : Moteur Multi-Boutiques & Catalogue Produits
- Création et paramétrage d'une boutique (nom, slug unique vérifié, quartier/ville, WhatsApp).
- Moteur de gestion des produits : formulaires avec variantes (tailles, couleurs), gestion des stocks et compression locale des photos.
- Application des plafonds d'abonnements (blocage à 10 produits pour l'offre Gratuite).

### Phase 3 : Vitrine Publique & Parcours Acheteur Android-First
- Rendu de la vitrine `/boutique/:slug` optimisée pour mobile Android.
- Moteur de recherche et filtres par catégories.
- Panier dynamique, sélection des variantes et modal de tunnel de commande (avec ou sans compte).
- Générateur du message de commande formaté pour WhatsApp avec lien direct d'ouverture.

### Phase 4 : Traitement des Commandes & Gestion Transactionnelle des Stocks
- Tableau de bord des commandes commerçant avec filtres par statuts.
- Logique de réservation transactionnelle du stock à la confirmation.
- Restitution automatique en cas d'annulation ou refus.
- Page de suivi de commande en direct pour le client avec possibilité de laisser un avis post-livraison.

### Phase 5 : Module d'Abonnement, Validation Flooz/Mixx & Espace Super-Admin
- Écran de souscription commerçant avec instructions Flooz & Mixx.
- Formulaire de soumission de preuve de paiement (ID de transaction + capture).
- Console Super-Admin pour la revue des paiements et validation en un clic.
- Système de pilote 30 jours gratuit avec rétrogradation gracieuse en fin de période.

### Phase 6 : Tests End-to-End, Sécurité Firestore & Préparation Lancement
- Tests de non-régression sur la concurrence de commande et réservation de stock.
- Audit de sécurité des règles Firestore (ABAC).
- Génération des QR Codes HD et tests sur réseaux mobiles togolais réels.

---

## 11. Analyse des Risques & Dépendances

| Risque Identifié | Impact | Stratégie d'Atténuation dans MINISTORE |
| :--- | :--- | :--- |
| **Pannes ou lenteurs temporaires des réseaux mobiles togolais** | Moyen | Caching local Firestore (`cacheSizeBytes`), UI optimistische, réduction drastique de la taille des pages (< 500 Ko). |
| **Commandes fantômes ou faux clients sur WhatsApp** | Moyen | Traçabilité de l'adresse IP/téléphone, confirmation manuelle par le commerçant avant décrémentation de stock, notation des acheteurs récurrents. |
| **Fraude aux fausses références de paiement Flooz/Mixx** | Élevé | Validation manuelle par l'administrateur avec vérification du relevé bancaire/SMS du compte récepteur avant toute activation de plan payant. |
| **Oubli de renouvellement de l'abonnement par le commerçant** | Faible | Délais de grâce de 3 jours, notifications d'alerte, rétrogradation automatique vers l'offre Gratuite sans suppression des produits (seuls les 10 premiers restent publiés). |
| **Concurrence de stock sur le dernier article disponible** | Élevé | Transactions Firestore atomiques garantissant qu'un seul commerçant/client peut valider la quantité restante. |

---

## 12. Décisions Restantes Avant Implémentation

1. **Numéros Marchands Officiels** : Indiquer les numéros de réception Moov Money / Flooz et Yas / Mixx dédiés à MINISTORE qui seront affichés aux commerçants.
2. **Email de l'Administrateur Initial** : Définir l'email du Super-Admin pour initialiser les privilèges du panneau de gestion (`agbadzikossidelali@gmail.com` par défaut).
3. **Périmètre du Pilote 30 Jours** : Confirmer si le pilote 30 jours s'applique automatiquement à toute première boutique créée ou uniquement sur invitation manuelle de l'admin.
