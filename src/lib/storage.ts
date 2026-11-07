import {
  Order,
  OrderStatus,
  Product,
  Review,
  Store,
  SubscriptionPayment,
  UserProfile
} from '../types';

const STORAGE_KEYS = {
  STORES: 'ministore_togo_stores_v1',
  PRODUCTS: 'ministore_togo_products_v1',
  ORDERS: 'ministore_togo_orders_v1',
  REVIEWS: 'ministore_togo_reviews_v1',
  PAYMENTS: 'ministore_togo_payments_v1',
  USERS: 'ministore_togo_users_v1',
  CURRENT_USER: 'ministore_togo_current_user_v1',
  WISHLIST: 'ministore_togo_wishlist_v1'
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
    logoUrl: 'https://images.unsplash.com/photo-1544441893-675973e31985?w=400&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1200&q=80',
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
    logoUrl: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=400&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1468495244123-6c6c332eeece?w=1200&q=80',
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
    logoUrl: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=400&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200&q=80',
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
      { id: 'img_1', url: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80', isMain: true },
      { id: 'img_2', url: 'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&q=80', isMain: false }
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
      { id: 'img_chem_1', url: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&q=80', isMain: true }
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
      { id: 'img_sac_1', url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80', isMain: true }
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
      { id: 'img_tws_1', url: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800&q=80', isMain: true }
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
      { id: 'img_gan_1', url: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=800&q=80', isMain: true }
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
      { id: 'img_gari_1', url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800&q=80', isMain: true }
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
      { id: 'img_miel_1', url: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&q=80', isMain: true }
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
        imageUrl: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80'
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
        imageUrl: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&q=80'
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
    screenshotProofUrl: 'https://images.unsplash.com/photo-1556742049-0a67e5572293?w=600&q=80',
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
    screenshotProofUrl: 'https://images.unsplash.com/photo-1556742049-0a67e5572293?w=600&q=80',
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

  public saveStore(storeData: Partial<Store> & { name: string; slug: string; ownerId: string; whatsappNumber: string }): Store {
    const stores = this.getStores();
    const cleanSlug = storeData.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

    // Check slug uniqueness
    const existingWithSlug = stores.find((s) => s.slug === cleanSlug && s.id !== storeData.id);
    if (existingWithSlug) {
      throw new Error(`Le lien de boutique "/boutique/${cleanSlug}" est déjà réservé par un autre commerçant au Togo. Choisissez un autre nom ou préfixe.`);
    }

    let savedStore: Store;
    if (storeData.id) {
      const index = stores.findIndex((s) => s.id === storeData.id);
      if (index === -1) throw new Error('Boutique introuvable');
      savedStore = {
        ...stores[index],
        ...storeData,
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
        subscription: {
          plan: 'free',
          status: 'active',
          maxProducts: 10,
          monthlyPriceXOF: 0,
          yearlyPriceXOF: 0
        },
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

  public saveProduct(productData: Partial<Product> & { storeId: string; title: string; priceXOF: number }): Product {
    const products = this.getProducts();
    const store = this.getStoreById(productData.storeId);
    if (!store) throw new Error('Boutique introuvable');

    // Subscription Limit Check for new products
    if (!productData.id) {
      const currentStoreProducts = products.filter((p) => p.storeId === productData.storeId && p.isPublished);
      if (currentStoreProducts.length >= store.subscription.maxProducts) {
        throw new Error(
          `Limite atteinte ! Votre forfait "${store.subscription.plan.toUpperCase()}" autorise au maximum ${store.subscription.maxProducts} produits publiés. Passez au forfait Starter (1 500 FCFA/mois pour 50 produits) ou Business pour publier plus d'articles.`
        );
      }
    }

    let savedProduct: Product;
    if (productData.id) {
      const idx = products.findIndex((p) => p.id === productData.id);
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
          { id: 'img_default', url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80', isMain: true }
        ],
        hasVariants: Boolean(productData.hasVariants && productData.variants && productData.variants.length > 0),
        options: productData.options || [],
        variants: productData.variants || [],
        stockQuantity: productData.stockQuantity || 10,
        reservedQuantity: 0,
        lowStockThreshold: productData.lowStockThreshold || 2,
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

  public createOrder(orderInput: Omit<Order, 'id' | 'orderCode' | 'status' | 'stockReserved' | 'createdAt' | 'updatedAt'>): Order {
    const orders = this.getOrders();
    const products = this.getProducts();

    // Verify availability before order placement
    for (const item of orderInput.items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) throw new Error(`L'article ${item.title} n'existe plus.`);
      if (item.variantId && product.variants) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (!variant || variant.stockQuantity < item.quantity) {
          throw new Error(`Stock insuffisant pour ${item.title} (${item.variantLabel || ''}). Disponible: ${variant?.stockQuantity || 0}`);
        }
      } else {
        if (product.stockQuantity < item.quantity) {
          throw new Error(`Stock insuffisant pour ${item.title}. Disponible: ${product.stockQuantity}`);
        }
      }
    }

    // Generate readable code MN-XXXX
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `MN-${randomCode}`;

    const newOrder: Order = {
      ...orderInput,
      id: `ord_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      orderCode,
      status: 'pending',
      stockReserved: false, // In pending mode, stock is not locked yet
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
  public updateOrderStatus(orderId: string, newStatus: OrderStatus, rejectionReason?: string): Order {
    const orders = this.getOrders();
    const products = this.getProducts();
    const orderIndex = orders.findIndex((o) => o.id === orderId);
    if (orderIndex === -1) throw new Error('Commande introuvable');

    const order = orders[orderIndex];
    const prevStatus = order.status;
    const wasReserved = order.stockReserved;

    // Transition to CONFIRMED: Reserve Stock
    if (newStatus === 'confirmed' && !wasReserved) {
      // Verify all items have enough stock right now
      for (const item of order.items) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) continue;
        if (item.variantId && prod.variants) {
          const variant = prod.variants.find((v) => v.id === item.variantId);
          if (!variant || variant.stockQuantity < item.quantity) {
            throw new Error(`Impossible de confirmer : stock insuffisant pour ${item.title}. Disponible: ${variant?.stockQuantity || 0}`);
          }
        } else {
          if (prod.stockQuantity < item.quantity) {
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
      }
      // Increment store metrics
      this.updateStoreMetrics(order.storeId, 1, order.totalXOF);
    }

    order.status = newStatus;
    if (rejectionReason) order.rejectionReason = rejectionReason;
    order.updatedAt = new Date().toISOString();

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

  public addReview(reviewData: Omit<Review, 'id' | 'isPublished' | 'createdAt'>): Review {
    const reviews = this.getReviews();
    const newReview: Review = {
      ...reviewData,
      id: `rev_${Date.now()}`,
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

  public submitSubscriptionPayment(data: {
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
  }): SubscriptionPayment {
    const payments = this.getPayments();
    const store = this.getStoreById(data.storeId);
    if (!store) throw new Error('Boutique introuvable');

    const newPayment: SubscriptionPayment = {
      id: `pay_${Date.now()}`,
      storeId: data.storeId,
      storeName: store.name,
      merchantId: data.merchantId,
      merchantEmail: data.merchantEmail,
      plan: data.plan,
      period: data.period,
      amountXOF: data.amountXOF,
      provider: data.provider,
      senderPhoneNumber: data.senderPhoneNumber,
      transactionReference: data.transactionReference.trim().toUpperCase(),
      screenshotProofUrl: data.screenshotProofUrl,
      status: 'submitted',
      createdAt: new Date().toISOString()
    };

    payments.unshift(newPayment);
    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));

    // Put store in pending verification
    store.subscription.status = 'pending_verification';
    const stores = this.getStores();
    const sIdx = stores.findIndex((s) => s.id === data.storeId);
    if (sIdx !== -1) stores[sIdx] = store;
    localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));

    this.notify();
    return newPayment;
  }

  public approvePayment(paymentId: string, adminId: string): void {
    const payments = this.getPayments();
    const pIdx = payments.findIndex((p) => p.id === paymentId);
    if (pIdx === -1) throw new Error('Paiement introuvable');

    const payment = payments[pIdx];
    payment.status = 'approved';
    payment.reviewedByAdminId = adminId;
    payment.reviewedAt = new Date().toISOString();

    // Activate store plan
    const stores = this.getStores();
    const store = stores.find((s) => s.id === payment.storeId);
    if (store) {
      const durationDays = payment.period === 'yearly' ? 365 : 30;
      store.subscription = {
        plan: payment.plan,
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + durationDays * 86400000).toISOString(),
        maxProducts: payment.plan === 'business' ? 1000 : 50,
        monthlyPriceXOF: payment.plan === 'business' ? 3000 : 1500,
        yearlyPriceXOF: payment.plan === 'business' ? 30000 : 15000
      };
      store.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    }

    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));
    this.notify();
  }

  public rejectPayment(paymentId: string, adminId: string, reason: string): void {
    const payments = this.getPayments();
    const pIdx = payments.findIndex((p) => p.id === paymentId);
    if (pIdx === -1) throw new Error('Paiement introuvable');

    const payment = payments[pIdx];
    payment.status = 'rejected';
    payment.rejectionReason = reason;
    payment.reviewedByAdminId = adminId;
    payment.reviewedAt = new Date().toISOString();

    // Revert store subscription to free if expired or active
    const stores = this.getStores();
    const store = stores.find((s) => s.id === payment.storeId);
    if (store) {
      store.subscription.status = 'active';
      store.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    }

    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));
    this.notify();
  }

  public toggleStoreTrialPilot(storeId: string, enable: boolean): void {
    const stores = this.getStores();
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;

    if (enable) {
      store.subscription = {
        plan: 'starter',
        status: 'trial',
        trialEndDate: new Date(Date.now() + 30 * 86400000).toISOString(),
        currentPeriodEnd: new Date(Date.now() + 30 * 86400000).toISOString(),
        maxProducts: 50,
        monthlyPriceXOF: 1500,
        yearlyPriceXOF: 15000
      };
    } else {
      store.subscription = {
        plan: 'free',
        status: 'active',
        maxProducts: 10,
        monthlyPriceXOF: 0,
        yearlyPriceXOF: 0
      };
    }

    store.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(stores));
    this.notify();
  }

  // --- WISHLIST / FAVORITES ---
  public getWishlist(): string[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.WISHLIST);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  public toggleWishlist(productId: string): boolean {
    const list = this.getWishlist();
    const index = list.indexOf(productId);
    let isFav = false;
    if (index === -1) {
      list.push(productId);
      isFav = true;
    } else {
      list.splice(index, 1);
      isFav = false;
    }
    localStorage.setItem(STORAGE_KEYS.WISHLIST, JSON.stringify(list));
    this.notify();
    return isFav;
  }
}

export const miniStoreEngine = new MiniStoreStorageEngine();
