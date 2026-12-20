import { getPlanAmountXOF, SUBSCRIPTION_PLANS } from '../config/pricingPlans';
import { isValidOrderStatusTransition, validateAndComputeOrder } from './orderValidation';
import { validatePaymentSubmissionPayload } from './paymentSecurity';
import {
  buildActivatedPaidSubscription,
  buildFreeSubscription,
  buildInitialTrialSubscription,
  buildPilotTrialSubscription,
  resolveEffectiveSubscription,
  resolveSubscriptionAfterPaymentRejection
} from './subscriptionUtils';
import {
  Order,
  OrderStatus,
  Product,
  Review,
  Store,
  SubscriptionPayment,
  UserProfile,
  WishlistItemSnapshot
} from '../types';
import { isValidPublicImageUrl } from './urlValidation';

const STORAGE_KEYS = {
  STORES: 'ministore_togo_stores_v1',
  PRODUCTS: 'ministore_togo_products_v1',
  ORDERS: 'ministore_togo_orders_v1',
  REVIEWS: 'ministore_togo_reviews_v1',
  PAYMENTS: 'ministore_togo_payments_v1',
  USERS: 'ministore_togo_users_v1',
  CURRENT_USER: 'ministore_togo_current_user_v1',
  WISHLIST: 'ministore_togo_wishlist_v1',
  WISHLIST_ITEMS: 'ministore_togo_wishlist_items_v1'
};

