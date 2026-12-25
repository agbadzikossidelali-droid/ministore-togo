import { OrderStatus, StoreSector, SubscriptionPlan } from '../types';

export type Language = 'fr' | 'ee';

export const LANGUAGE_STORAGE_KEY = 'ministore_togo_lang_v1';

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  code: Language;
  shortLabel: string;
  label: string;
}> = [
  { code: 'fr', shortLabel: 'FR', label: 'Français' },
  { code: 'ee', shortLabel: 'EE', label: 'Eʋegbe' }
];

export interface TranslationDictionary {
  lang: {
    label: string;
    switchTo: string;
    ariaGroup: string;
  };
  common: {
    close: string;
    cancel: string;
    reset: string;
    loading: string;
    free: string;
    official: string;
    copy: string;
    copied: string;
    share: string;
    search: string;
    verify: string;
    remove: string;
    apply: string;
    save: string;
    saving: string;
    visit: string;
    open: string;
    closed: string;
    whatsapp: string;
    call: string;
    qrCode: string;
    details: string;
    continueShopping: string;
    errorBoundaryTitle: string;
    errorBoundaryDesc: string;
    reloadPage: string;
    backHome: string;
    unavailable: string;
  };
  nav: {
    homeAria: string;
    myStores: string;
    createNewStore: string;
    explore: string;
    stores: string;
    sell: string;
    pricing: string;
    tracking: string;
    account: string;
    admin: string;
    favoritesAria: string;
    favoritesTitle: string;
    cartAria: string;
    login: string;
    accountMenuTitle: string;
    accountAndOrders: string;
    favorites: string;
    merchantSpace: string;
    superAdminConsole: string;
    logout: string;
    adminConsoleBtn: string;
    sellerSpaceBtn: string;
    openStoreBtn: string;
    sellShortBtn: string;
    openMenuAria: string;
    closeMenuAria: string;
    exploreMinistore: string;
    togoStores: string;
    orderTrackingFull: string;
    loginOrRegister: string;
    rolePreview: string;
    roleBuyer: string;
    roleSeller: string;
    roleAdmin: string;
    allCategoriesBtn: string;
    searchModeProducts: string;
    searchModeStores: string;
    verifiedStoresLink: string;
    newArrivalsLink: string;
    helpAndTrackingLink: string;
    sellOnMinistore: string;
    deliverToLabel: string;
  };
  sectors: Record<StoreSector, string>;
  orderStatus: Record<OrderStatus, string>;
  home: {
    spaceSwitchAria: string;
    spaceMarketLabel: string;
    spaceMarketHint: string;
    spaceSellLabel: string;
    spaceSellHint: string;
    marketHeroTitle: string;
    marketHeroSubtitle: string;
    marketHeroCta: string;
    marketHeroSellLink: string;
    marketTrustLine: string;
    marketSellerBannerTitle: string;
    marketSellerBannerDesc: string;
    marketSellerBannerCta: string;
    sellBackToMarket: string;
    allCategoriesTitle: string;
    allCategoriesOption: string;
    marketSearchPlaceholder: string;
    productsHeading: string;
    storesHeading: string;
    noProductsMatch: string;
    showMoreProducts: string;
    sortLabel: string;
    sortPopular: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    compactBannerTitle: string;
    compactBannerSub: string;
    viewPricingBtn: string;
    backToMarketplace: string;
    faqToggleShow: string;
    faqToggleHide: string;
    megaFeaturedTitle: string;
    megaViewAllInCategory: string;
    megaSeeMore: string;
    frequentSearchesTitle: string;
    seeAllCategoriesLink: string;
    verifiedOnlyChip: string;
    visitStoreShort: string;
    orderNowShort: string;
    chatWhatsAppShort: string;
    heroKicker: string;
    heroTitleBefore: string;
    heroTitleHighlight: string;
    heroSubtitleBefore: string;
    heroSubtitleStrong: string;
    heroSubtitleAfter: string;
    heroPrimaryCta: string;
    heroSecondaryCta: string;
    guaranteeFreeTitle: string;
    guaranteeFreeDesc: string;
    guaranteeCommTitle: string;
    guaranteeCommDesc: string;
    guaranteePayTitle: string;
    guaranteePayDesc: string;
    guaranteePilotTitle: string;
    guaranteePilotDesc: string;
    heroImgAlt: string;
    heroCardDesc: string;
    heroCardBadge: string;
    directoryKicker: string;
    directoryTitle: string;
    directorySubtitle: string;
    searchPlaceholder: string;
    searchAria: string;
    clearSearchAria: string;
    cityFilterAria: string;
    allCities: string;
    allSectorsPrefix: string;
    resultSingular: string;
    resultPlural: string;
    emptySearchTitle: string;
    emptySectorTitle: string;
    emptyDesc: string;
    seeAllStores: string;
    demoBadge: string;
    certifiedPro: string;
    verified: string;
    planFreeBadge: string;
    whatsappAvailable: string;
    loadingMoreStores: string;
    loadMoreStores: string;
    featuredKicker: string;
    featuredTitle: string;
    featuredHint: string;
    showcaseKicker: string;
    showcaseTitle: string;
    showcaseCards: Array<{
      title: string;
      desc: string;
      sector: StoreSector;
      img: string;
    }>;
    workflowKicker: string;
    workflowTitle: string;
    workflowSubtitle: string;
    workflowSteps: Array<{
      step: string;
      title: string;
      desc: string;
    }>;
    whyCards: Array<{
      title: string;
      descBefore: string;
      descStrong?: string;
      descAfter?: string;
    }>;
    pilotKicker: string;
    pilotTitle: string;
    pilotDesc: string;
    pilotActiveBadge: string;
    momoKicker: string;
    momoTitle: string;
    momoSubtitle: string;
    momoManualBadge: string;
    momoOfficialNumber: string;
    momoMoovHint: string;
    momoYasHint: string;
    pricingKicker: string;
    pricingTitle: string;
    pricingSubtitle: string;
    monthly: string;
    yearly: string;
    twoMonthsFree: string;
    perMonth: string;
    perYear: string;
    startFree: string;
    paymentsDisabledPilot: string;
    chooseStarter: string;
    chooseBusiness: string;
    pilotCalloutTitle: string;
    pilotCalloutDesc: string;
    faqKicker: string;
    faqTitle: string;
    plans: Record<
      SubscriptionPlan,
      {
        name: string;
        tagline: string;
        badgeText?: string;
        features: string[];
      }
    >;
    faqItems: (isPilotPaymentsDisabled: boolean) => Array<{ q: string; a: string }>;
  };
  storePublic: {
    notFoundTitle: string;
    notFoundPrefix: string;
    notFoundSuffix: string;
    backToStores: string;
    backOtherStores: string;
    demoShowcase: string;
    inactivePreviewNotice: string;
    reactivateBtn: string;
    verifiedPro: string;
    verified: string;
    reviewsWord: string;
    freeDeliveryFrom: string;
    shareTitle: string;
    shareLinkCopied: string;
    copyFailed: string;
    callTitle: string;
    qrTitle: string;
    deliveryPrefix: string;
    deliveryFrom: string;
    homeDeliveryDisabled: string;
    freePickupAt: string;
    directPaymentNote: string;
    allCatalog: string;
    searchArticlePlaceholder: string;
    inStockFilter: string;
    sortAria: string;
    sortNewest: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    shownSingular: string;
    shownPlural: string;
    noProductTitle: string;
    noProductDesc: string;
    resetFilters: string;
    verifiedReviewsTitle: string;
    verifiedReviewsDesc: string;
    ctaTitle: string;
    ctaDescBefore: string;
    ctaDescAfter: string;
    ctaOpenSpace: string;
    ctaLaunchStore: string;
    openStatusOpen: string;
    openStatusClosed: string;
  };
  product: {
    photosWord: string;
    addToFavoritesAria: string;
    outOfStock: string;
    onlyLeftPrefix: string;
    inStockPrefix: string;
    optionLabel: string;
    cartBtn: string;
    whatsappOrderTitle: string;
    closeQuickViewAria: string;
    prevPhotoAria: string;
    nextPhotoAria: string;
    fallbackDesc: string;
    chooseOption: string;
    decreaseQtyAria: string;
    increaseQtyAria: string;
    availableCount: string;
    addToCartBtn: string;
    orderDirectWhatsApp: string;
    linkCopiedShare: string;
    shareArticle: string;
    productLinkCopiedToast: string;
    copyFailedToast: string;
  };
  cart: {
    title: string;
    itemSingular: string;
    itemPlural: string;
    emptyTitle: string;
    emptyDesc: string;
    selectedItems: string;
    decreaseAria: string;
    increaseAria: string;
    deleteAria: string;
    receptionMode: string;
    deliveryTogo: string;
    deliverySub: string;
    pickupStore: string;
    pickupSub: string;
    freeZero: string;
    deliveryZoneLabel: string;
    pickupLocationLabel: string;
    customerDetails: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    phoneLabel: string;
    cityLabel: string;
    lomeNeighborhoodLabel: string;
    otherNeighborhoodPrefix: string;
    addressLabel: string;
    addressPlaceholder: string;
    notesLabel: string;
    notesPlaceholder: string;
    promoPlaceholder: string;
    promoInvalid: string;
    promoAppliedPrefix: string;
    freeDeliveryUnlocked: string;
    freeDeliveryRemainingPrefix: string;
    freeDeliveryRemainingSuffix: string;
    subtotal: string;
    promoDiscount: string;
    receptionFee: string;
    totalToPay: string;
    paymentNote: string;
    sending: string;
    orderOnWhatsApp: string;
    validating: string;
    validateOnMinistore: string;
    errorFullName: string;
    errorPhone: string;
    errorNeighborhood: string;
    errorAddress: string;
    errorGeneric: string;
  };
  wishlist: {
    dialogAria: string;
    titlePrefix: string;
    subtitle: string;
    closeAria: string;
    emptyTitle: string;
    emptyDesc: string;
    exploreStores: string;
    defaultStoreName: string;
    viewInAccount: string;
  };
  tracking: {
    title: string;
    subtitleBefore: string;
    subtitleAfter: string;
    searchPlaceholder: string;
    emptyPromptTitle: string;
    emptyPromptDesc: string;
    notFoundPrefix: string;
    notFoundDesc: string;
    placedOn: string;
    contactSeller: string;
    orderCancelledTitle: string;
    orderRejectedTitle: string;
    failedDefaultDesc: string;
    progressLabel: string;
    steps: Array<{
      status: OrderStatus;
      label: string;
      desc: string;
    }>;
    orderedItems: string;
    qtyPrefix: string;
    totalToPay: string;
    recipientAndMode: string;
    recipientLabel: string;
    modeLabel: string;
    homeDelivery: string;
    storePickup: string;
    noteLabel: string;
    totalAmountLabel: string;
    privacyNotice: string;
    reviewTitlePrefix: string;
    reviewSubtitle: string;
    reviewAlreadySubmitted: string;
    reviewAuthRequiredTitle: string;
    reviewAuthRequiredDesc: string;
    reviewLoginBtn: string;
    ratingLabel: string;
    commentLabel: string;
    commentPlaceholder: string;
    publishing: string;
    publishReview: string;
    reviewSaveError: string;
  };
  account: {
    syncPendingTitle: string;
    syncPendingDefault: string;
    retrySync: string;
    guestTitle: string;
    guestDesc: string;
    loginBtn: string;
    registerBuyerBtn: string;
    guestTrackingTitle: string;
    guestTrackingPlaceholder: string;
    trackBtn: string;
    favoritesSubtitle: string;
    favoritesEmptyTitle: string;
    favoritesEmptyDesc: string;
    roleAdmin: string;
    roleMerchant: string;
    roleCustomer: string;
    myInfoTitle: string;
    myInfoDesc: string;
    fullNameLabel: string;
    phoneLabel: string;
    emailLabel: string;
    profileSaved: string;
    profileUpdatedToast: string;
    saveProfileBtn: string;
    errorFullName: string;
    errorPhone: string;
    errorUpdate: string;
    lookupTitle: string;
    myOrdersTitle: string;
    myOrdersDesc: string;
    noOrdersTitle: string;
    noOrdersDesc: string;
    discoverStoresBtn: string;
    trackShortBtn: string;
  };
  auth: {
    modalLoginTitle: string;
    modalRegisterTitle: string;
    modalForgotTitle: string;
    modalLoginSub: string;
    modalRegisterSub: string;
    viewLoginTitle: string;
    viewRegisterTitle: string;
    viewForgotTitle: string;
    viewLoginSub: string;
    viewRegisterSub: string;
    viewForgotSub: string;
    tabLogin: string;
    tabRegister: string;
    tabRegisterShort: string;
    roleLabel: string;
    rolePrompt: string;
    merchantRole: string;
    merchantSub: string;
    customerRole: string;
    customerSub: string;
    continueGoogle: string;
    connecting: string;
    continueFacebook: string;
    socialHint: string;
    orByEmail: string;
    nameLabel: string;
    emailLabel: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    forgotPassword: string;
    submitLogin: string;
    submitRegister: string;
    sendResetLink: string;
    backToLogin: string;
    resetIntro: string;
    resetSuccessTitle: string;
    resetSuccessPrefix: string;
    resetSuccessSuffix: string;
    securityFooter: string;
    errEmailInvalid: string;
    errPasswordShort: string;
  };
  footer: {
    tagline: string;
    description: string;
    navHeading: string;
    momoHeading: string;
    guaranteesHeading: string;
    guarantees: string[];
    copyrightSuffix: string;
    trackOrder: string;
    privacyPolicy: string;
    dataDeletion: string;
  };
  offline: {
    reconnected: string;
    offline: string;
    unstable: string;
    cachedOrdersLabel: string;
    lastSyncPrefix: string;
    retryBtn: string;
    checkingBtn: string;
  };
  orderAlert: {
    testTitle: string;
    newOrderTitle: string;
    closeAria: string;
    later: string;
    viewOrder: string;
  };
  pwa: {
    installing: string;
    installApp: string;
    installFull: string;
    installShort: string;
    installTitle: string;
    iosTitle: string;
    iosSubtitle: string;
    understood: string;
  };
  qr: {
    subtitle: string;
    errorText: string;
    downloadPng: string;
    linkCopied: string;
    copyPublicLink: string;
    shareWhatsApp: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  fr: {
    lang: {
      label: 'Langue',
      switchTo: 'Passer en Eʋegbe',
      ariaGroup: 'Sélecteur de langue'
    },
    common: {
      close: 'Fermer',
      cancel: 'Annuler',
      reset: 'Réinitialiser',
      loading: 'Chargement...',
      free: 'Gratuit',
      official: 'Officiel TG',
      copy: 'Copier',
      copied: 'Copié',
      share: 'Partager',
      search: 'Rechercher',
      verify: 'Vérifier',
      remove: 'Retirer',
      apply: 'Appliquer',
      save: 'Enregistrer',
      saving: 'Enregistrement...',
      visit: 'Visiter',
      open: 'Ouvert',
      closed: 'Fermé',
      whatsapp: 'WhatsApp',
      call: 'Appeler',
      qrCode: 'QR Code',
      details: 'Détails',
      continueShopping: 'Continuer mes achats',
      errorBoundaryTitle: 'Chargement de la page interrompu',
      errorBoundaryDesc:
        'Vérifiez votre connexion internet ou actualisez l’application si une nouvelle version vient d’être publiée.',
      reloadPage: 'Actualiser la page',
      backHome: 'Retour à l’accueil',
      unavailable: 'Indisponible'
    },
    nav: {
      homeAria: 'Accueil MINISTORE Togo',
      myStores: 'Mes Boutiques',
      createNewStore: '+ Créer une nouvelle boutique',
      explore: 'Explorer',
      stores: 'Boutiques',
      sell: 'Vendre',
      pricing: 'Abonnements',
      tracking: 'Suivi',
      account: 'Mon compte',
      admin: 'Admin',
      favoritesAria: 'Voir mes favoris',
      favoritesTitle: 'Mes favoris',
      cartAria: 'Voir le panier',
      login: 'Connexion',
      accountMenuTitle: 'Menu du compte',
      accountAndOrders: 'Mon compte & Commandes',
      favorites: 'Mes favoris',
      merchantSpace: 'Espace Commerçant',
      superAdminConsole: 'Console Super-Admin',
      logout: 'Se déconnecter',
      adminConsoleBtn: 'Console Admin',
      sellerSpaceBtn: 'Espace Vendeur',
      openStoreBtn: 'Ouvrir ma Boutique',
      sellShortBtn: 'Vendre',
      openMenuAria: 'Ouvrir le menu',
      closeMenuAria: 'Fermer le menu',
      exploreMinistore: 'Explorer MINISTORE',
      togoStores: 'Boutiques du Togo',
      orderTrackingFull: 'Suivi de Commande',
      loginOrRegister: 'Se connecter / Créer un compte',
      rolePreview: 'Prévisualisation rôle (Dev)',
      roleBuyer: 'Acheteur',
      roleSeller: 'Vendeur',
      roleAdmin: 'Admin',
      allCategoriesBtn: 'Toutes les catégories',
      searchModeProducts: 'Produits',
      searchModeStores: 'Boutiques',
      verifiedStoresLink: 'Boutiques vérifiées',
      newArrivalsLink: 'Nouveautés',
      helpAndTrackingLink: 'Suivi & Aide',
      sellOnMinistore: 'Vendre sur MINISTORE',
      deliverToLabel: 'Togo'
    },
    sectors: {
      vetements: 'Vêtements & Mode',
      chaussures: 'Chaussures & Baskets',
      sacs: 'Sacs & Maroquinerie',
      cosmetiques: 'Beauté & Cosmétiques',
      electronique: 'Téléphones & Électronique',
      alimentation: 'Alimentation & Épicerie',
      maison: 'Maison & Décoration',
      materiaux: 'Bricolage & Matériaux',
      autres: 'Autres Marchandises'
    },
    orderStatus: {
      pending: 'En attente',
      confirmed: 'Confirmée',
      preparing: 'Préparation',
      ready: 'Prête',
      delivered: 'Livrée',
      picked_up: 'Récupérée',
      cancelled: 'Annulée',
      rejected: 'Refusée'
    },
    home: {
      spaceSwitchAria: 'Choisir l’espace MINISTORE',
      spaceMarketLabel: 'Boutiques du Togo',
      spaceMarketHint: 'Acheter',
      spaceSellLabel: 'Vendre sur MINISTORE',
      spaceSellHint: 'Commerçants',
      marketHeroTitle: 'Les boutiques du Togo, accessibles en un clic.',
      marketHeroSubtitle:
        'Découvrez des vendeurs vérifiés à Lomé et partout au pays. Commandez simplement via WhatsApp ou directement sur la boutique.',
      marketHeroCta: 'Parcourir les boutiques',
      marketHeroSellLink: 'Vous vendez ? Ouvrir une boutique',
      marketTrustLine: '0% de commission · Paiement à la livraison ou Flooz / Mixx · Retrait & livraison au Togo',
      marketSellerBannerTitle: 'Vous vendez au Togo ?',
      marketSellerBannerDesc:
        'Créez votre boutique en ligne gratuitement, gérez vos stocks automatiquement et recevez vos commandes sur WhatsApp.',
      marketSellerBannerCta: 'Découvrir l’espace commerçants',
      sellBackToMarket: 'Voir les boutiques actives',
      allCategoriesTitle: 'Catégories',
      allCategoriesOption: 'Toutes les catégories',
      marketSearchPlaceholder: 'Que cherchez-vous ? Produit, boutique, quartier…',
      productsHeading: 'Produits disponibles',
      storesHeading: 'Boutiques populaires',
      noProductsMatch: 'Aucun produit ne correspond à votre filtre actuel.',
      showMoreProducts: 'Afficher plus de produits',
      sortLabel: 'Trier',
      sortPopular: 'Pertinence',
      sortPriceAsc: 'Prix croissant',
      sortPriceDesc: 'Prix décroissant',
      compactBannerTitle: 'Marché en ligne du Togo',
      compactBannerSub: 'Achetez directement auprès de commerçants locaux via WhatsApp ou sur la boutique.',
      viewPricingBtn: 'Voir les abonnements',
      backToMarketplace: '← Retour au marché',
      faqToggleShow: 'Afficher les questions fréquentes',
      faqToggleHide: 'Masquer les questions fréquentes',
      megaFeaturedTitle: 'Sélections par catégorie',
      megaViewAllInCategory: 'Parcourir la sélection',
      megaSeeMore: 'Voir plus',
      frequentSearchesTitle: 'Recherches fréquentes',
      seeAllCategoriesLink: 'Voir toutes les catégories',
      verifiedOnlyChip: 'Vendeurs vérifiés',
      visitStoreShort: 'La boutique',
      orderNowShort: 'Commander',
      chatWhatsAppShort: 'Discuter',
      heroKicker: 'Commerce Africain Moderne · Conçu pour le Togo',
      heroTitleBefore: 'Votre boutique togolaise en ligne, connectée à ',
      heroTitleHighlight: 'WhatsApp',
      heroSubtitleBefore:
        'Publiez vos articles avec tailles, couleurs et photos HD, automatisez vos stocks, partagez votre lien ou QR Code à Lomé et dans tout le Togo — avec ',
      heroSubtitleStrong: '0% de commission',
      heroSubtitleAfter: ' sur vos ventes.',
      heroPrimaryCta: 'Ouvrir ma boutique gratuite',
      heroSecondaryCta: 'Explorer les boutiques',
      guaranteeFreeTitle: '0 FCFA',
      guaranteeFreeDesc: 'Offre gratuite à vie',
      guaranteeCommTitle: '0%',
      guaranteeCommDesc: 'Commission sur ventes',
      guaranteePayTitle: 'Flooz & Mixx',
      guaranteePayDesc: 'Abonnements locaux',
      guaranteePilotTitle: '30 Jours',
      guaranteePilotDesc: 'Pilote Starter offert',
      heroImgAlt: 'Commerçant togolais présentant sa boutique moderne à Lomé',
      heroCardDesc: 'Catalogue + Stock + Commande WhatsApp',
      heroCardBadge: 'Officiel TG',
      directoryKicker: 'Marché Togolais',
      directoryTitle: 'Boutiques actives sur MINISTORE',
      directorySubtitle: 'Mode wax, électronique, épicerie fine et artisanat à Lomé et dans tout le pays.',
      searchPlaceholder: 'Nom, quartier (Agoè, Tokoin)...',
      searchAria: 'Rechercher une boutique',
      clearSearchAria: 'Effacer la recherche',
      cityFilterAria: 'Filtrer par ville',
      allCities: 'Toutes les villes',
      allSectorsPrefix: 'Toutes',
      resultSingular: 'résultat',
      resultPlural: 'résultats',
      emptySearchTitle: 'Aucune boutique ne correspond à votre recherche',
      emptySectorTitle: 'Aucune boutique active dans ce secteur',
      emptyDesc: 'Modifiez vos filtres ou lancez votre propre boutique gratuitement dès aujourd’hui.',
      seeAllStores: 'Voir toutes les boutiques',
      demoBadge: 'Boutique démo',
      certifiedPro: 'Certifié Pro',
      verified: 'Vérifié',
      planFreeBadge: 'Gratuit',
      whatsappAvailable: 'WhatsApp disponible',
      loadingMoreStores: 'Chargement des boutiques...',
      loadMoreStores: 'Charger plus de boutiques',
      featuredKicker: 'Sélection du Catalogue',
      featuredTitle: 'Aperçu rapide des articles disponibles',
      featuredHint: 'Cliquez sur un article pour voir la fiche détaillée ou commander',
      showcaseKicker: 'Univers Marchands',
      showcaseTitle: 'Adapté aux commerces du Togo',
      showcaseCards: [
        {
          title: 'Mode Wax, Boubous & Maroquinerie',
          desc: 'Gérez vos tailles, longueurs et coloris sans confusion sur WhatsApp.',
          img: '/assets/showcase/showcase-wax-fashion.jpg',
          sector: 'vetements'
        },
        {
          title: 'Téléphones & Électronique à Lomé',
          desc: 'Affichez vos stocks réels en temps réel et évitez les commandes en double.',
          img: '/assets/showcase/showcase-lome-electronics.jpg',
          sector: 'electronique'
        },
        {
          title: 'Alimentation, Épices & Terroir',
          desc: 'Proposez le retrait en boutique ou la livraison par quartier (Tokoin, Agoè, Bè…).',
          img: '/assets/showcase/showcase-togo-terroir.jpg',
          sector: 'alimentation'
        }
      ],
      workflowKicker: 'Mise en ligne rapide',
      workflowTitle: 'Comment vendre sur MINISTORE Togo',
      workflowSubtitle:
        'Quatre étapes concrètes pour transformer votre catalogue WhatsApp en vraie boutique professionnelle.',
      workflowSteps: [
        {
          step: '01',
          title: 'Créez votre boutique',
          desc: 'Choisissez votre nom, votre quartier au Togo et votre numéro WhatsApp de réception.'
        },
        {
          step: '02',
          title: 'Publiez vos articles',
          desc: 'Ajoutez vos photos, prix en FCFA, variantes (tailles, couleurs) et quantités en stock.'
        },
        {
          step: '03',
          title: 'Partagez lien & QR Code',
          desc: 'Diffusez votre lien /boutique/nom dans vos statuts WhatsApp, Facebook ou flyers.'
        },
        {
          step: '04',
          title: 'Confirmez & encaissez',
          desc: 'Validez les commandes pour réserver le stock et encaissez 100% directement.'
        }
      ],
      whyCards: [
        {
          title: 'Gestion automatique des stocks',
          descBefore: 'Une commande en attente ne bloque pas votre marchandise. Le stock est réservé ',
          descStrong: 'dès que vous confirmez',
          descAfter: '. En cas d’annulation ou de refus, les quantités reviennent aussitôt en rayon.'
        },
        {
          title: 'Commandes WhatsApp & Suivi Web',
          descBefore:
            'Chaque commande génère un code unique (ex : MN-7842) pour rassurer l’acheteur et envoyer le récapitulatif complet sur votre WhatsApp.'
        },
        {
          title: 'Isolation & Sécurité Multi-Boutiques',
          descBefore:
            'Chaque commerçant gère uniquement son catalogue et ses clients. Les prix sont vérifiés côté serveur pour empêcher toute manipulation lors de la commande.'
        }
      ],
      pilotKicker: 'Phase Pilote Gratuite',
      pilotTitle: 'Paiements d’abonnements désactivés pendant le pilote',
      pilotDesc:
        'Lancez votre boutique en ligne gratuitement (0 FCFA, 0% de commission). Aucun transfert Moov Money (Flooz) ou Yas (Mixx) n’est demandé pour le moment — les forfaits payants seront ouverts à l’issue du pilote.',
      pilotActiveBadge: 'Accès gratuit actif',
      momoKicker: 'Paiements Mobiles Locaux',
      momoTitle: 'Abonnements sans carte bancaire via Flooz & Mixx',
      momoSubtitle: 'Payez uniquement si vous souhaitez passer aux offres Starter ou Business Pro.',
      momoManualBadge: 'Vérification manuelle par référence SMS',
      momoOfficialNumber: 'Numéro officiel MINISTORE :',
      momoMoovHint: 'Composez *155# → Transfert d’argent → puis reportez la référence SMS dans votre Espace Vendeur.',
      momoYasHint: 'Composez *145# → Transfert d’argent → puis reportez la référence SMS dans votre Espace Vendeur.',
      pricingKicker: 'Tarifs Transparents',
      pricingTitle: 'Des forfaits adaptés à chaque commerçant',
      pricingSubtitle: 'Chaque boutique dispose de son propre abonnement. 0% de commission sur vos ventes.',
      monthly: 'Mensuel',
      yearly: 'Annuel',
      twoMonthsFree: '2 mois offerts',
      perMonth: 'mois',
      perYear: 'an',
      startFree: 'Commencer Gratuitement',
      paymentsDisabledPilot: 'Paiements désactivés (Pilote)',
      chooseStarter: 'Choisir l’offre Starter',
      chooseBusiness: 'Choisir l’offre Business Pro',
      pilotCalloutTitle: 'Programme Pilote 30 Jours Gratuit pour les commerçants togolais',
      pilotCalloutDesc:
        'Bénéficiez de toutes les fonctionnalités Starter gratuitement pendant 30 jours. À l’échéance, votre boutique bascule automatiquement sur l’offre gratuite sans interruption ni frais cachés.',
      faqKicker: 'Questions fréquentes',
      faqTitle: 'Tout savoir avant de lancer votre vitrine',
      plans: {
        free: {
          name: 'Gratuit',
          tagline: 'Pour tester et lancer sa première boutique au Togo',
          features: [
            'Jusqu’à 10 produits publiés',
            'URL boutique publique personnalisée',
            'Commandes internes & redirection WhatsApp',
            'Gestion automatique des stocks',
            'Retrait boutique et livraison Togo',
            'Support standard communautaire',
            '0% de commission sur vos ventes'
          ]
        },
        starter: {
          name: 'Starter',
          tagline: 'Pour les commerçants actifs qui veulent développer leurs ventes',
          badgeText: 'Populaire au Togo',
          features: [
            'Jusqu’à 50 produits publiés',
            'Variantes illimitées (tailles, couleurs, pointures)',
            'Jusqu’à 5 photos par produit',
            'QR Code haute définition prêt pour impression',
            'Statistiques des vues et des commandes',
            'Badge Commerçant Vérifié sur votre vitrine',
            'Support WhatsApp dédié en direct',
            '0% de commission sur vos ventes'
          ]
        },
        business: {
          name: 'Business Pro',
          tagline: 'Pour les boutiques établies, grossistes et marques togolaises',
          badgeText: 'Puissance maximale',
          features: [
            'Produits illimités (jusqu’à 1 000 articles)',
            'Export des commandes en Excel / CSV',
            'Jusqu’à 8 photos HD par article',
            'Mise en avant prioritaire sur MINISTORE',
            'Badge Officiel "Boutique Certifiée Pro"',
            'Gestion multi-zones de livraison Togo avancée',
            'Accès prioritaire aux nouveautés',
            'Assistance VIP WhatsApp 7j/7'
          ]
        }
      },
      faqItems: (isPilotPaymentsDisabled: boolean) => [
        {
          q: 'Puis-je vraiment ouvrir ma boutique gratuitement sur MINISTORE Togo ?',
          a: 'Oui. Le forfait Gratuit est à 0 FCFA/mois à vie avec jusqu’à 10 produits publiés, votre lien personnalisé (/boutique/votre-nom) et 0% de commission sur vos ventes. En plus, chaque nouvelle boutique bénéficie d’un pilote gratuit de 30 jours avec les fonctionnalités Starter.'
        },
        {
          q: 'Comment mes clients paient-ils leurs commandes ?',
          a: 'MINISTORE Togo ne prélève aucune commission et n’intermédie pas l’argent de vos ventes. Vos clients règlent directement à la livraison ou par transfert Moov Flooz / Yas Mixx directement sur votre propre numéro marchand.'
        },
        {
          q: 'Comment fonctionne la gestion automatique des stocks ?',
          a: 'Lorsqu’un client passe commande, votre stock reste intact tant qu’elle est « En attente ». Dès que vous cliquez sur « Confirmer », les quantités sont automatiquement réservées. Si la commande est annulée ou refusée, le stock est immédiatement restitué.'
        },
        {
          q: 'Comment payer mon abonnement Starter ou Business Pro au Togo ?',
          a: isPilotPaymentsDisabled
            ? 'Les paiements d’abonnements sont désactivés pendant la phase pilote gratuite. Vous pouvez ouvrir et utiliser votre boutique gratuitement sans aucun transfert Mobile Money.'
            : 'Dans votre Espace Vendeur > Abonnement, effectuez un transfert vers Moov Money Flooz (*155#) ou Yas Mixx (*145#), puis saisissez la référence SMS reçue pour activation.'
        },
        {
          q: 'L’application fonctionne-t-elle sur téléphone Android et avec une connexion lente ?',
          a: 'Oui. MINISTORE Togo est une application web progressive (PWA) légère, installable directement sur votre écran d’accueil Android, iPhone ou ordinateur sans passer par un store lourd, avec prise en charge hors-ligne de base.'
        }
      ]
    },
    storePublic: {
      notFoundTitle: 'Boutique introuvable',
      notFoundPrefix: 'L’adresse "/boutique/',
      notFoundSuffix: '" ne correspond à aucune boutique active au Togo.',
      backToStores: 'Retour aux boutiques',
      backOtherStores: '← Découvrir les autres boutiques',
      demoShowcase: 'Vitrine démo',
      inactivePreviewNotice:
        'Mode Aperçu : cette boutique est actuellement mise en pause (hors ligne) et n’est pas visible par les clients.',
      reactivateBtn: 'Réactiver',
      verifiedPro: 'Certifiée Pro',
      verified: 'Vérifiée',
      reviewsWord: 'avis',
      freeDeliveryFrom: 'Livraison offerte dès',
      shareTitle: 'Partager le lien de la boutique',
      shareLinkCopied: 'Lien de la boutique copié ! Partagez-le sur WhatsApp ou TikTok.',
      copyFailed: 'Impossible de copier le lien sur cet appareil.',
      callTitle: 'Appeler le commerçant',
      qrTitle: 'Afficher le QR Code de la boutique',
      deliveryPrefix: 'Livraison au Togo :',
      deliveryFrom: 'à partir de',
      homeDeliveryDisabled: 'Livraison à domicile désactivée',
      freePickupAt: 'Retrait gratuit en magasin',
      directPaymentNote: 'Paiement direct à la livraison ou Flooz/Mixx',
      allCatalog: 'Tout le catalogue',
      searchArticlePlaceholder: 'Rechercher un article...',
      inStockFilter: 'En stock',
      sortAria: 'Trier les articles',
      sortNewest: 'Nouveautés',
      sortPriceAsc: 'Prix croissant',
      sortPriceDesc: 'Prix décroissant',
      shownSingular: 'article affiché',
      shownPlural: 'articles affichés',
      noProductTitle: 'Aucun produit trouvé',
      noProductDesc: 'Aucun article ne correspond à votre recherche ou vos filtres dans cette boutique.',
      resetFilters: 'Réinitialiser les filtres',
      verifiedReviewsTitle: 'Avis vérifiés de clients',
      verifiedReviewsDesc: 'Avis déposés après livraison ou retrait effectif',
      ctaTitle: 'Vous vendez aussi au Togo ? Créez votre boutique gratuite',
      ctaDescBefore: 'Boutique propulsée par',
      ctaDescAfter: '· 0 % de commission · commandes sur WhatsApp.',
      ctaOpenSpace: 'Ouvrir mon espace',
      ctaLaunchStore: 'Lancer ma boutique',
      openStatusOpen: 'Ouvert',
      openStatusClosed: 'Fermé'
    },
    product: {
      photosWord: 'photos',
      addToFavoritesAria: 'Ajouter aux favoris',
      outOfStock: 'Rupture de stock',
      onlyLeftPrefix: 'Plus que',
      inStockPrefix: 'En stock',
      optionLabel: 'Option :',
      cartBtn: 'Panier',
      whatsappOrderTitle: 'Commander directement sur WhatsApp',
      closeQuickViewAria: 'Fermer la fiche produit',
      prevPhotoAria: 'Photo précédente',
      nextPhotoAria: 'Photo suivante',
      fallbackDesc: 'Article proposé par un commerçant togolais sur MINISTORE Togo.',
      chooseOption: 'Choisir une option :',
      decreaseQtyAria: 'Diminuer la quantité',
      increaseQtyAria: 'Augmenter la quantité',
      availableCount: 'disponible(s)',
      addToCartBtn: 'Ajouter au panier',
      orderDirectWhatsApp: 'Commander directement sur WhatsApp',
      linkCopiedShare: 'Lien copié pour WhatsApp / Facebook',
      shareArticle: 'Partager cet article (aperçu WhatsApp / Facebook)',
      productLinkCopiedToast: 'Lien du produit copié ! Partagez-le sur WhatsApp ou Facebook.',
      copyFailedToast: 'Impossible de copier le lien sur cet appareil.'
    },
    cart: {
      title: 'Mon Panier',
      itemSingular: 'article',
      itemPlural: 'articles',
      emptyTitle: 'Votre panier est vide',
      emptyDesc: 'Découvrez les boutiques togolaises et ajoutez des articles à votre panier.',
      selectedItems: 'Articles sélectionnés',
      decreaseAria: 'Diminuer',
      increaseAria: 'Augmenter',
      deleteAria: 'Supprimer',
      receptionMode: 'Mode de réception',
      deliveryTogo: 'Livraison Togo',
      deliverySub: 'À domicile ou au bureau',
      pickupStore: 'Retrait Boutique',
      pickupSub: 'Click & Collect',
      freeZero: 'Gratuit (0 FCFA)',
      deliveryZoneLabel: 'Zone de livraison proposée par',
      pickupLocationLabel: 'Lieu de retrait :',
      customerDetails: 'Vos coordonnées au Togo',
      fullNameLabel: 'Nom complet *',
      fullNamePlaceholder: 'Ex: Ablavi Mensah',
      phoneLabel: 'Téléphone Togo *',
      cityLabel: 'Ville *',
      lomeNeighborhoodLabel: 'Quartier de Lomé *',
      otherNeighborhoodPrefix: 'Quartier / Secteur',
      addressLabel: 'Repère précis / Rue / Maison *',
      addressPlaceholder: 'Ex: Face Pharmacie Ramco, maison portail bleu',
      notesLabel: 'Instructions particulières (optionnel)',
      notesPlaceholder: 'Ex: Appelez avant d’arriver',
      promoPlaceholder: 'Code promo (ex: LOME10)',
      promoInvalid: 'Code promo invalide.',
      promoAppliedPrefix: 'Code appliqué',
      freeDeliveryUnlocked: 'Livraison offerte débloquée sur cette commande.',
      freeDeliveryRemainingPrefix: 'Ajoutez',
      freeDeliveryRemainingSuffix: 'pour profiter de la livraison offerte.',
      subtotal: 'Sous-total articles',
      promoDiscount: 'Remise promo',
      receptionFee: 'Frais de réception',
      totalToPay: 'Total à régler',
      paymentNote: 'Paiement direct à la livraison ou par Flooz/Mixx au commerçant',
      sending: 'Envoi...',
      orderOnWhatsApp: 'Commander sur WhatsApp',
      validating: 'Validation...',
      validateOnMinistore: 'Valider sur MINISTORE',
      errorFullName: 'Veuillez renseigner votre nom complet.',
      errorPhone: 'Numéro togolais invalide. Format attendu : 8 chiffres (ex: 90 12 34 56 ou 70 12 34 56).',
      errorNeighborhood: 'Veuillez préciser votre quartier ou secteur au Togo.',
      errorAddress: 'Veuillez préciser votre repère ou adresse de livraison au Togo.',
      errorGeneric: 'Une erreur est survenue lors de la validation.'
    },
    wishlist: {
      dialogAria: 'Mes articles favoris',
      titlePrefix: 'Mes favoris',
      subtitle: 'Retrouvez les articles enregistrés sur cet appareil',
      closeAria: 'Fermer mes favoris',
      emptyTitle: 'Aucun article en favori pour le moment',
      emptyDesc: 'Cliquez sur le cœur d’un produit pour le sauvegarder ici et le retrouver rapidement plus tard.',
      exploreStores: 'Explorer les boutiques',
      defaultStoreName: 'Boutique MINISTORE',
      viewInAccount: 'Voir dans Mon compte'
    },
    tracking: {
      title: 'Suivi de Commande en Ligne',
      subtitleBefore: 'Entrez votre référence reçue par SMS ou WhatsApp (ex: ',
      subtitleAfter: ') pour connaître l’état de préparation et de livraison au Togo.',
      searchPlaceholder: 'Ex: MN-7842',
      emptyPromptTitle: 'Suivez votre colis en temps réel',
      emptyPromptDesc:
        'Saisissez le code de suivi communiqué lors de votre commande (ex : MN-7842) ci-dessus pour afficher sa progression.',
      notFoundPrefix: 'Aucune commande trouvée pour',
      notFoundDesc: 'Vérifiez le numéro de commande saisi ou contactez directement le commerçant sur WhatsApp.',
      placedOn: 'Passée le',
      contactSeller: 'Contacter le vendeur',
      orderCancelledTitle: 'Commande Annulée',
      orderRejectedTitle: 'Commande Refusée',
      failedDefaultDesc: 'Le commerçant ou le client a annulé cette commande. Le stock a été restitué.',
      progressLabel: 'Progression de la commande',
      steps: [
        { status: 'pending', label: 'En attente', desc: 'Reçue par le commerçant' },
        { status: 'confirmed', label: 'Confirmée', desc: 'Stock réservé pour vous' },
        { status: 'preparing', label: 'En préparation', desc: 'Articles en cours d’emballage' },
        { status: 'ready', label: 'Prête', desc: 'Prête pour départ ou retrait' },
        { status: 'delivered', label: 'Livrée / Récupérée', desc: 'Colis remis avec succès' }
      ],
      orderedItems: 'Articles commandés',
      qtyPrefix: 'Qté :',
      totalToPay: 'Total à payer',
      recipientAndMode: 'Coordonnées & Réception',
      recipientLabel: 'Destinataire :',
      modeLabel: 'Mode :',
      homeDelivery: 'Livraison à domicile/bureau',
      storePickup: 'Retrait en boutique',
      noteLabel: 'Note :',
      totalAmountLabel: 'Montant total :',
      privacyNotice:
        'Par mesure de confidentialité, vos coordonnées personnelles et le détail des articles sont masqués lors d’un suivi public sans connexion. Connectez-vous avec votre compte client ou consultez cet écran depuis l’appareil ayant passé la commande pour afficher les détails complets.',
      reviewTitlePrefix: 'Votre avis sur cette commande chez',
      reviewSubtitle:
        'Votre commande a été livrée ! Donnez votre avis vérifié pour aider les autres acheteurs au Togo.',
      reviewAlreadySubmitted: 'Merci beaucoup ! Votre évaluation vérifiée a déjà été publiée sur la boutique.',
      reviewAuthRequiredTitle: 'Authentification requise pour publier un avis vérifié',
      reviewAuthRequiredDesc:
        'Par sécurité, seul le compte client utilisé au moment de passer la commande peut déposer un avis unique après livraison.',
      reviewLoginBtn: 'Me connecter avec mon compte client',
      ratingLabel: 'Note sur 5 étoiles :',
      commentLabel: 'Votre commentaire :',
      commentPlaceholder: 'Qualité des articles, rapidité de livraison, accueil du vendeur...',
      publishing: 'Publication...',
      publishReview: 'Publier mon avis vérifié',
      reviewSaveError: 'Impossible d’enregistrer votre avis pour le moment.'
    },
    account: {
      syncPendingTitle: 'Synchronisation du profil en attente',
      syncPendingDefault: 'Votre session est active mais le profil Firestore n’a pas encore été synchronisé.',
      retrySync: 'Réessayer la synchronisation',
      guestTitle: 'Mon Compte MINISTORE Togo',
      guestDesc:
        'Connectez-vous pour gérer vos coordonnées de livraison, suivre vos commandes passées au Togo ou accéder à votre boutique.',
      loginBtn: 'Se connecter',
      registerBuyerBtn: 'Créer un compte acheteur',
      guestTrackingTitle: 'Suivre une commande sans connexion',
      guestTrackingPlaceholder: 'Code commande (ex: MN-7842)',
      trackBtn: 'Suivre',
      favoritesSubtitle: 'Articles sauvegardés pour les retrouver facilement',
      favoritesEmptyTitle: 'Aucun favori enregistré',
      favoritesEmptyDesc: 'Cliquez sur le cœur d’un article dans une boutique pour le garder ici.',
      roleAdmin: 'Super-Admin',
      roleMerchant: 'Commerçant',
      roleCustomer: 'Acheteur',
      myInfoTitle: 'Mes informations',
      myInfoDesc: 'Préremplissent automatiquement vos commandes sur MINISTORE Togo.',
      fullNameLabel: 'Nom complet *',
      phoneLabel: 'Téléphone Togo (WhatsApp / Appel)',
      emailLabel: 'Adresse e-mail',
      profileSaved: 'Profil enregistré.',
      profileUpdatedToast: '✓ Profil mis à jour avec succès !',
      saveProfileBtn: 'Enregistrer mon profil',
      errorFullName: 'Veuillez indiquer votre nom complet.',
      errorPhone: 'Numéro togolais invalide (8 chiffres attendus, ex: +228 90 12 34 56).',
      errorUpdate: 'Impossible de mettre à jour votre profil.',
      lookupTitle: 'Rechercher un code de suivi',
      myOrdersTitle: 'Mes commandes',
      myOrdersDesc: 'Historique des commandes associées à votre compte',
      noOrdersTitle: 'Aucune commande enregistrée sur ce compte',
      noOrdersDesc:
        'Parcourez les boutiques togolaises pour passer votre première commande, ou vérifiez un code reçu par SMS ci-dessus.',
      discoverStoresBtn: 'Découvrir les boutiques',
      trackShortBtn: 'Suivre'
    },
    auth: {
      modalLoginTitle: 'Connexion à MINISTORE Togo',
      modalRegisterTitle: 'Rejoindre MINISTORE Togo',
      modalForgotTitle: 'Récupération de mot de passe',
      modalLoginSub: 'Accédez à vos boutiques, stocks et commandes',
      modalRegisterSub: 'Lancez votre boutique en ligne sans commission',
      viewLoginTitle: 'Connexion à votre espace',
      viewRegisterTitle: 'Créer votre compte MINISTORE',
      viewForgotTitle: 'Mot de passe oublié',
      viewLoginSub: 'Gérez vos boutiques, produits et suivez vos commandes au Togo',
      viewRegisterSub: 'Démarrez gratuitement en quelques clics',
      viewForgotSub: 'Recevez un lien sécurisé par e-mail pour réinitialiser votre mot de passe',
      tabLogin: 'Se connecter',
      tabRegister: 'Créer un compte',
      tabRegisterShort: 'S’inscrire',
      roleLabel: 'Type de compte',
      rolePrompt: 'Vous êtes :',
      merchantRole: 'Commerçant',
      merchantSub: 'Vendre au Togo',
      customerRole: 'Acheteur',
      customerSub: 'Commander',
      continueGoogle: 'Continuer avec Google',
      connecting: 'Connexion en cours...',
      continueFacebook: 'Continuer avec Facebook',
      socialHint: 'Connexion rapide et sécurisée. Vos boutiques et commandes sont conservées.',
      orByEmail: 'ou par e-mail',
      nameLabel: 'Nom ou Raison sociale',
      emailLabel: 'Adresse e-mail',
      passwordLabel: 'Mot de passe',
      passwordPlaceholder: 'Minimum 6 caractères',
      forgotPassword: 'Mot de passe oublié ?',
      submitLogin: 'Accéder à mon espace',
      submitRegister: 'Créer mon compte',
      sendResetLink: 'Envoyer le lien de réinitialisation',
      backToLogin: '← Retour à la connexion',
      resetIntro:
        'Saisissez l’adresse e-mail de votre compte MINISTORE Togo. Vous recevrez un lien sécurisé pour réinitialiser votre mot de passe.',
      resetSuccessTitle: 'E-mail envoyé avec succès !',
      resetSuccessPrefix: 'Vérifiez votre boîte de réception (et vos spams) à l’adresse',
      resetSuccessSuffix: 'puis suivez le lien reçu.',
      securityFooter: 'Connexion chiffrée · Données protégées au Togo',
      errEmailInvalid: 'Veuillez saisir une adresse e-mail valide.',
      errPasswordShort: 'Le mot de passe doit comporter au moins 6 caractères.'
    },
    footer: {
      tagline: 'Le commerce togolais en ligne, simple et direct',
      description:
        'Plateforme multi-boutiques conçue pour les commerçants de Lomé, Kara, Sokodé, Kpalimé et de tout le Togo. Créez votre catalogue, réservez vos stocks dès confirmation et recevez vos commandes sur WhatsApp ou sur le web.',
      momoHeading: 'Abonnements Flooz & Mixx',
      navHeading: 'Navigation',
      guaranteesHeading: 'Garanties MINISTORE',
      guarantees: [
        '0% de commission sur vos ventes',
        'Paiements clients directs au vendeur',
        'Stocks réservés dès confirmation',
        'Web installable (PWA) & Android'
      ],
      copyrightSuffix: 'MINISTORE Togo. Monnaie : Franc CFA (XOF).',
      trackOrder: 'Suivre une commande',
      privacyPolicy: 'Politique de confidentialité',
      dataDeletion: 'Suppression des données'
    },
    offline: {
      reconnected: 'Connexion rétablie · Synchronisation cloud active.',
      offline:
        'Mode hors ligne · Les boutiques et commandes déjà consultées restent accessibles.',
      unstable:
        'Connexion instable · Affichage du cache local en attendant le réseau.',
      cachedOrdersLabel: 'en cache',
      lastSyncPrefix: 'Synchro :',
      retryBtn: 'Réessayer',
      checkingBtn: 'Vérification…'
    },
    orderAlert: {
      testTitle: 'Test d’alerte commande',
      newOrderTitle: 'Nouvelle commande',
      closeAria: 'Fermer l’alerte de commande',
      later: 'Plus tard',
      viewOrder: 'Voir la commande'
    },
    pwa: {
      installing: 'Installation...',
      installApp: 'Installer l’application',
      installFull: 'Installer MINISTORE Togo',
      installShort: 'Installer',
      installTitle: 'Installer MINISTORE Togo sur votre téléphone ou PC',
      iosTitle: 'Installer MINISTORE Togo',
      iosSubtitle: 'Accès rapide depuis votre écran d’accueil',
      understood: 'Compris'
    },
    qr: {
      subtitle: 'QR Code officiel généré localement pour vitrine, flyers et emballages',
      errorText: 'Impossible de générer le QR Code. Utilisez le bouton Copier le lien ci-dessous.',
      downloadPng: 'Télécharger le QR Code (PNG)',
      linkCopied: 'Lien copié dans le presse-papier !',
      copyPublicLink: 'Copier le lien public',
      shareWhatsApp: 'Partager sur WhatsApp'
    }
  },
  ee: {
    lang: {
      label: 'Gbe',
      switchTo: 'Trɔ yi Fransegbe me',
      ariaGroup: 'Gbe tiatia'
    },
    common: {
      close: 'Tu',
      cancel: 'Dzudzɔe',
      reset: 'Gbugbɔ dze egɔme',
      loading: 'Ele tsɔtsɔm...',
      free: 'Faa',
      official: 'TG Dzodzome',
      copy: 'Kɔpi',
      copied: 'Wokɔpii',
      share: 'Ma',
      search: 'Di',
      verify: 'Kpɔ egbɔ',
      remove: 'Ðe ɖa',
      apply: 'Zãe',
      save: 'Dzra ɖo',
      saving: 'Ele dzadzram ɖo...',
      visit: 'Yi eme',
      open: 'Eʋu',
      closed: 'Etu',
      whatsapp: 'WhatsApp',
      call: 'Yɔ',
      qrCode: 'QR Code',
      details: 'Nu bubuwo',
      continueShopping: 'Yi nuƒleƒle dzi',
      errorBoundaryTitle: 'Axaa ƒe ʋuʋu tɔ',
      errorBoundaryDesc:
        'Kpɔ wò internet kaƒomɔ ɖa alo gbugbɔ trɔ axaa ne wode dɔ yeye aɖe ɖe edzi.',
      reloadPage: 'Gbugbɔ trɔ axaa',
      backHome: 'Trɔ yi gɔmedzedze',
      unavailable: 'Meli o'
    },
    nav: {
      homeAria: 'MINISTORE Togo gɔmedzedze',
      myStores: 'Nye Asitsaƒewo',
      createNewStore: '+ Ʋu asitsaƒe yeye',
      explore: 'Kpɔ',
      stores: 'Asitsaƒewo',
      sell: 'Dzra nu',
      pricing: 'Fexexewo',
      tracking: 'Dɔa kpɔkpɔ',
      account: 'Nye akɔnt',
      admin: 'Admin',
      favoritesAria: 'Kpɔ nye lɔlɔ̃tɔwo',
      favoritesTitle: 'Nye lɔlɔ̃tɔwo',
      cartAria: 'Kpɔ kusii',
      login: 'Ge eme',
      accountMenuTitle: 'Akɔnt ƒe dzesiwo',
      accountAndOrders: 'Nye akɔnt & Nudɔdɔwo',
      favorites: 'Nye lɔlɔ̃tɔwo',
      merchantSpace: 'Asitsala ƒe teƒe',
      superAdminConsole: 'Admin Gã ƒe teƒe',
      logout: 'Do go',
      adminConsoleBtn: 'Admin Teƒe',
      sellerSpaceBtn: 'Asitsala Teƒe',
      openStoreBtn: 'Ʋu nye Asitsaƒe',
      sellShortBtn: 'Dzra nu',
      openMenuAria: 'Ʋu dzesiwo',
      closeMenuAria: 'Tu dzesiwo',
      exploreMinistore: 'Kpɔ MINISTORE',
      togoStores: 'Togo Asitsaƒewo',
      orderTrackingFull: 'Nudɔdɔ ƒe nɔnɔme',
      loginOrRegister: 'Ge eme / Wɔ akɔnt yeye',
      rolePreview: 'Kpɔɖeŋu ƒe ŋusẽ (Dev)',
      roleBuyer: 'Nuƒlela',
      roleSeller: 'Asitsala',
      roleAdmin: 'Admin',
      allCategoriesBtn: 'Akpawo katã',
      searchModeProducts: 'Nuwo',
      searchModeStores: 'Asitsaƒewo',
      verifiedStoresLink: 'Asitsaƒe dzodzomewo',
      newArrivalsLink: 'Nu yeyewo',
      helpAndTrackingLink: 'Kpekpeɖeŋu & Dɔa',
      sellOnMinistore: 'Dzra nu le MINISTORE',
      deliverToLabel: 'Togo'
    },
    sectors: {
      vetements: 'Awuwo & Atakpa',
      chaussures: 'Afɔkpawo',
      sacs: 'Kpluwo & Kotokuwo',
      cosmetiques: 'Ametiti & Kɔsmetiki',
      electronique: 'Kaƒomɔ̃ & Elektro',
      alimentation: 'Nuɖuɖu & Dzogbe',
      maison: 'Aƒemenuwo',
      materiaux: 'Dɔwɔnuwo & Xɔtunuwo',
      autres: 'Nu bubuwo'
    },
    orderStatus: {
      pending: 'Le lalam',
      confirmed: 'Woɖo kpe edzi',
      preparing: 'Wole edzram ɖo',
      ready: 'Esɔ gbɔ',
      delivered: 'Woɖoe ɖa',
      picked_up: 'Woxɔe',
      cancelled: 'Wodzudzɔe',
      rejected: 'Wogbe'
    },
    home: {
      spaceSwitchAria: 'Tia MINISTORE ƒe teƒe',
      spaceMarketLabel: 'Togo Asitsaƒewo',
      spaceMarketHint: 'Ƒle nu',
      spaceSellLabel: 'Dzra nu le MINISTORE',
      spaceSellHint: 'Asitsalawo',
      marketHeroTitle: 'Togo asitsaƒewo, bɔbɔe le teƒe ɖeka.',
      marketHeroSubtitle:
        'Kpɔ asitsala dzodzomewo le Lomé kple dukɔa katã. Dɔ nu bɔbɔe to WhatsApp alo asitsaƒea dzi tẽe.',
      marketHeroCta: 'Kpɔ asitsaƒewo',
      marketHeroSellLink: 'Èdzraa nu bea? Ʋu wò asitsaƒe',
      marketTrustLine: '0% gaxɔxɔ · Ga xexe ne wotsɔe vɛ alo Flooz / Mixx · Lomé & Togo katã',
      marketSellerBannerTitle: 'Èdzraa nu le Togo bea?',
      marketSellerBannerDesc:
        'Ʋu wò asitsaƒe faa, dzra wò agbɔsɔsɔ ɖo ɖe mɔ̃ dzi eye nàxɔ nudɔdɔwo le WhatsApp dzi.',
      marketSellerBannerCta: 'Kpɔ asitsalawo ƒe teƒe',
      sellBackToMarket: 'Kpɔ asitsaƒe siwo le dɔ wɔm',
      allCategoriesTitle: 'Akpawo',
      allCategoriesOption: 'Akpawo katã',
      marketSearchPlaceholder: 'Nu ka nèle didim? Nu, asitsaƒe, nutome…',
      productsHeading: 'Nu siwo li',
      storesHeading: 'Asitsaƒe nyuiwo',
      noProductsMatch: 'Womekpɔ nu aɖeke na wò didi o.',
      showMoreProducts: 'Kpɔ nu bubuwo',
      sortLabel: 'Ɖo wo',
      sortPopular: 'Nyuiwo',
      sortPriceAsc: 'Ga sue gbã',
      sortPriceDesc: 'Ga gã gbã',
      compactBannerTitle: 'Togo Asi le ka dzi',
      compactBannerSub: 'Ƒle nu tẽe tso Togo asitsalawo gbɔ to WhatsApp alo asitsaƒea dzi.',
      viewPricingBtn: 'Kpɔ fexexewo',
      backToMarketplace: '← Trɔ yi asi me',
      faqToggleShow: 'Kpɔ biabiawo',
      faqToggleHide: 'Ɣla biabiawo',
      megaFeaturedTitle: 'Tiatiawo le akpawo nu',
      megaViewAllInCategory: 'Kpɔ akpa sia katã',
      megaSeeMore: 'Kpɔ bubuwo',
      frequentSearchesTitle: 'Nu siwo wodina wu',
      seeAllCategoriesLink: 'Kpɔ akpawo katã',
      verifiedOnlyChip: 'Asitsala dzodzomewo',
      visitStoreShort: 'Asitsaƒea',
      orderNowShort: 'Dɔ nu',
      chatWhatsAppShort: 'Ƒo nu',
      heroKicker: 'Egbegbe Afrika Asitsatsa · Wowɔe na Togo',
      heroTitleBefore: 'Wò Togo asitsaƒe le ka dzi, ekadodo kple ',
      heroTitleHighlight: 'WhatsApp',
      heroSubtitleBefore:
        'De wò nuwo kple fotowo, dzra wò agbɔsɔsɔ ɖo ɖe mɔ̃ dzi, ma wò link alo QR Code le Lomé kple Togo katã — ',
      heroSubtitleStrong: '0% gaxɔxɔ',
      heroSubtitleAfter: ' le wò nudzadzrawo dzi.',
      heroPrimaryCta: 'Ʋu nye asitsaƒe faa',
      heroSecondaryCta: 'Kpɔ asitsaƒewo',
      guaranteeFreeTitle: '0 FCFA',
      guaranteeFreeDesc: 'Eʋu faa tegbee',
      guaranteeCommTitle: '0%',
      guaranteeCommDesc: 'Gaxɔxɔ le dzadzra dzi',
      guaranteePayTitle: 'Flooz & Mixx',
      guaranteePayDesc: 'Miafe ga xeƒewo',
      guaranteePilotTitle: 'Ŋkeke 30',
      guaranteePilotDesc: 'Starter dodokpɔ faa',
      heroImgAlt: 'Togo asitsala le eƒe egbegbe asitsaƒe fiam le Lomé',
      heroCardDesc: 'Nuxlẽgbalẽ + Agbɔsɔsɔ + WhatsApp',
      heroCardBadge: 'TG Dzodzome',
      directoryKicker: 'Togo Asi',
      directoryTitle: 'Asitsaƒe siwo le dɔ wɔm le MINISTORE',
      directorySubtitle: 'Awuwo, kaƒomɔ̃wo, nuɖuɖu kple asinudɔwɔwɔwo le Lomé kple dukɔa katã.',
      searchPlaceholder: 'Ŋkɔ, nutome (Agoè, Tokoin)...',
      searchAria: 'Di asitsaƒe',
      clearSearchAria: 'Tutu didi la',
      cityFilterAria: 'Tia du',
      allCities: 'Duwo katã',
      allSectorsPrefix: 'Katã',
      resultSingular: 'kpɔɖeŋu',
      resultPlural: 'kpɔɖeŋuwo',
      emptySearchTitle: 'Asitsaƒe aɖeke mesɔ kple wò didi o',
      emptySectorTitle: 'Asitsaƒe aɖeke meli le akpa sia o',
      emptyDesc: 'Trɔ wò tiatiawo alo ʋu wò ŋutɔ wò asitsaƒe faa egbe.',
      seeAllStores: 'Kpɔ asitsaƒewo katã',
      demoBadge: 'Kpɔɖeŋu',
      certifiedPro: 'Pro Dzodzome',
      verified: 'Woɖo kpe edzi',
      planFreeBadge: 'Faa',
      whatsappAvailable: 'WhatsApp li',
      loadingMoreStores: 'Ele asitsaƒe bubuwo tsɔm...',
      loadMoreStores: 'Kpɔ asitsaƒe bubuwo',
      featuredKicker: 'Nuxlẽgbalẽ ƒe Tiatia',
      featuredTitle: 'Nu siwo li fifia kpɔkpɔ kaba',
      featuredHint: 'Zi nu aɖe dzi ne nàkpɔ eƒe nyatakakawo alo nàdɔe',
      showcaseKicker: 'Asitsatsa ƒe Akpawo',
      showcaseTitle: 'Esɔ na Togo asitsalawo',
      showcaseCards: [
        {
          title: 'Wax Awuwo, Bubu & Kotokuwo',
          desc: 'Dzra wò lolomewo kple amadedewo ɖo nyuie le WhatsApp dzi.',
          img: '/assets/showcase/showcase-wax-fashion.jpg',
          sector: 'vetements'
        },
        {
          title: 'Kaƒomɔ̃wo & Elektro le Lomé',
          desc: 'Ðe nu siwo li ŋutɔŋutɔ fia ne nudɔdɔwo nagatɔtɔ o.',
          img: '/assets/showcase/showcase-lome-electronics.jpg',
          sector: 'electronique'
        },
        {
          title: 'Nuɖuɖu, Dɔme & Miafe Nuwo',
          desc: 'Na woaxɔ nu le asitsaƒe alo woaɖoe ɖe nutomewo (Tokoin, Agoè, Bè…).',
          img: '/assets/showcase/showcase-togo-terroir.jpg',
          sector: 'alimentation'
        }
      ],
      workflowKicker: 'Dɔwɔwɔ kaba',
      workflowTitle: 'Ale si nàdzra nu le MINISTORE Togo',
      workflowSubtitle: 'Afɔɖeɖe ene siwo ana wò WhatsApp nudzadzra nazu asitsaƒe gã.',
      workflowSteps: [
        {
          step: '01',
          title: 'Ʋu wò asitsaƒe',
          desc: 'Tia wò ŋkɔ, wò nutome le Togo kple wò WhatsApp xɔxɔ kaƒomɔ.'
        },
        {
          step: '02',
          title: 'De wò nuwo',
          desc: 'Tsɔ wò fotowo, asixɔxɔ le FCFA me, vovototowo kple agbɔsɔsɔ kpee.'
        },
        {
          step: '03',
          title: 'Ma link & QR Code',
          desc: 'Kaka wò link /boutique/ŋkɔ ɖe WhatsApp status, Facebook alo agbalẽviwo dzi.'
        },
        {
          step: '04',
          title: 'Ðo kpe edzi & xɔ ga',
          desc: 'Lɔ̃ ɖe nudɔdɔwo dzi ne nàdzra nu la ɖo eye nàxɔ wò ga 100%.'
        }
      ],
      whyCards: [
        {
          title: 'Agbɔsɔsɔ ƒe dzadzraɖo le eɖokui si',
          descBefore: 'Nudɔdɔ si le lalam mexea wò nuwo o. Nu la dzra ɖo ',
          descStrong: 'zi si nèɖo kpe edzi',
          descAfter: '. Ne wogbee alo wodzudzɔe la, egbugbɔa yina eƒe teƒe.'
        },
        {
          title: 'WhatsApp Nudɔdɔ & Dɔkpɔkpɔ',
          descBefore:
            'Nudɔdɔ ɖe sia ɖe naa dzesi tɔxɛ (kpɔɖeŋu: MN-7842) na nuƒlela eye wòɖoa nuwo katã ɖe wò WhatsApp.'
        },
        {
          title: 'Dedienɔnɔ na asitsaƒe ɖe sia ɖe',
          descBefore:
            'Asitsala ɖe sia ɖe kpɔa eya ŋutɔ eƒe nuwo kple asisiwo ko. Wokpɔa asixɔxɔwo gbɔ nyuie.'
        }
      ],
      pilotKicker: 'Dodokpɔ Ɣeyiɣi Faa',
      pilotTitle: 'Fexexe ɖe dɔdɔ dzi tɔ le dodokpɔ sia me',
      pilotDesc:
        'Ʋu wò asitsaƒe le ka dzi faa (0 FCFA, 0% gaxɔxɔ). Womabi Moov Money (Flooz) alo Yas (Mixx) ga aɖeke fifia o.',
      pilotActiveBadge: 'Faa dɔwɔwɔ le eme',
      momoKicker: 'Miafe Ga Xeƒewo',
      momoTitle: 'Fexexe kple Flooz & Mixx',
      momoSubtitle: 'Xe ga ne èdi be yeatrɔ yi Starter alo Business Pro ɖeɖeko.',
      momoManualBadge: 'Wokpɔa SMS dzesi gbɔ',
      momoOfficialNumber: 'MINISTORE kaƒomɔ dzodzome:',
      momoMoovHint: 'Tɔ *155# → Gaɖoɖo → eye nàŋlɔ SMS dzesi la ɖe wò Asitsala Teƒe.',
      momoYasHint: 'Tɔ *145# → Gaɖoɖo → eye nàŋlɔ SMS dzesi la ɖe wò Asitsala Teƒe.',
      pricingKicker: 'Asixɔxɔ siwo le gaglãa',
      pricingTitle: 'Tiatiawo siwo sɔ na asitsala ɖe sia ɖe',
      pricingSubtitle: 'Asitsaƒe ɖe sia ɖe kpɔa eya ŋutɔ eƒe tiatia. 0% gaxɔxɔ le dzadzra dzi.',
      monthly: 'Ɣleti ɖe sia ɖe',
      yearly: 'Ƒe ɖe sia ɖe',
      twoMonthsFree: 'Ɣleti 2 faa',
      perMonth: 'ɣleti',
      perYear: 'ƒe',
      startFree: 'Dze egɔme Faa',
      paymentsDisabledPilot: 'Fexexe tɔ (Dodokpɔ)',
      chooseStarter: 'Tia Starter',
      chooseBusiness: 'Tia Business Pro',
      pilotCalloutTitle: 'Ŋkeke 30 Dodokpɔ Faa na Togo asitsalawo',
      pilotCalloutDesc:
        'Zã Starter ƒe dɔwɔnuwo katã faa ŋkeke 30. Ne ewu enu la, wò asitsaƒe atrɔ yi faa tiatia dzi ga vɔvɔ̃ manɔmee.',
      faqKicker: 'Nyabiase siwo bɔ',
      faqTitle: 'Nya katã si nàdi hafi adze egɔme',
      plans: {
        free: {
          name: 'Faa',
          tagline: 'Na amesiwo di be yewoadze asitsaƒe gbãtɔ gɔme le Togo',
          features: [
            'Nu siwo ade 10 le ka dzi',
            'Wò ŋutɔ wò asitsaƒe link',
            'Nudɔdɔwo & WhatsApp kadodo',
            'Agbɔsɔsɔ ƒe dzadzraɖo le eɖokui si',
            'Xɔle asitsaƒe & nutsɔtsɔ vɛ le Togo',
            'Kpekpeɖeŋu gɔme',
            '0% gaxɔxɔ le wò dzadzrawo dzi'
          ]
        },
        starter: {
          name: 'Starter',
          tagline: 'Na asitsala siwo di be yewoƒe dzadzra nadzi ɖe edzi',
          badgeText: 'Enyaŋu le Togo',
          features: [
            'Nu siwo ade 50 le ka dzi',
            'Vovototowo manɔ seɖoƒee (lolome, amadede)',
            'Foto 5 na nu ɖe sia ɖe',
            'QR Code nyui si sɔ na agbalẽta',
            'Akɔntabubu ɖe nudɔdɔwo dzi',
            'Dzesi si fia be woɖo kpe wò asitsaƒe dzi',
            'WhatsApp kpekpeɖeŋu tɔxɛ',
            '0% gaxɔxɔ le wò dzadzrawo dzi'
          ]
        },
        business: {
          name: 'Business Pro',
          tagline: 'Na asitsaƒe gãwo kple Togo dɔwɔƒe xɔŋkɔwo',
          badgeText: 'Ŋusẽ gãtɔ',
          features: [
            'Nuwo manɔ seɖoƒee (va ɖo 1 000)',
            'Nudɔdɔwo ɖeɖe ɖe Excel / CSV me',
            'Foto HD 8 na nu ɖe sia ɖe',
            'Wotsɔa wò asitsaƒe ɖoa ŋgɔ le MINISTORE',
            'Dzesi "Pro Asitsaƒe Dzodzome"',
            'Nutsɔtsɔ vɛ ƒe nutome gãwo dzadzraɖo',
            'Mɔnu yeyewo kpɔkpɔ gbã',
            'VIP WhatsApp kpekpeɖeŋu ŋkeke 7/7'
          ]
        }
      },
      faqItems: (isPilotPaymentsDisabled: boolean) => [
        {
          q: 'Ðe mate ŋu aʋu nye asitsaƒe faa nyateƒe le MINISTORE Togo dzi?',
          a: 'Ɛ̃. Faa tiatia la nye 0 FCFA tegbee, kple nu siwo ade 10, wò ŋutɔ wò link (/boutique/wò-ŋkɔ) kple 0% gaxɔxɔ. Hekpe ɖe eŋu la, asitsaƒe yeye ɖe sia ɖe kpɔa ŋkeke 30 Starter dodokpɔ faa.'
        },
        {
          q: 'Aleke nye asisiwo axea woƒe nudɔdɔwo ƒe ga?',
          a: 'MINISTORE Togo mexɔa ga aɖeke le dzadzra dzi o. Wò asisiwo xea ga tẽe ne wotsɔ nu la vɛ alo to Moov Flooz / Yas Mixx dzi ɖe wò kaƒomɔ dzi.'
        },
        {
          q: 'Aleke agbɔsɔsɔ ƒe dzadzraɖo wɔa dɔe?',
          a: 'Ne asisi dɔ nu la, agbɔsɔsɔ la meɖena dzi o zi si wòle « Le lalam ». Zi si nèzi « Ðo kpe edzi » ko la, edzraa nu la ɖo. Ne wogbee alo wodzudzɔe la, egbugbɔa yina eƒe teƒe.'
        },
        {
          q: 'Aleke maxe Starter alo Business Pro ƒe ga le Togo?',
          a: isPilotPaymentsDisabled
            ? 'Fexexe tɔ le dodokpɔ ɣeyiɣi faa sia me. Àte ŋu azã wò asitsaƒe faa ga aɖeke xexe manɔmee.'
            : 'Le wò Asitsala Teƒe > Abonnement me la, ɖo ga ɖe Moov Money Flooz (*155#) alo Yas Mixx (*145#), eye nàŋlɔ SMS dzesi la.'
        },
        {
          q: 'Ðe dɔ sia wɔa dɔ le Android kaƒomɔ dzi ne internet mele sesẽm o?',
          a: 'Ɛ̃. MINISTORE Togo nye PWA bɔbɔe si nàte ŋu aɖo wò Android, iPhone alo kɔmpiuta dzi bɔbɔe.'
        }
      ]
    },
    storePublic: {
      notFoundTitle: 'Womekpɔ asitsaƒe la o',
      notFoundPrefix: 'Link "/boutique/',
      notFoundSuffix: '" mesɔ kple asitsaƒe aɖeke si le dɔ wɔm le Togo o.',
      backToStores: 'Trɔ yi asitsaƒewo',
      backOtherStores: '← Kpɔ asitsaƒe bubuwo',
      demoShowcase: 'Kpɔɖeŋu',
      inactivePreviewNotice: 'Kpɔkpɔ ko: asitsaƒe sia le dzudzɔm fifia eye asisiwo mate ŋu akpɔe o.',
      reactivateBtn: 'Gbugbɔ ʋui',
      verifiedPro: 'Pro Dzodzome',
      verified: 'Woɖo kpe edzi',
      reviewsWord: 'susuwo',
      freeDeliveryFrom: 'Nutsɔtsɔ vɛ faa tso',
      shareTitle: 'Ma asitsaƒe la ƒe link',
      shareLinkCopied: 'Wokɔpi asitsaƒe la ƒe link! Mae le WhatsApp alo TikTok dzi.',
      copyFailed: 'Womate ŋu akɔpi link la le mɔ̃ sia dzi o.',
      callTitle: 'Yɔ asitsala la',
      qrTitle: 'Fia asitsaƒe la ƒe QR Code',
      deliveryPrefix: 'Nutsɔtsɔ vɛ le Togo:',
      deliveryFrom: 'tso',
      homeDeliveryDisabled: 'Nutsɔtsɔ yi aƒeme meli o',
      freePickupAt: 'Xɔe faa le asitsaƒe',
      directPaymentNote: 'Ga xexe tẽe ne wotsɔe vɛ alo Flooz/Mixx',
      allCatalog: 'Nuwo katã',
      searchArticlePlaceholder: 'Di nu aɖe...',
      inStockFilter: 'Nu siwo li',
      sortAria: 'Ðo nuwo ɖe ɖoɖo nu',
      sortNewest: 'Nu yeyewo',
      sortPriceAsc: 'Home tso sue yi gã',
      sortPriceDesc: 'Home tso gã yi sue',
      shownSingular: 'nu ɖefia',
      shownPlural: 'nuwo ɖefia',
      noProductTitle: 'Womekpɔ nu aɖeke o',
      noProductDesc: 'Nu aɖeke mesɔ kple wò didi alo tiatia le asitsaƒe sia me o.',
      resetFilters: 'Tutu tiatiawo',
      verifiedReviewsTitle: 'Asisiwo ƒe susu dzodzomewo',
      verifiedReviewsDesc: 'Susu siwo wode ne woxɔ woƒe nuwo vɔ',
      ctaTitle: 'Wò hã èdzraa nu le Togo? Ʋu wò asitsaƒe faa',
      ctaDescBefore: 'Asitsaƒe le dɔ wɔm le',
      ctaDescAfter: '· 0% gaxɔxɔ · nudɔdɔ le WhatsApp dzi.',
      ctaOpenSpace: 'Ʋu nye teƒe',
      ctaLaunchStore: 'Ʋu nye asitsaƒe',
      openStatusOpen: 'Eʋu',
      openStatusClosed: 'Etu'
    },
    product: {
      photosWord: 'fotowo',
      addToFavoritesAria: 'Tsɔe kpe ɖe nye lɔlɔ̃tɔwo ŋu',
      outOfStock: 'Evɔ',
      onlyLeftPrefix: 'Esusɔ',
      inStockPrefix: 'Eli',
      optionLabel: 'Tiatia:',
      cartBtn: 'Kusi',
      whatsappOrderTitle: 'Dɔ nu tẽe le WhatsApp dzi',
      closeQuickViewAria: 'Tu nu la ƒe nyatakaka',
      prevPhotoAria: 'Foto si do ŋgɔ',
      nextPhotoAria: 'Foto si kplɔe ɖo',
      fallbackDesc: 'Nu si Togo asitsala tsɔ da ɖe MINISTORE Togo dzi.',
      chooseOption: 'Tia ɖeka:',
      decreaseQtyAria: 'Ðe agbɔsɔsɔ dzi',
      increaseQtyAria: 'Dzi agbɔsɔsɔ ɖe edzi',
      availableCount: 'li',
      addToCartBtn: 'De kusi me',
      orderDirectWhatsApp: 'Dɔ nu tẽe le WhatsApp dzi',
      linkCopiedShare: 'Wokɔpi link na WhatsApp / Facebook',
      shareArticle: 'Ma nu sia (WhatsApp / Facebook)',
      productLinkCopiedToast: 'Wokɔpi nu la ƒe link! Mae le WhatsApp alo Facebook dzi.',
      copyFailedToast: 'Womate ŋu akɔpi link la le mɔ̃ sia dzi o.'
    },
    cart: {
      title: 'Nye Kusi',
      itemSingular: 'nu',
      itemPlural: 'nuwo',
      emptyTitle: 'Wò kusi me le ƒuƒlu',
      emptyDesc: 'Kpɔ Togo asitsaƒewo eye nàde nuwo wò kusi me.',
      selectedItems: 'Nu siwo nèti',
      decreaseAria: 'Ðe dzi',
      increaseAria: 'Dzi ɖe edzi',
      deleteAria: 'Ðe ɖa',
      receptionMode: 'Ale si nàxɔe',
      deliveryTogo: 'Nutsɔtsɔ vɛ (Togo)',
      deliverySub: 'Yi aƒeme alo dɔwɔƒe',
      pickupStore: 'Xɔe le asitsaƒe',
      pickupSub: 'Yi xɔe ŋutɔ',
      freeZero: 'Faa (0 FCFA)',
      deliveryZoneLabel: 'Nutsɔtsɔ vɛ nutome tso',
      pickupLocationLabel: 'Xɔƒe:',
      customerDetails: 'Wò nyatakakawo le Togo',
      fullNameLabel: 'Ŋkɔ blibo *',
      fullNamePlaceholder: 'Kpɔɖeŋu: Ablavi Mensah',
      phoneLabel: 'Togo kaƒomɔ *',
      cityLabel: 'Du *',
      lomeNeighborhoodLabel: 'Lomé nutome *',
      otherNeighborhoodPrefix: 'Nutome',
      addressLabel: 'Mɔdzesi / Aƒeme / Xɔ *',
      addressPlaceholder: 'Kpɔɖeŋu: Ramco gbo, aƒe si ƒe agbo le blɔ',
      notesLabel: 'Nya bubuwo (mele dzidzi o)',
      notesPlaceholder: 'Kpɔɖeŋu: Yɔm hafi nàva',
      promoPlaceholder: 'Promo dzesi (ex: LOME10)',
      promoInvalid: 'Promo dzesi sia mesɔ o.',
      promoAppliedPrefix: 'Wozã dzesi',
      freeDeliveryUnlocked: 'Nutsɔtsɔ vɛ faa dɔ ɖe nudɔdɔ sia dzi.',
      freeDeliveryRemainingPrefix: 'Tsɔ',
      freeDeliveryRemainingSuffix: 'kpee ne nàkpɔ nutsɔtsɔ vɛ faa.',
      subtotal: 'Nuwo katã ƒe home',
      promoDiscount: 'Promo ɖeɖe',
      receptionFee: 'Nutsɔtsɔ vɛ ƒe home',
      totalToPay: 'Ga katã si nàxe',
      paymentNote: 'Ga xexe tẽe ne wotsɔe vɛ alo Flooz/Mixx na asitsala la',
      sending: 'Ele dɔdɔm...',
      orderOnWhatsApp: 'Dɔ nu le WhatsApp dzi',
      validating: 'Ele ɖoɖom...',
      validateOnMinistore: 'Ðo kpe edzi le MINISTORE',
      errorFullName: 'Taflatse ŋlɔ wò ŋkɔ blibo.',
      errorPhone: 'Togo kaƒomɔ mesɔ o. Xexlẽme 8 (ex: 90 12 34 56 alo 70 12 34 56).',
      errorNeighborhood: 'Taflatse ŋlɔ wò nutome le Togo.',
      errorAddress: 'Taflatse ŋlɔ wò teƒe alo aƒeme nyuie.',
      errorGeneric: 'Vodada aɖe dzɔ le dɔa ɖoɖo me.'
    },
    wishlist: {
      dialogAria: 'Nye nu lɔlɔ̃tɔwo',
      titlePrefix: 'Nye lɔlɔ̃tɔwo',
      subtitle: 'Kpɔ nu siwo nèdzra ɖo ɖe mɔ̃ sia dzi',
      closeAria: 'Tu nye lɔlɔ̃tɔwo',
      emptyTitle: 'Nu lɔlɔ̃tɔ aɖeke meli fifia o',
      emptyDesc: 'Zi dzi dzesi la dzi le nu aɖe ŋu ne nàdzrae ɖo ɖe afii.',
      exploreStores: 'Kpɔ asitsaƒewo',
      defaultStoreName: 'MINISTORE Asitsaƒe',
      viewInAccount: 'Kpɔe le Nye akɔnt me'
    },
    tracking: {
      title: 'Nudɔdɔ ƒe Nɔnɔme Kpɔkpɔ',
      subtitleBefore: 'Ŋlɔ dzesi si nèxɔ to SMS alo WhatsApp dzi (ex: ',
      subtitleAfter: ') ne nàkpɔ ale si wò nu la le yiyim le Togo.',
      searchPlaceholder: 'Ex: MN-7842',
      emptyPromptTitle: 'Kpɔ wò nu la le ɣeyiɣi ŋutɔŋutɔ me',
      emptyPromptDesc: 'Ŋlɔ nudɔdɔ dzesi si wonà wò (ex: MN-7842) le etame ne nàkpɔ eƒe yiyi.',
      notFoundPrefix: 'Womekpɔ nudɔdɔ aɖeke na',
      notFoundDesc: 'Gbugbɔ kpɔ dzesi la ɖa alo yɔ asitsala la le WhatsApp dzi.',
      placedOn: 'Wodɔe le',
      contactSeller: 'Yɔ asitsala la',
      orderCancelledTitle: 'Wodzudzɔ nudɔdɔ la',
      orderRejectedTitle: 'Wogbe nudɔdɔ la',
      failedDefaultDesc: 'Asitsala alo asisi dzudzɔ nudɔdɔ sia. Nu la gbugbɔ yi eƒe teƒe.',
      progressLabel: 'Nudɔdɔ la ƒe yiyi',
      steps: [
        { status: 'pending', label: 'Le lalam', desc: 'Asitsala xɔe' },
        { status: 'confirmed', label: 'Woɖo kpe edzi', desc: 'Wodzra nu la ɖo na wò' },
        { status: 'preparing', label: 'Wole edzram ɖo', desc: 'Wole nuwo blam' },
        { status: 'ready', label: 'Esɔ gbɔ', desc: 'Esɔ na ɖoɖo alo xɔxɔ' },
        { status: 'delivered', label: 'Woɖoe ɖa / Woxɔe', desc: 'Wotsɔe na dzidzedzetɔe' }
      ],
      orderedItems: 'Nu siwo nèdɔ',
      qtyPrefix: 'Agbɔsɔsɔ:',
      totalToPay: 'Ga katã si nàxe',
      recipientAndMode: 'Nyatakaka & Xɔxɔ',
      recipientLabel: 'Xɔla:',
      modeLabel: 'Mɔnu:',
      homeDelivery: 'Nutsɔtsɔ yi aƒeme/dɔwɔƒe',
      storePickup: 'Xɔe le asitsaƒe',
      noteLabel: 'Nya:',
      totalAmountLabel: 'Ga katã:',
      privacyNotice:
        'Le dedienɔnɔ ta, womefiaa wò ŋutɔ wò nyatakakawo le afii ne mèli wò akɔnt me o. Ge eme ne nàkpɔ nyatakaka blibowo.',
      reviewTitlePrefix: 'Wò susu le nudɔdɔ sia ŋu le',
      reviewSubtitle: 'Wotsɔ wò nu vɛ! De wò susu dzodzome ne wòakpe ɖe nuƒlela bubuwo ŋu le Togo.',
      reviewAlreadySubmitted: 'Akpe kakaka! Wò susu dzodzome dze le asitsaƒe la dzi xoxo.',
      reviewAuthRequiredTitle: 'Ge eme hafi nàde wò susu dzodzome',
      reviewAuthRequiredDesc: 'Akɔnt si wodɔ nu la kplii ɖeɖeko te ŋu dea susu zi ɖeka.',
      reviewLoginBtn: 'Ge eme kple nye akɔnt',
      ratingLabel: 'Ɣletivi neni:',
      commentLabel: 'Wò nyawo:',
      commentPlaceholder: 'Nuwo ƒe nyonyo, nutsɔtsɔ vɛ ƒe kabakaba, asitsala ƒe xɔxɔ...',
      publishing: 'Ele dedem...',
      publishReview: 'De nye susu dzodzome',
      reviewSaveError: 'Womate ŋu adzra wò susu ɖo fifia o.'
    },
    account: {
      syncPendingTitle: 'Akɔnt ƒe dzadzraɖo le lalam',
      syncPendingDefault: 'Wò session le dɔ wɔm gake womekpɔ wò Firestore profile haɖe o.',
      retrySync: 'Gbugbɔ dze agbagba',
      guestTitle: 'Nye MINISTORE Togo Akɔnt',
      guestDesc:
        'Ge eme ne nàdzra wò nutsɔtsɔ vɛ nyatakakawo ɖo, akpɔ wò nudɔdɔwo le Togo alo ayi wò asitsaƒe.',
      loginBtn: 'Ge eme',
      registerBuyerBtn: 'Wɔ nuƒlela akɔnt',
      guestTrackingTitle: 'Kpɔ nudɔdɔ ƒe nɔnɔme eme gege manɔmee',
      guestTrackingPlaceholder: 'Nudɔdɔ dzesi (ex: MN-7842)',
      trackBtn: 'Kpɔe',
      favoritesSubtitle: 'Nu siwo nèdzra ɖo be nàkpɔ wo bɔbɔe',
      favoritesEmptyTitle: 'Nu lɔlɔ̃tɔ aɖeke meli o',
      favoritesEmptyDesc: 'Zi dzi dzesi la dzi le nu aɖe ŋu ne nàdzrae ɖo ɖe afii.',
      roleAdmin: 'Admin Gã',
      roleMerchant: 'Asitsala',
      roleCustomer: 'Nuƒlela',
      myInfoTitle: 'Nye nyatakakawo',
      myInfoDesc: 'Wokpea ɖe ŋuwò bɔbɔe ne èle nu dɔm le MINISTORE Togo.',
      fullNameLabel: 'Ŋkɔ blibo *',
      phoneLabel: 'Togo kaƒomɔ (WhatsApp / Yɔyɔ)',
      emailLabel: 'E-mail adrɛs',
      profileSaved: 'Wodzra nyatakakawo ɖo.',
      profileUpdatedToast: '✓ Wodzra wò profile ɖo dzidzedzetɔe!',
      saveProfileBtn: 'Dzra nye profile ɖo',
      errorFullName: 'Taflatse ŋlɔ wò ŋkɔ blibo.',
      errorPhone: 'Togo kaƒomɔ mesɔ o (xexlẽme 8, ex: +228 90 12 34 56).',
      errorUpdate: 'Womate ŋu atrɔ wò profile o.',
      lookupTitle: 'Di nudɔdɔ dzesi',
      myOrdersTitle: 'Nye nudɔdɔwo',
      myOrdersDesc: 'Nudɔdɔ siwo ku ɖe wò akɔnt ŋu',
      noOrdersTitle: 'Nudɔdɔ aɖeke meli le akɔnt sia dzi o',
      noOrdersDesc: 'Kpɔ Togo asitsaƒewo ne nàdɔ wò nu gbãtɔ alo kpɔ SMS dzesi aɖe le etame.',
      discoverStoresBtn: 'Kpɔ asitsaƒewo',
      trackShortBtn: 'Kpɔe'
    },
    auth: {
      modalLoginTitle: 'Ge ɖe MINISTORE Togo',
      modalRegisterTitle: 'Ge ɖe MINISTORE Togo me',
      modalForgotTitle: 'Nyaɣaɣla xɔxɔ',
      modalLoginSub: 'Yi wò asitsaƒewo, agbɔsɔsɔ kple nudɔdɔwo me',
      modalRegisterSub: 'Ʋu wò asitsaƒe faa gaxɔxɔ manɔmee',
      viewLoginTitle: 'Ge ɖe wò teƒe',
      viewRegisterTitle: 'Wɔ wò MINISTORE akɔnt',
      viewForgotTitle: 'Èŋlɔ nyaɣaɣla bea?',
      viewLoginSub: 'Dzra wò asitsaƒewo, nuwo kple nudɔdɔwo ɖo le Togo',
      viewRegisterSub: 'Dze egɔme faa kaba',
      viewForgotSub: 'Xɔ link dzodzome to e-mail dzi ne nàtrɔ wò nyaɣaɣla',
      tabLogin: 'Ge eme',
      tabRegister: 'Wɔ akɔnt',
      tabRegisterShort: 'Ŋlɔ ŋkɔ',
      roleLabel: 'Akɔnt ƒomevi',
      rolePrompt: 'Wòe nye:',
      merchantRole: 'Asitsala',
      merchantSub: 'Dzra nu le Togo',
      customerRole: 'Nuƒlela',
      customerSub: 'Dɔ nu',
      continueGoogle: 'Yi edzi kple Google',
      connecting: 'Ele gegeem...',
      continueFacebook: 'Yi edzi kple Facebook',
      socialHint: 'Gege eme kaba kple dedienɔnɔ. Wò asitsaƒewo kple nudɔdɔwo le dedie.',
      orByEmail: 'alo to e-mail dzi',
      nameLabel: 'Ŋkɔ alo Asitsaƒe ŋkɔ',
      emailLabel: 'E-mail adrɛs',
      passwordLabel: 'Nyaɣaɣla (Password)',
      passwordPlaceholder: 'Dzesi 6 loo wu',
      forgotPassword: 'Èŋlɔ nyaɣaɣla bea?',
      submitLogin: 'Yi nye teƒe',
      submitRegister: 'Wɔ nye akɔnt',
      sendResetLink: 'Ðo trɔtrɔ link la ɖa',
      backToLogin: '← Trɔ yi gege eme',
      resetIntro: 'Ŋlɔ wò MINISTORE Togo e-mail adrɛs. Àxɔ link dzodzome na nyaɣaɣla trɔtrɔ.',
      resetSuccessTitle: 'Woɖo e-mail la dzidzedzetɔe!',
      resetSuccessPrefix: 'Kpɔ wò e-mail (kple spam)',
      resetSuccessSuffix: 'eye nàkplɔ link la ɖo.',
      securityFooter: 'Kadodo dzodzome · Wò nyatakakawo le dedie le Togo',
      errEmailInvalid: 'Taflatse ŋlɔ e-mail adrɛs nyuie.',
      errPasswordShort: 'Nyaɣaɣla la nanye dzesi 6 loo wu.'
    },
    footer: {
      tagline: 'Togo asitsatsa le ka dzi, bɔbɔe kple kaba',
      description:
        'Asitsaƒe geɖe ƒe dɔwɔƒe si wowɔ na Lomé, Kara, Sokodé, Kpalimé kple Togo katã asitsalawo. Wɔ wò nuxlẽgbalẽ, dzra agbɔsɔsɔ ɖo eye nàxɔ nudɔdɔwo le WhatsApp alo ka dzi.',
      momoHeading: 'Flooz & Mixx Fexexe',
      navHeading: 'Mɔfialawo',
      guaranteesHeading: 'MINISTORE Ŋugbedodowo',
      guarantees: [
        '0% gaxɔxɔ le wò dzadzrawo dzi',
        'Asisiwo xea ga tẽe na asitsala',
        'Agbɔsɔsɔ dzra ɖo zi si woɖo kpe edzi',
        'Web (PWA) & Android dɔwɔnu'
      ],
      copyrightSuffix: 'MINISTORE Togo. Ga: Franc CFA (XOF).',
      trackOrder: 'Kpɔ nudɔdɔ ƒe nɔnɔme',
      privacyPolicy: 'Ŋutinya ƒe ɣaɣla ŋu sewo',
      dataDeletion: 'Nyatakakawo ɖeɖe ɖa'
    },
    offline: {
      reconnected: 'Internet gbugbɔ va · Dɔa le yiyim nyuie.',
      offline:
        'Internet mele o · Asitsaƒe kple nudɔdɔ siwo nèkpɔ xoxo la gakpɔtɔ le mɔ̃a me.',
      unstable:
        'Internet meli ke o · Míele nudɔdɔ siwo le mɔ̃a me la fiam.',
      cachedOrdersLabel: 'le mɔ̃a me',
      lastSyncPrefix: 'Dɔa wɔ:',
      retryBtn: 'Gbugbɔe',
      checkingBtn: 'Ele kpɔm…'
    },
    orderAlert: {
      testTitle: 'Nudɔdɔ dzesi dodokpɔ',
      newOrderTitle: 'Nudɔdɔ yeye',
      closeAria: 'Tu nudɔdɔ dzesi la',
      later: 'Emegbe',
      viewOrder: 'Kpɔ nudɔdɔ la'
    },
    pwa: {
      installing: 'Ele ɖoɖom...',
      installApp: 'Ðo dɔ sia ɖe mɔ̃ dzi',
      installFull: 'Ðo MINISTORE Togo ɖe mɔ̃ dzi',
      installShort: 'Ðoe dzi',
      installTitle: 'Ðo MINISTORE Togo ɖe wò kaƒomɔ alo kɔmpiuta dzi',
      iosTitle: 'Ðo MINISTORE Togo ɖe mɔ̃ dzi',
      iosSubtitle: 'Kpɔe kaba tso wò xɔgɔme',
      understood: 'Mese egɔme'
    },
    qr: {
      subtitle: 'QR Code dzodzome na asitsaƒe, agbalẽviwo kple nuwo ŋu',
      errorText: 'Womate ŋu awɔ QR Code o. Zã Kɔpi link ƒe dzesi le ete.',
      downloadPng: 'Xɔ QR Code (PNG)',
      linkCopied: 'Wokɔpi link la!',
      copyPublicLink: 'Kɔpi link la',
      shareWhatsApp: 'Ma le WhatsApp dzi'
    }
  }
};

export function loadInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'fr';
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'fr' || saved === 'ee') return saved;
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
  return 'fr';
}

export function persistLanguage(lang: Language): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota/access errors
  }
}