// Realistic Togolese Seed Data
const INITIAL_STORES: Store[] = [
  {
    id: 'store_lome_glamour',
    ownerId: 'merchant_delali',
    ownerEmail: 'agbadzikossidelali@gmail.com',
    name: 'Lomé Glamour & Wax',
    slug: 'lome-glamour',
    description: 'Boutique de haute couture et prêt-à-porter en pagne wax et lin raffiné. Confection artisanale togolaise pour femmes et hommes élégants.',
    sector: 'vetements',
    logoUrl: '/assets/ministore-logo.png',
    bannerUrl: '/assets/showcase/showcase-wax-fashion.jpg',
    whatsappNumber: '+22890123456',
    callNumber: '+22890123456',
    city: 'Lomé',
    neighborhood: 'Tokoin Ramco',
    addressDetails: 'Boulevard du 13 Janvier, Face Pharmacie Ramco',
    floozNumber: '+22899123456',
    mixxNumber: '+22890123456',
    deliverySettings: {
      pickupEnabled: true,
      pickupAddress: 'Boutique Tokoin Ramco (Ouvert lun-sam 8h30 - 19h00)',
      homeDeliveryEnabled: true,
      zones: [
        { id: 'zone_lome_centre', name: 'Lomé Intra-Muros (Tokoin, Déckon, Bè, Nukafu)', feeXOF: 1000, estimatedTime: '2h à 4h' },
        { id: 'zone_lome_nord', name: 'Banlieue Nord (Agoè, Kégué, Cacavéli)', feeXOF: 1500, estimatedTime: '3h à 5h' },
        { id: 'zone_interieur', name: 'Villes de l’Intérieur (Kpalimé, Atakpamé, Kara)', feeXOF: 3000, estimatedTime: '24h à 48h' }
      ]
    },
    subscription: {
      plan: 'starter',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 25 * 86400000).toISOString(),
      maxProducts: 50,
      monthlyPriceXOF: 1500,
      yearlyPriceXOF: 15000
    },
    metrics: {
      totalOrders: 38,
      totalRevenueXOF: 456000,
      viewsCount: 1420,
      ratingAvg: 4.9,
      reviewCount: 14
    },
    isActive: true,
    createdAt: new Date(Date.now() - 60 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'store_kegue_tech',
    ownerId: 'merchant_koffi',
    ownerEmail: 'koffi.tech@gmail.com',
    name: 'Kégué Tech & Accessoires',
    slug: 'kegue-tech',
    description: 'Smartphones d’origine, écouteurs sans fil, chargeurs ultra-rapides GaN et accessoires informatiques garantis à Lomé.',
    sector: 'electronique',
    logoUrl: '/assets/ministore-logo.png',
    bannerUrl: '/assets/showcase/showcase-lome-electronics.jpg',
    whatsappNumber: '+22891234567',
    callNumber: '+22891234567',
    city: 'Lomé',
    neighborhood: 'Kégué (Stade)',
    addressDetails: 'Carrefour Stade de Kégué, Immeuble vitré',
    floozNumber: '+22898234567',
    mixxNumber: '+22891234567',
    deliverySettings: {
      pickupEnabled: true,
      pickupAddress: 'Showroom Kégué, face station Shell',
      homeDeliveryEnabled: true,
      zones: [
        { id: 'zone_lome_tout', name: 'Tout Lomé express par coursier moto', feeXOF: 1500, estimatedTime: '1h à 3h' },
        { id: 'zone_interieur', name: 'Expédition par courrier (Sokodé, Kara)', feeXOF: 2500, estimatedTime: '24h' }
      ]
    },
    subscription: {
      plan: 'free',
      status: 'active',
      maxProducts: 10,
      monthlyPriceXOF: 0,
      yearlyPriceXOF: 0
    },
    metrics: {
      totalOrders: 19,
      totalRevenueXOF: 285000,
      viewsCount: 890,
      ratingAvg: 4.8,
      reviewCount: 7
    },
    isActive: true,
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'store_bio_terroir',
    ownerId: 'merchant_afia',
    ownerEmail: 'afia.terroir@gmail.com',
    name: 'Assigamé Délices & Bio Togo',
    slug: 'assigame-delices',
    description: 'Épicerie fine de produits du terroir togolais : Gari Sohoui blanc de qualité supérieure, miel pur des plateaux et épices naturelles.',
    sector: 'alimentation',
    logoUrl: '/assets/ministore-logo.png',
    bannerUrl: '/assets/showcase/showcase-togo-terroir.jpg',
    whatsappNumber: '+22892345678',
    callNumber: '+22892345678',
    city: 'Lomé',
    neighborhood: 'Grand Marché (Assigamé)',
    addressDetails: 'Rue du Commerce, Allée des Épices, Assigamé',
    deliverySettings: {
      pickupEnabled: true,
      pickupAddress: 'Kiosque Assigamé Hall A',
      homeDeliveryEnabled: true,
      zones: [
        { id: 'zone_lome_standard', name: 'Livraison Lomé à domicile', feeXOF: 1000, estimatedTime: 'Même jour' }
      ]
    },
    subscription: {
      plan: 'business',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 180 * 86400000).toISOString(),
      maxProducts: 1000,
      monthlyPriceXOF: 3000,
      yearlyPriceXOF: 30000
    },
    metrics: {
      totalOrders: 64,
      totalRevenueXOF: 512000,
      viewsCount: 2310,
      ratingAvg: 5.0,
      reviewCount: 22
    },
    isActive: true,
    createdAt: new Date(Date.now() - 90 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod_wax_robe_sirene',
    storeId: 'store_lome_glamour',
    title: 'Robe Sirène en Pagne Wax Vlisco & Dentelle Bleue',
    description: 'Sublime robe de soirée taillée sur mesure dans un coton wax haute qualité. Finition soignée avec découpe asymétrique et manches en dentelle perlée. Idéale pour mariages, galas et sorties chics.',
    category: 'Robes de Cérémonie',
    priceXOF: 22000,
    compareAtPriceXOF: 26000,
    isPublished: true,
    images: [
      { id: 'img_1', url: '/assets/showcase/prod-wax-dress.jpg', isMain: true },
      { id: 'img_2', url: '/assets/showcase/showcase-wax-fashion.jpg', isMain: false }
    ],
    hasVariants: true,
    options: [
      { name: 'Taille', values: ['S', 'M', 'L', 'XL'] },
      { name: 'Couleur Principale', values: ['Bleu Indigo & Or', 'Émeraude & Jaune'] }
    ],
    variants: [
      { id: 'var_s_bleu', combination: { 'Taille': 'S', 'Couleur Principale': 'Bleu Indigo & Or' }, stockQuantity: 4, reservedQuantity: 0, priceXOF: 22000 },
      { id: 'var_m_bleu', combination: { 'Taille': 'M', 'Couleur Principale': 'Bleu Indigo & Or' }, stockQuantity: 6, reservedQuantity: 1, priceXOF: 22000 },
      { id: 'var_l_bleu', combination: { 'Taille': 'L', 'Couleur Principale': 'Bleu Indigo & Or' }, stockQuantity: 3, reservedQuantity: 0, priceXOF: 22000 },
      { id: 'var_xl_bleu', combination: { 'Taille': 'XL', 'Couleur Principale': 'Bleu Indigo & Or' }, stockQuantity: 2, reservedQuantity: 0, priceXOF: 22000 },
      { id: 'var_m_vert', combination: { 'Taille': 'M', 'Couleur Principale': 'Émeraude & Jaune' }, stockQuantity: 5, reservedQuantity: 0, priceXOF: 22000 }
    ],
    stockQuantity: 20,
    reservedQuantity: 1,
    lowStockThreshold: 3,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'prod_chemise_homme_mao',
    storeId: 'store_lome_glamour',
    title: 'Chemise Homme Col Mao en Lin Brodé Main',
    description: 'Chemise moderne légère et respirante, adaptée au climat togolais. Coupe ajustée avec de discrètes broderies traditionnelles le long de la boutonnière.',
    category: 'Mode Homme',
    priceXOF: 14500,
    compareAtPriceXOF: 17000,
    isPublished: true,
    images: [
      { id: 'img_chem_1', url: '/assets/showcase/prod-woven-basket.jpg', isMain: true }
    ],
    hasVariants: true,
    options: [
      { name: 'Taille', values: ['M', 'L', 'XL', 'XXL'] },
      { name: 'Coloris', values: ['Blanc Cassé', 'Bleu Ciel', 'Beige Sable'] }
    ],
    variants: [
      { id: 'var_chem_m_blanc', combination: { 'Taille': 'M', 'Coloris': 'Blanc Cassé' }, stockQuantity: 5, reservedQuantity: 0 },
      { id: 'var_chem_l_blanc', combination: { 'Taille': 'L', 'Coloris': 'Blanc Cassé' }, stockQuantity: 8, reservedQuantity: 0 },
      { id: 'var_chem_xl_bleu', combination: { 'Taille': 'XL', 'Coloris': 'Bleu Ciel' }, stockQuantity: 4, reservedQuantity: 0 }
    ],
    stockQuantity: 17,
    reservedQuantity: 0,
    lowStockThreshold: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'prod_sac_cuir_togo',
    storeId: 'store_lome_glamour',
    title: 'Sac Cabas en Cuir Véritable et Empiècement Pagne Kente',
    description: 'Maroquinerie de luxe confectionnée à Lomé. Cuir tanné localement très résistant avec anses renforcées et doublure en tissu Kente authentique.',
    category: 'Maroquinerie',
    priceXOF: 18000,
    isPublished: true,
    images: [
      { id: 'img_sac_1', url: '/assets/showcase/prod-leather-bag.jpg', isMain: true }
    ],
    hasVariants: false,
    stockQuantity: 7,
    reservedQuantity: 0,
    lowStockThreshold: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  // Kégué Tech Products
  {
    id: 'prod_ecouteurs_anc_tws',
    storeId: 'store_kegue_tech',
    title: 'Écouteurs Sans Fil TWS Bluetooth 5.3 avec Réduction Active du Bruit',
    description: 'Son cristallin avec basses puissantes. Autonomie de 32 heures avec le boîtier de recharge. Résistant à la sueur et aux éclaboussures IPX5. Compatible Android et iOS.',
    category: 'Audio & Casques',
    priceXOF: 13500,
    compareAtPriceXOF: 16000,
    isPublished: true,
    images: [
      { id: 'img_tws_1', url: '/assets/showcase/prod-tech-earbuds.jpg', isMain: true }
    ],
    hasVariants: true,
    options: [
      { name: 'Couleur', values: ['Noir Mat', 'Blanc Brillant'] }
    ],
    variants: [
      { id: 'var_tws_noir', combination: { 'Couleur': 'Noir Mat' }, stockQuantity: 12, reservedQuantity: 0 },
      { id: 'var_tws_blanc', combination: { 'Couleur': 'Blanc Brillant' }, stockQuantity: 9, reservedQuantity: 0 }
    ],
    stockQuantity: 21,
    reservedQuantity: 0,
    lowStockThreshold: 4,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'prod_chargeur_gan_65w',
    storeId: 'store_kegue_tech',
    title: 'Chargeur Ultra Rapide GaN 65W Multi-Ports (2x Type-C + 1x USB-A)',
    description: 'Rechargez simultanément votre smartphone, tablette et PC portable. Technologie GaN anti-surchauffe avec protection contre les coupures et variations de tension électrique.',
    category: 'Chargeurs & Câbles',
    priceXOF: 11000,
    isPublished: true,
    images: [
      { id: 'img_gan_1', url: '/assets/showcase/prod-tech-charger.jpg', isMain: true }
    ],
    hasVariants: false,
    stockQuantity: 15,
    reservedQuantity: 0,
    lowStockThreshold: 3,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  // Assigamé Délices Products
  {
    id: 'prod_gari_sohoui_bio',
    storeId: 'store_bio_terroir',
    title: 'Gari Sohoui de Kloto Extra Raffiné (Sac de 5 kg)',
    description: 'Le fameux Gari blanc togolais ultra fin, croustillant et naturellement acidulé, préparé artisanalement dans la préfecture de Kloto. Propre, sans résidus ni cailloux.',
    category: 'Céréales & Féculents',
    priceXOF: 4500,
    isPublished: true,
    images: [
      { id: 'img_gari_1', url: '/assets/showcase/prod-spices-pack.jpg', isMain: true }
    ],
    hasVariants: false,
    stockQuantity: 35,
    reservedQuantity: 2,
    lowStockThreshold: 5,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'prod_miel_plateaux',
    storeId: 'store_bio_terroir',
    title: 'Miel Pur d’Acacia des Plateaux de Kpalimé (Bocal 1 Kg)',
    description: 'Miel 100% sauvage et non pasteurisé récolté dans les forêts d’Agou et de Kpalimé. Arôme floral envoûtant, riche en enzymes et nutriments énergétiques.',
    category: 'Miels & Confitures',
    priceXOF: 5500,
    compareAtPriceXOF: 6500,
    isPublished: true,
    images: [
      { id: 'img_miel_1', url: '/assets/showcase/prod-plateau-honey.jpg', isMain: true }
    ],
    hasVariants: false,
    stockQuantity: 18,
    reservedQuantity: 0,
    lowStockThreshold: 4,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const INITIAL_ORDERS: Order[] = [
  {
    id: 'ord_1',
    orderCode: 'MN-7842',
    storeId: 'store_lome_glamour',
    customerInfo: {
      fullName: 'Ablavi Mensah',
      phone: '+228 90 45 67 89',
      city: 'Lomé',
      neighborhood: 'Tokoin Wuiti',
      deliveryAddress: 'Près de l’école primaire Wuiti, maison portail vert',
      notes: 'Appeler avant de venir'
    },
    items: [
      {
        productId: 'prod_wax_robe_sirene',
        variantId: 'var_m_bleu',
        title: 'Robe Sirène en Pagne Wax Vlisco & Dentelle Bleue',
        variantLabel: 'Taille: M · Couleur: Bleu Indigo & Or',
        unitPriceXOF: 22000,
        quantity: 1,
        totalPriceXOF: 22000,
        imageUrl: '/assets/showcase/prod-wax-dress.jpg'
      }
    ],
    deliveryMode: 'delivery',
    deliveryFeeXOF: 1000,
    subtotalXOF: 22000,
    totalXOF: 23000,
    status: 'confirmed',
    stockReserved: true,
    source: 'web_internal',
    createdAt: new Date(Date.now() - 3 * 3600000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 3600000).toISOString()
  },
  {
    id: 'ord_2',
    orderCode: 'MN-8910',
    storeId: 'store_lome_glamour',
    customerInfo: {
      fullName: 'Kokou Amegan',
      phone: '+228 91 88 77 66',
      city: 'Lomé',
      neighborhood: 'Déckon',
      deliveryAddress: 'Immeuble Déckon Centre, 2ème étage'
    },
    items: [
      {
        productId: 'prod_chemise_homme_mao',
        variantId: 'var_chem_l_blanc',
        title: 'Chemise Homme Col Mao en Lin Brodé Main',
        variantLabel: 'Taille: L · Coloris: Blanc Cassé',
        unitPriceXOF: 14500,
        quantity: 1,
        totalPriceXOF: 14500,
        imageUrl: '/assets/showcase/prod-woven-basket.jpg'
      }
    ],
    deliveryMode: 'pickup',
    deliveryFeeXOF: 0,
    subtotalXOF: 14500,
    totalXOF: 14500,
    status: 'pending',
    stockReserved: false,
    source: 'whatsapp_direct',
    createdAt: new Date(Date.now() - 40 * 60000).toISOString(),
    updatedAt: new Date(Date.now() - 40 * 60000).toISOString()
  }
];

const INITIAL_REVIEWS: Review[] = [
  {
    id: 'rev_1',
    storeId: 'store_lome_glamour',
    orderId: 'ord_archived_1',
    orderCode: 'MN-6001',
    customerName: 'Sika D.',
    rating: 5,
    comment: 'La robe est tout simplement splendide ! Finition irréprochable et livraison très rapide à Tokoin. Je recommande les yeux fermés.',
    isPublished: true,
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString()
  },
  {
    id: 'rev_2',
    storeId: 'store_lome_glamour',
    orderId: 'ord_archived_2',
    orderCode: 'MN-6140',
    customerName: 'Yao Komla',
    rating: 5,
    comment: 'Chemise col mao reçue en parfait état. Le lin est très doux et la broderie de grande qualité.',
    isPublished: true,
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString()
  }
];

const INITIAL_PAYMENTS: SubscriptionPayment[] = [
  {
    id: 'pay_sub_101',
    storeId: 'store_lome_glamour',
    storeName: 'Lomé Glamour & Wax',
    merchantId: 'merchant_delali',
    merchantEmail: 'agbadzikossidelali@gmail.com',
    plan: 'starter',
    period: 'monthly',
    amountXOF: 1500,
    provider: 'moov_flooz',
    senderPhoneNumber: '+228 99 12 34 56',
    transactionReference: 'FLZ-20261102-9841',
    screenshotProofUrl: '/assets/ministore-logo.png',
    status: 'approved',
    reviewedByAdminId: 'admin_sys',
    reviewedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString()
  },
  {
    id: 'pay_sub_102',
    storeId: 'store_kegue_tech',
    storeName: 'Kégué Tech & Accessoires',
    merchantId: 'merchant_koffi',
    merchantEmail: 'koffi.tech@gmail.com',
    plan: 'starter',
    period: 'monthly',
    amountXOF: 1500,
    provider: 'yas_mixx',
    senderPhoneNumber: '+228 90 99 88 77',
    transactionReference: 'MIXX-20261104-5120',
    screenshotProofUrl: '/assets/ministore-logo.png',
    status: 'submitted',
    createdAt: new Date(Date.now() - 2 * 3600000).toISOString()
  }
];

class MiniStoreStorageEngine {
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.bootstrapSeedData();
  }

  private bootstrapSeedData(): void {
    if (typeof window === 'undefined') return;

    if (!localStorage.getItem(STORAGE_KEYS.STORES)) {
      localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(INITIAL_STORES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) {
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ORDERS)) {
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(INITIAL_ORDERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.REVIEWS)) {
      localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(INITIAL_REVIEWS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.PAYMENTS)) {
      localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(INITIAL_PAYMENTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.WISHLIST)) {
      localStorage.setItem(STORAGE_KEYS.WISHLIST, JSON.stringify([]));
    }
  }

  public subscribe(callback: () => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  // --- STORES ---
  public getStores(): Store[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.STORES);
      return data ? JSON.parse(data) : INITIAL_STORES;
    } catch {
      return INITIAL_STORES;
    }
  }

  public getStoreBySlug(slug: string): Store | undefined {
    return this.getStores().find((s) => s.slug.toLowerCase() === slug.toLowerCase() && s.isActive);
  }

  public getStoreById(id: string): Store | undefined {
    return this.getStores().find((s) => s.id === id);
  }

  public getStoresByOwner(ownerId: string): Store[] {
    return this.getStores().filter((s) => s.ownerId === ownerId);
  }

  public saveStore(
    storeData: Partial<Store> & { name: string; slug: string; ownerId: string; whatsappNumber: string },
    fallbackStore?: Store
  ): Store {
    const stores = this.getStores();
    const cleanSlug = storeData.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

    if (cleanSlug.length < 2) {
      throw new Error("L'identifiant URL de la boutique doit contenir au moins 2 caractères alphanumériques.");
    }

    // Check slug uniqueness
    const existingWithSlug = stores.find((s) => s.slug === cleanSlug && s.id !== storeData.id);
    if (existingWithSlug) {
      throw new Error(`Le lien de boutique "/boutique/${cleanSlug}" est déjà réservé par un autre commerçant au Togo. Choisissez un autre nom ou préfixe.`);
    }

    let savedStore: Store;
    if (storeData.id) {
      let index = stores.findIndex((s) => s.id === storeData.id);
      if (index === -1 && fallbackStore) {
        stores.push({ ...fallbackStore });
        index = stores.length - 1;
      }
      if (index === -1) throw new Error('Boutique introuvable');
      // Empêcher une modification client de l'abonnement ou des métriques lors d'une mise à jour de boutique
      const { subscription: _sub, metrics: _met, ownerId: _own, ...mutableData } = storeData;
      savedStore = {
        ...stores[index],
        ...mutableData,
        slug: cleanSlug,
        updatedAt: new Date().toISOString()
      };
      stores[index] = savedStore;
    } else {
      savedStore = {
        id: `store_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        ownerId: storeData.ownerId,
        ownerEmail: storeData.ownerEmail || '',
        name: storeData.name,
        slug: cleanSlug,
        description: storeData.description || '',
        sector: storeData.sector || 'autres',
        logoUrl: storeData.logoUrl || '',
        bannerUrl: storeData.bannerUrl || '',
        whatsappNumber: storeData.whatsappNumber,
        callNumber: storeData.callNumber || storeData.whatsappNumber,
        city: storeData.city || 'Lomé',
        neighborhood: storeData.neighborhood || 'Tokoin',
        addressDetails: storeData.addressDetails || '',
        floozNumber: storeData.floozNumber || '',
        mixxNumber: storeData.mixxNumber || '',
        deliverySettings: storeData.deliverySettings || {
          pickupEnabled: true,
          pickupAddress: 'Retrait sur place',
          homeDeliveryEnabled: true,
          zones: [
            { id: 'zone_def', name: 'Livraison Lomé', feeXOF: 1000, estimatedTime: '2h à 4h' }
          ]
        },
        subscription: buildInitialTrialSubscription(),
        metrics: {
          totalOrders: 0,
          totalRevenueXOF: 0,
          viewsCount: 1,
          ratingAvg: 5.0,
          reviewCount: 0
        },
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      stores.push(savedStore);
    }

    localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    this.notify();
    return savedStore;
  }

  public deleteStore(storeId: string): void {
    const stores = this.getStores().filter((s) => s.id !== storeId);
    localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    this.notify();
  }

  public updateStoreMetrics(storeId: string, deltaOrders: number, deltaRevenueXOF: number): void {
    const stores = this.getStores();
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    store.metrics.totalOrders += deltaOrders;
    store.metrics.totalRevenueXOF += deltaRevenueXOF;
    store.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    this.notify();
  }

  // --- PRODUCTS & STOCKS ---
  public getProducts(storeId?: string): Product[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      const all: Product[] = data ? JSON.parse(data) : INITIAL_PRODUCTS;
      return storeId ? all.filter((p) => p.storeId === storeId) : all;
    } catch {
      return INITIAL_PRODUCTS;
    }
  }

  public getProductById(id: string): Product | undefined {
    return this.getProducts().find((p) => p.id === id);
  }

  public saveProduct(
    productData: Partial<Product> & { storeId: string; title: string; priceXOF: number },
    fallbackStore?: Store,
    fallbackProduct?: Product,
    liveStoreProducts?: Product[],
    nowMs: number = Date.now()
  ): Product {
    const products = this.getProducts();
    const stores = this.getStores();
    let store = stores.find((s) => s.id === productData.storeId);
    if (!store && fallbackStore) {
      store = fallbackStore;
      stores.push(fallbackStore);
      localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    }
    if (!store) throw new Error('Boutique introuvable');

    const effectiveSub = resolveEffectiveSubscription(store.subscription, nowMs, store.createdAt);
    const effectiveStoreProducts = liveStoreProducts ?? products.filter((p) => p.storeId === productData.storeId);
    const existingProd = productData.id
      ? effectiveStoreProducts.find((p) => p.id === productData.id) || fallbackProduct
      : undefined;
    const targetIsPublished =
      productData.isPublished !== undefined
        ? productData.isPublished
        : (existingProd?.isPublished ?? true);
    const isAddingNewPublished = !productData.id && targetIsPublished;
    const isPublishingExistingDraft = Boolean(existingProd && !existingProd.isPublished && targetIsPublished);

    if (isAddingNewPublished || isPublishingExistingDraft) {
      const publishedCount = effectiveStoreProducts.filter((p) => p.isPublished).length;
      if (publishedCount >= effectiveSub.maxProducts) {
        const statusMsg = effectiveSub.isExpired
          ? `Votre essai ou abonnement a expiré (forfait ramené à Gratuit : ${effectiveSub.maxProducts} produits max).`
          : `Limite atteinte ! Votre forfait "${effectiveSub.plan.toUpperCase()}" autorise au maximum ${effectiveSub.maxProducts} produits publiés.`;
        throw new Error(
          `${statusMsg} Passez au forfait Starter (${SUBSCRIPTION_PLANS.starter.monthlyPriceXOF} FCFA/mois pour ${SUBSCRIPTION_PLANS.starter.maxProducts} produits) ou Business (${SUBSCRIPTION_PLANS.business.monthlyPriceXOF} FCFA/mois) pour publier plus d'articles.`
        );
      }
    }

    if (productData.images && productData.images.length > effectiveSub.maxImagesPerProduct) {
      throw new Error(
        `Votre forfait actuel (${effectiveSub.plan.toUpperCase()}) limite à ${effectiveSub.maxImagesPerProduct} photo(s) par produit.`
      );
    }

    let savedProduct: Product;
    if (productData.id) {
      let idx = products.findIndex((p) => p.id === productData.id);
      if (idx === -1 && fallbackProduct) {
        products.push({ ...fallbackProduct });
        idx = products.length - 1;
      }
      if (idx === -1) throw new Error('Produit introuvable');
      savedProduct = {
        ...products[idx],
        ...productData,
        updatedAt: new Date().toISOString()
      };
      products[idx] = savedProduct;
    } else {
      savedProduct = {
        id: `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        storeId: productData.storeId,
        title: productData.title,
        description: productData.description || '',
        category: productData.category || 'Général',
        priceXOF: productData.priceXOF,
        compareAtPriceXOF: productData.compareAtPriceXOF,
        isPublished: productData.isPublished !== undefined ? productData.isPublished : true,
        images: productData.images || [
          { id: 'img_default', url: '/assets/showcase/prod-wax-dress.jpg', isMain: true }
        ],
        hasVariants: Boolean(productData.hasVariants && productData.variants && productData.variants.length > 0),
        options: productData.options || [],
        variants: productData.variants || [],
        stockQuantity: productData.stockQuantity ?? 10,
        reservedQuantity: 0,
        lowStockThreshold: productData.lowStockThreshold ?? 2,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      products.push(savedProduct);
    }

    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    this.notify();
    return savedProduct;
  }

  public deleteProduct(productId: string): void {
    let products = this.getProducts();
    products = products.filter((p) => p.id !== productId);
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    this.notify();
  }

  // --- ORDERS & TRANSACTIONAL STOCK ENGINE ---
  public getOrders(storeId?: string): Order[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ORDERS);
      const all: Order[] = data ? JSON.parse(data) : INITIAL_ORDERS;
      return storeId ? all.filter((o) => o.storeId === storeId) : all;
    } catch {
      return INITIAL_ORDERS;
    }
  }

  public getOrderByCode(code: string): Order | undefined {
    return this.getOrders().find((o) => o.orderCode.toLowerCase() === code.toLowerCase());
  }

  public createOrder(
    orderInput: Omit<Order, 'id' | 'orderCode' | 'status' | 'stockReserved' | 'createdAt' | 'updatedAt'> & {
      deliveryZoneId?: string;
    },
    fallbackProducts?: Product[],
    fallbackStore?: Store,
    preVerifiedOrder?: Order
  ): Order {
    const orders = this.getOrders();
    const products = this.getProducts();
    const stores = this.getStores();

    // Sync any missing cloud products into local pool for verification
    if (fallbackProducts && fallbackProducts.length > 0) {
      let added = false;
      for (const fp of fallbackProducts) {
        if (!products.some((p) => p.id === fp.id)) {
          products.push(fp);
          added = true;
        }
      }
      if (added) {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
      }
    }

    if (preVerifiedOrder) {
      const existingIdx = orders.findIndex((o) => o.id === preVerifiedOrder.id);
      if (existingIdx === -1) {
        orders.unshift(preVerifiedOrder);
        localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
        this.notify();
      }
      return preVerifiedOrder;
    }

    const store = stores.find((s) => s.id === orderInput.storeId) || fallbackStore;
    const productsById = new Map<string, Product>();
    for (const p of products) {
      productsById.set(p.id, p);
    }
    if (fallbackProducts) {
      for (const fp of fallbackProducts) {
        productsById.set(fp.id, fp);
      }
    }

    // Recalcul autoritatif des prix, quantités, stocks et frais de livraison
    const verified = validateAndComputeOrder({
      store,
      productsById,
      input: orderInput
    });

    // Generate collision-resistant readable code MN-XXXXYY (matches ^MN-[A-Z0-9-]+$)
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const randomSuffix = Math.random().toString(36).substring(2, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
    const orderCode = `MN-${randomNum}${randomSuffix}`;

    const newOrder: Order = {
      id: `ord_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      orderCode,
      storeId: verified.storeId,
      customerId: orderInput.customerId,
      customerInfo: verified.customerInfo,
      items: verified.items,
      deliveryMode: verified.deliveryMode,
      deliveryFeeXOF: verified.deliveryFeeXOF,
      subtotalXOF: verified.subtotalXOF,
      ...(verified.discountXOF > 0 ? { discountXOF: verified.discountXOF } : {}),
      ...(verified.promoCode ? { promoCode: verified.promoCode } : {}),
      totalXOF: verified.totalXOF,
      status: 'pending',
      stockReserved: false, // In pending mode, stock is not locked yet
      source: verified.source,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    orders.unshift(newOrder);
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
    this.notify();
    return newOrder;
  }

  /**
   * TRANSACTIONAL STATE MACHINE
   * - 'confirmed': moves quantity from stockQuantity to reservedQuantity.
   * - 'cancelled' / 'rejected': if previously reserved, restores stock.
   * - 'delivered' / 'picked_up': purges reservedQuantity and increments store revenue metrics.
   */
  public updateOrderStatus(
    orderId: string,
    newStatus: OrderStatus,
    rejectionReason?: string,
    fallback?: { order?: Order; products?: Product[]; store?: Store }
  ): Order {
    const orders = this.getOrders();
    const products = this.getProducts();

    if (fallback?.products) {
      for (const fp of fallback.products) {
        const pIdx = products.findIndex((p) => p.id === fp.id);
        if (pIdx === -1) {
          products.push({ ...fp });
        }
      }
    }

    let orderIndex = orders.findIndex((o) => o.id === orderId);
    if (orderIndex === -1 && fallback?.order) {
      orders.unshift({ ...fallback.order });
      orderIndex = 0;
    }
    if (orderIndex === -1) throw new Error('Commande introuvable');

    const order = { ...orders[orderIndex] };
    const prevStatus = order.status;
    if (!isValidOrderStatusTransition(prevStatus, newStatus)) {
      throw new Error(`Transition de statut invalide : ${prevStatus} -> ${newStatus}`);
    }
    const wasReserved = order.stockReserved;

    // Transition to CONFIRMED: Reserve Stock (agrégé par couple productId::variantId)
    if (newStatus === 'confirmed' && !wasReserved) {
      const neededByKey = new Map<string, { item: typeof order.items[number]; qty: number }>();
      for (const item of order.items) {
        const key = `${item.productId}::${item.variantId || ''}`;
        const prev = neededByKey.get(key);
        neededByKey.set(key, {
          item,
          qty: (prev?.qty || 0) + item.quantity
        });
      }

      for (const { item, qty } of neededByKey.values()) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) continue;
        if (item.variantId && prod.variants) {
          const variant = prod.variants.find((v) => v.id === item.variantId);
          if (!variant || variant.stockQuantity < qty) {
            throw new Error(`Impossible de confirmer : stock insuffisant pour ${item.title}. Disponible: ${variant?.stockQuantity || 0}`);
          }
        } else {
          if (prod.stockQuantity < qty) {
            throw new Error(`Impossible de confirmer : stock insuffisant pour ${item.title}. Disponible: ${prod.stockQuantity}`);
          }
        }
      }

      // Deduct available, increment reserved
      for (const item of order.items) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) continue;
        if (item.variantId && prod.variants) {
          const variant = prod.variants.find((v) => v.id === item.variantId);
          if (variant) {
            variant.stockQuantity -= item.quantity;
            variant.reservedQuantity += item.quantity;
          }
        } else {
          prod.stockQuantity -= item.quantity;
          prod.reservedQuantity += item.quantity;
        }
      }
      order.stockReserved = true;
    }

    // Transition to CANCELLED or REJECTED: Restore Stock if was reserved
    if ((newStatus === 'cancelled' || newStatus === 'rejected') && wasReserved) {
      for (const item of order.items) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) continue;
        if (item.variantId && prod.variants) {
          const variant = prod.variants.find((v) => v.id === item.variantId);
          if (variant) {
            variant.stockQuantity += item.quantity;
            variant.reservedQuantity = Math.max(0, variant.reservedQuantity - item.quantity);
          }
        } else {
          prod.stockQuantity += item.quantity;
          prod.reservedQuantity = Math.max(0, prod.reservedQuantity - item.quantity);
        }
      }
      order.stockReserved = false;
    }

    // Transition to DELIVERED / PICKED_UP: Finalize sale
    if ((newStatus === 'delivered' || newStatus === 'picked_up') && prevStatus !== 'delivered' && prevStatus !== 'picked_up') {
      if (wasReserved) {
        for (const item of order.items) {
          const prod = products.find((p) => p.id === item.productId);
          if (!prod) continue;
          if (item.variantId && prod.variants) {
            const variant = prod.variants.find((v) => v.id === item.variantId);
            if (variant) {
              variant.reservedQuantity = Math.max(0, variant.reservedQuantity - item.quantity);
            }
          } else {
            prod.reservedQuantity = Math.max(0, prod.reservedQuantity - item.quantity);
          }
        }
        order.stockReserved = false;
      }
      // Increment store metrics
      this.updateStoreMetrics(order.storeId, 1, order.totalXOF);
    }

    order.status = newStatus;
    if (rejectionReason) order.rejectionReason = rejectionReason;
    order.updatedAt = new Date().toISOString();
    orders[orderIndex] = order;

    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
    this.notify();
    return order;
  }

  // --- REVIEWS ---
  public getReviews(storeId?: string): Review[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.REVIEWS);
      const all: Review[] = data ? JSON.parse(data) : INITIAL_REVIEWS;
      return storeId ? all.filter((r) => r.storeId === storeId && r.isPublished) : all;
    } catch {
      return INITIAL_REVIEWS;
    }
  }

  public addReview(reviewData: Omit<Review, 'id' | 'isPublished' | 'createdAt'>, prePersistedReview?: Review): Review {
    const reviews = this.getReviews();
    const existingDup = reviews.find(
      (r) => r.storeId === reviewData.storeId && r.orderId === reviewData.orderId
    );
    if (existingDup) {
      if (prePersistedReview) {
        return existingDup;
      }
      throw new Error('Vous avez déjà publié un avis pour cette commande.');
    }

    const newReview: Review = prePersistedReview ?? {
      ...reviewData,
      id: reviewData.orderId || `rev_${Date.now()}`,
      isPublished: true,
      createdAt: new Date().toISOString()
    };
    reviews.unshift(newReview);
    localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(reviews));

    // Update store average rating
    const storeReviews = reviews.filter((r) => r.storeId === reviewData.storeId);
    const avg = storeReviews.reduce((sum, r) => sum + r.rating, 0) / storeReviews.length;
    const stores = this.getStores();
    const store = stores.find((s) => s.id === reviewData.storeId);
    if (store) {
      store.metrics.ratingAvg = Math.round(avg * 10) / 10;
      store.metrics.reviewCount = storeReviews.length;
      localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    }

    this.notify();
    return newReview;
  }

  // --- SUBSCRIPTIONS & FLooZ/MIXX PAYMENTS ---
  public getPayments(): SubscriptionPayment[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PAYMENTS);
      return data ? JSON.parse(data) : INITIAL_PAYMENTS;
    } catch {
      return INITIAL_PAYMENTS;
    }
  }

  public submitSubscriptionPayment(
    data: {
      storeId: string;
      merchantId: string;
      merchantEmail: string;
      plan: 'starter' | 'business';
      period: 'monthly' | 'yearly';
      amountXOF: number;
      provider: 'moov_flooz' | 'yas_mixx';
      senderPhoneNumber: string;
      transactionReference: string;
      screenshotProofUrl: string;
    },
    fallbackStore?: Store
  ): SubscriptionPayment {
    const payments = this.getPayments();
    const stores = this.getStores();
    let sIdx = stores.findIndex((s) => s.id === data.storeId);
    if (sIdx === -1 && fallbackStore) {
      stores.push({ ...fallbackStore });
      sIdx = stores.length - 1;
    }
    if (sIdx === -1) throw new Error('Boutique introuvable');
    const store = { ...stores[sIdx] };

    const validated = validatePaymentSubmissionPayload(data, payments);

    const newPayment: SubscriptionPayment = {
      id: `pay_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      storeId: data.storeId,
      storeName: store.name,
      merchantId: data.merchantId,
      merchantEmail: data.merchantEmail,
      plan: validated.plan,
      period: validated.period,
      amountXOF: validated.amountXOF,
      provider: validated.provider,
      senderPhoneNumber: validated.senderPhoneNumber,
      transactionReference: validated.normalizedReference,
      screenshotProofUrl: data.screenshotProofUrl,
      status: 'submitted',
      createdAt: new Date().toISOString()
    };

    payments.unshift(newPayment);
    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));

    // Put store in pending verification without upgrading plan limits yet
    store.subscription = {
      ...store.subscription,
      status: 'pending_verification'
    };
    stores[sIdx] = store;
    localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));

    this.notify();
    return newPayment;
  }

  public approvePayment(
    paymentId: string,
    adminId: string,
    fallbackPayment?: SubscriptionPayment,
    fallbackStore?: Store,
    nowMs: number = Date.now()
  ): void {
    const payments = this.getPayments();
    let pIdx = payments.findIndex((p) => p.id === paymentId);
    if (pIdx === -1 && fallbackPayment) {
      payments.unshift({ ...fallbackPayment });
      pIdx = 0;
    }
    if (pIdx === -1) throw new Error('Paiement introuvable');

    const payment = { ...payments[pIdx] };
    if (payment.status !== 'submitted') {
      throw new Error(`Ce paiement a déjà été traité (statut : ${payment.status}).`);
    }
    const expectedAmount = getPlanAmountXOF(payment.plan, payment.period);
    if (Number(payment.amountXOF) !== expectedAmount) {
      throw new Error(`Montant incohérent pour le forfait ${payment.plan} (${payment.amountXOF} != ${expectedAmount}).`);
    }

    const nowIso = new Date(nowMs).toISOString();
    payment.status = 'approved';
    payment.reviewedByAdminId = adminId;
    payment.reviewedAt = nowIso;
    payments[pIdx] = payment;

    // Activate store plan
    const stores = this.getStores();
    let sIdx = stores.findIndex((s) => s.id === payment.storeId);
    if (sIdx === -1 && fallbackStore) {
      stores.push({ ...fallbackStore });
      sIdx = stores.length - 1;
    }
    if (sIdx !== -1) {
      const store = { ...stores[sIdx] };
      store.subscription = buildActivatedPaidSubscription(
        payment.plan,
        payment.period,
        store.subscription,
        nowMs
      );
      store.updatedAt = nowIso;
      stores[sIdx] = store;
      localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    }

    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));
    this.notify();
  }

  public rejectPayment(
    paymentId: string,
    adminId: string,
    reason: string,
    fallbackPayment?: SubscriptionPayment,
    fallbackStore?: Store,
    nowMs: number = Date.now()
  ): void {
    const payments = this.getPayments();
    let pIdx = payments.findIndex((p) => p.id === paymentId);
    if (pIdx === -1 && fallbackPayment) {
      payments.unshift({ ...fallbackPayment });
      pIdx = 0;
    }
    if (pIdx === -1) throw new Error('Paiement introuvable');

    const payment = { ...payments[pIdx] };
    if (payment.status !== 'submitted') {
      throw new Error(`Ce paiement a déjà été traité (statut : ${payment.status}).`);
    }
    const nowIso = new Date(nowMs).toISOString();
    payment.status = 'rejected';
    payment.rejectionReason = reason;
    payment.reviewedByAdminId = adminId;
    payment.reviewedAt = nowIso;
    payments[pIdx] = payment;

    // Revert store subscription safely
    const stores = this.getStores();
    let sIdx = stores.findIndex((s) => s.id === payment.storeId);
    if (sIdx === -1 && fallbackStore) {
      stores.push({ ...fallbackStore });
      sIdx = stores.length - 1;
    }
    if (sIdx !== -1) {
      const store = { ...stores[sIdx] };
      store.subscription = resolveSubscriptionAfterPaymentRejection(store.subscription, nowMs);
      store.updatedAt = nowIso;
      stores[sIdx] = store;
      localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    }

    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));
    this.notify();
  }

  public toggleStoreTrialPilot(
    storeId: string,
    enable: boolean,
    fallbackStore?: Store,
    nowMs: number = Date.now()
  ): Store | null {
    const stores = this.getStores();
    let idx = stores.findIndex((s) => s.id === storeId);
    if (idx === -1 && fallbackStore) {
      stores.push({ ...fallbackStore });
      idx = stores.length - 1;
    }
    if (idx === -1) return null;

    const store = { ...stores[idx] };
    store.subscription = enable ? buildPilotTrialSubscription(nowMs) : buildFreeSubscription(false);
    store.updatedAt = new Date(nowMs).toISOString();
    stores[idx] = store;
    localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    this.notify();
    return store;
  }

  public toggleStoreActive(storeId: string, isActive: boolean, fallbackStore?: Store): Store | null {
    const stores = this.getStores();
    let idx = stores.findIndex((s) => s.id === storeId);
    if (idx === -1 && fallbackStore) {
      stores.push({ ...fallbackStore });
      idx = stores.length - 1;
    }
    if (idx === -1) return null;

    const store = { ...stores[idx], isActive, updatedAt: new Date().toISOString() };
    stores[idx] = store;
    localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    this.notify();
    return store;
  }

  // --- WISHLIST / FAVORITES ---
  public getWishlist(): string[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.WISHLIST);
      const parsed = data ? (JSON.parse(data) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  public getWishlistItems(): WishlistItemSnapshot[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.WISHLIST_ITEMS);
      const parsed = data ? (JSON.parse(data) as unknown) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item): item is WishlistItemSnapshot =>
          Boolean(item && typeof item === 'object' && typeof (item as WishlistItemSnapshot).productId === 'string')
        )
        .map((item) => ({
          ...item,
          imageUrl: item.imageUrl && isValidPublicImageUrl(item.imageUrl) ? item.imageUrl : ''
        }));
    } catch {
      return [];
    }
  }

  public toggleWishlist(
    productId: string,
    snapshot?: Omit<WishlistItemSnapshot, 'productId' | 'savedAt'>
  ): boolean {
    const list = this.getWishlist();
    const items = this.getWishlistItems();
    const index = list.indexOf(productId);
    let isFav = false;
    if (index === -1) {
      list.push(productId);
      if (snapshot) {
        const nextSnapshot: WishlistItemSnapshot = {
          productId,
          storeId: snapshot.storeId,
          storeSlug: snapshot.storeSlug,
          storeName: snapshot.storeName,
          title: snapshot.title.slice(0, 140),
          category: snapshot.category.slice(0, 80),
          priceXOF: Number.isFinite(snapshot.priceXOF) && snapshot.priceXOF >= 0 ? Math.round(snapshot.priceXOF) : 0,
          imageUrl: snapshot.imageUrl && isValidPublicImageUrl(snapshot.imageUrl) ? snapshot.imageUrl : '',
          savedAt: new Date().toISOString()
        };
        const existingIdx = items.findIndex((i) => i.productId === productId);
        if (existingIdx >= 0) items[existingIdx] = nextSnapshot;
        else items.unshift(nextSnapshot);
      }
      isFav = true;
    } else {
      list.splice(index, 1);
      const itemIdx = items.findIndex((i) => i.productId === productId);
      if (itemIdx >= 0) items.splice(itemIdx, 1);
      isFav = false;
    }
    try {
      localStorage.setItem(STORAGE_KEYS.WISHLIST, JSON.stringify(list));
      localStorage.setItem(STORAGE_KEYS.WISHLIST_ITEMS, JSON.stringify(items.slice(0, 50)));
    } catch {
      // Ignore storage quota errors
    }
    this.notify();
    return isFav;
  }
}

export const miniStoreEngine = new MiniStoreStorageEngine();
