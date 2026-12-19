import { validateTogolesePhone } from '../lib/togoData';
import type { Product, Store } from '../types';

export type MerchantFaqCategory = 'all' | 'boutique' | 'stock' | 'whatsapp';

export type MerchantFaqActionId =
  | 'open_settings_identity'
  | 'open_settings_visuals'
  | 'open_settings_delivery'
  | 'open_settings_contacts'
  | 'open_products'
  | 'open_orders'
  | 'open_storefront'
  | 'copy_store_link'
  | 'open_qr_modal';

export interface MerchantFaqAction {
  id: MerchantFaqActionId;
  label: string;
}

export interface MerchantFaqItem {
  id: string;
  category: Exclude<MerchantFaqCategory, 'all'>;
  categoryLabel: string;
  question: string;
  summary: string;
  steps: string[];
  tip?: string;
  keywords: string[];
  featured?: boolean;
  primaryAction: MerchantFaqAction;
  secondaryAction?: MerchantFaqAction;
}

export interface MerchantFaqContext {
  storeSlug: string;
  whatsappNumber?: string;
  publishedProductsCount: number;
  maxProducts: number;
  maxImagesPerProduct: number;
  planLabel: string;
  isPilotPaymentsDisabled: boolean;
}

export interface MerchantReadinessStep {
  id: 'store_profile' | 'first_product' | 'whatsapp_setup';
  title: string;
  detail: string;
  completed: boolean;
  actionId: MerchantFaqActionId;
  actionLabel: string;
}

export const MERCHANT_FAQ_CATEGORIES: Array<{
  id: MerchantFaqCategory;
  label: string;
}> = [
  { id: 'all', label: 'Toutes' },
  { id: 'boutique', label: 'Boutique' },
  { id: 'stock', label: 'Stock' },
  { id: 'whatsapp', label: 'WhatsApp' }
];

export function normalizeFaqSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeMerchantReadiness(
  store: Pick<Store, 'description' | 'logoUrl' | 'bannerUrl' | 'neighborhood' | 'whatsappNumber'>,
  storeProducts: Array<Pick<Product, 'isPublished' | 'stockQuantity' | 'hasVariants' | 'variants'>>
): MerchantReadinessStep[] {
  const hasVisualOrDesc = Boolean(
    (store.description && store.description.trim().length >= 10) ||
      (store.logoUrl && store.logoUrl.trim().length > 0) ||
      (store.bannerUrl && store.bannerUrl.trim().length > 0)
  );
  const hasNeighborhood = Boolean(store.neighborhood && store.neighborhood.trim().length >= 2);
  const profileComplete = hasVisualOrDesc && hasNeighborhood;

  const publishedProducts = storeProducts.filter((p) => p.isPublished);
  const publishedCount = publishedProducts.length;
  const inStockCount = publishedProducts.filter((p) => {
    if (p.hasVariants && Array.isArray(p.variants) && p.variants.length > 0) {
      return p.variants.some((v) => (Number(v.stockQuantity) || 0) > 0);
    }
    return (Number(p.stockQuantity) || 0) > 0;
  }).length;
  const catalogComplete = publishedCount > 0;

  const waValid = Boolean(store.whatsappNumber && validateTogolesePhone(store.whatsappNumber).isValid);

  return [
    {
      id: 'store_profile',
      title: 'Paramétrer la boutique',
      detail: profileComplete
        ? `Quartier renseigné (${store.neighborhood}) et vitrine présentée.`
        : 'Ajoutez une description, un logo ou une bannière et vérifiez votre quartier.',
      completed: profileComplete,
      actionId: 'open_settings_identity',
      actionLabel: profileComplete ? 'Modifier' : 'Compléter'
    },
    {
      id: 'first_product',
      title: 'Publier un produit en stock',
      detail: catalogComplete
        ? `${publishedCount} article${publishedCount > 1 ? 's' : ''} publié${publishedCount > 1 ? 's' : ''} (${inStockCount} en stock).`
        : 'Ajoutez votre premier article avec photo, prix en FCFA et quantité disponible.',
      completed: catalogComplete,
      actionId: 'open_products',
      actionLabel: catalogComplete ? 'Gérer le stock' : 'Ajouter un produit'
    },
    {
      id: 'whatsapp_setup',
      title: 'Configurer WhatsApp Togo',
      detail: waValid
        ? `Numéro actif : ${store.whatsappNumber}`
        : 'Renseignez un numéro WhatsApp togolais à 8 chiffres (+228).',
      completed: waValid,
      actionId: 'open_settings_contacts',
      actionLabel: waValid ? 'Vérifier' : 'Configurer'
    }
  ];
}

export function buildMerchantFaqItems(ctx: MerchantFaqContext): MerchantFaqItem[] {
  const quotaNote = `${ctx.publishedProductsCount} / ${ctx.maxProducts} produits publiés (${ctx.planLabel})`;
  const waDisplay = ctx.whatsappNumber?.trim() ? ctx.whatsappNumber.trim() : '+228 90 XX XX XX';

  return [
    {
      id: 'store-identity',
      category: 'boutique',
      categoryLabel: 'Boutique',
      featured: true,
      question: 'Comment personnaliser le nom, la description et l’adresse de ma boutique ?',
      summary:
        'Toutes les informations affichées sur votre vitrine publique se modifient à tout moment depuis l’onglet Paramètres.',
      steps: [
        'Ouvrez l’onglet Paramètres puis la section Identité & Localisation.',
        'Renseignez le nom de votre boutique, votre secteur d’activité et une courte description claire de vos spécialités.',
        'Choisissez votre ville au Togo, indiquez votre quartier (ex. Tokoin Ramco, Agoè) et ajoutez un repère géographique précis.',
        'Cliquez sur Enregistrer en bas du formulaire pour synchroniser votre vitrine.'
      ],
      tip: 'Un repère simple (carrefour, pharmacie, station) rassure les acheteurs pour le retrait ou la livraison.',
      keywords: ['nom', 'description', 'adresse', 'ville', 'quartier', 'lome', 'secteur', 'vitrine', 'parametres'],
      primaryAction: { id: 'open_settings_identity', label: 'Ouvrir Identité & Localisation' }
    },
    {
      id: 'store-visuals',
      category: 'boutique',
      categoryLabel: 'Boutique',
      question: 'Comment ajouter un logo et une bannière sans erreur d’image ?',
      summary:
        'Utilisez le bouton Importer pour héberger automatiquement vos visuels sur notre stockage sécurisé, ou collez un lien HTTPS valide.',
      steps: [
        'Dans Paramètres, descendez jusqu’à Visuels (Logo & Bannière).',
        'Cliquez sur Importer pour choisir une photo JPG, PNG, WEBP ou GIF de 5 Mo maximum.',
        'Vérifiez l’aperçu affiché sous le champ puis enregistrez les paramètres de la boutique.'
      ],
      tip: 'Privilégiez un logo carré lisible sur téléphone et une bannière horizontale lumineuse. Les liens non sécurisés en http:// sont refusés.',
      keywords: ['logo', 'banniere', 'photo', 'image', 'cloudinary', 'https', 'importer', 'couverture', '5 mo'],
      primaryAction: { id: 'open_settings_visuals', label: 'Importer mes visuels' }
    },
    {
      id: 'store-delivery-zones',
      category: 'boutique',
      categoryLabel: 'Boutique',
      question: 'Comment définir mes zones de livraison au Togo et le retrait en boutique ?',
      summary:
        'Proposez la livraison par quartier avec vos propres tarifs en FCFA et/ou le retrait gratuit sur place (Click & Collect).',
      steps: [
        'Allez dans Paramètres > Livraison Togo & Retrait Boutique.',
        'Cochez la livraison à domicile / bureau et/ou le retrait gratuit en boutique.',
        'Ajoutez chaque zone (ex. Lomé Centre, Agoè, Baguida) avec son tarif en FCFA et son délai estimé (ex. 2h à 4h).',
        'Indiquez vos horaires et adresse exacte si le retrait boutique est activé, puis enregistrez.'
      ],
      tip: 'Si aucune zone n’est créée alors que la livraison est active, un tarif par défaut de 1 000 FCFA est appliqué.',
      keywords: ['livraison', 'zones', 'frais', 'tarif', 'fcfa', 'retrait', 'click and collect', 'delai', 'agoe'],
      primaryAction: { id: 'open_settings_delivery', label: 'Configurer la livraison' }
    },
    {
      id: 'store-pause-multi',
      category: 'boutique',
      categoryLabel: 'Boutique',
      question: 'Comment mettre ma boutique en pause ou gérer plusieurs boutiques ?',
      summary:
        'Vous pouvez masquer temporairement votre vitrine sans rien supprimer, ou créer d’autres boutiques isolées depuis le même compte.',
      steps: [
        'Pour fermer temporairement, ouvrez Paramètres et cliquez sur Mettre en pause (vous pourrez la réactiver en un clic).',
        'Pour lancer une seconde activité, cliquez sur Nouvelle boutique dans l’en-tête du tableau de bord.',
        'Changez de boutique active à tout moment avec le menu déroulant placé à côté du nom de votre boutique.'
      ],
      tip: 'Chaque boutique dispose de son propre lien /boutique/nom, de son catalogue, de ses commandes et de ses statistiques séparées.',
      keywords: ['pause', 'desactiver', 'reactiver', 'fermer', 'vacances', 'plusieurs', 'multi', 'nouvelle boutique'],
      primaryAction: { id: 'open_settings_identity', label: 'Gérer la visibilité' }
    },
    {
      id: 'stock-auto-sync',
      category: 'stock',
      categoryLabel: 'Stock',
      featured: true,
      question: 'Comment fonctionne la déduction et la restauration automatique du stock ?',
      summary:
        'Votre stock est protégé contre les fausses réservations : il n’est déduit qu’au moment où vous confirmez la commande.',
      steps: [
        'Lorsqu’un client passe commande, elle arrive en statut En attente et votre stock reste intact.',
        'Ouvrez l’onglet Commandes, vérifiez la disponibilité puis cliquez sur Confirmer : les quantités sont immédiatement déduites côté serveur.',
        'Si vous annulez ou refusez une commande confirmée, le stock correspondant est automatiquement restitué.'
      ],
      tip: 'Traitez rapidement les commandes en attente pour éviter que deux clients ne commandent la dernière pièce.',
      keywords: ['stock', 'automatique', 'deduction', 'restaurer', 'confirmer', 'annuler', 'commande', 'rupture'],
      primaryAction: { id: 'open_orders', label: 'Voir mes commandes' }
    },
    {
      id: 'stock-add-product',
      category: 'stock',
      categoryLabel: 'Stock',
      question: 'Comment ajouter un produit avec ses photos et son stock initial ?',
      summary: `Votre forfait actuel (${ctx.planLabel}) autorise jusqu’à ${ctx.maxImagesPerProduct} photo(s) par article et ${ctx.maxProducts} produits publiés.`,
      steps: [
        'Allez dans l’onglet Produits puis cliquez sur le bouton d’ajout de produit.',
        'Saisissez le titre, la catégorie, le prix exact en FCFA et la quantité disponible en stock.',
        `Importez jusqu’à ${ctx.maxImagesPerProduct} photo(s) nettes (JPG, PNG, WEBP ou GIF, 5 Mo max chacune).`,
        'Activez la publication immédiate ou enregistrez en brouillon pour le finaliser plus tard.'
      ],
      tip: 'La première image sert de miniature dans l’annuaire et lors du partage sur WhatsApp.',
      keywords: ['ajouter', 'produit', 'article', 'creer', 'catalogue', 'photo', 'prix', 'fcfa', 'quantite'],
      primaryAction: { id: 'open_products', label: 'Ouvrir mon catalogue' }
    },
    {
      id: 'stock-variants',
      category: 'stock',
      categoryLabel: 'Stock',
      question: 'Comment gérer les variantes (tailles, couleurs, formats) et éviter les ruptures ?',
      summary:
        'Déclarez des options et variantes sur une même fiche afin de suivre un stock et un prix propres à chaque modèle.',
      steps: [
        'Modifiez un article dans l’onglet Produits et ajoutez vos options (ex. Taille : M, L, XL ou Couleur : Bleu, Rouge).',
        'Ajustez la quantité disponible (et le prix si nécessaire) pour chaque variante générée.',
        'Mettez à jour les quantités après chaque vente en magasin physique pour garder un stock exact.'
      ],
      tip: 'Lorsqu’une variante tombe à 0, elle ne peut plus être commandée tandis que les autres variantes restent achetables.',
      keywords: ['variante', 'taille', 'couleur', 'option', 'modele', 'format', 'rupture', 'faible stock'],
      primaryAction: { id: 'open_products', label: 'Ajuster mon stock' }
    },
    {
      id: 'stock-draft-vs-published',
      category: 'stock',
      categoryLabel: 'Stock',
      question: 'Quelle est la différence entre un produit « Publié » et un « Brouillon » ?',
      summary: `Seuls les produits publiés sont visibles par vos clients et comptent dans votre quota actuel (${quotaNote}).`,
      steps: [
        'Passez un article en Brouillon s’il est en rupture saisonnière ou en cours de préparation photo.',
        'Gardez publiés uniquement vos articles réellement disponibles à la vente.',
        'Réactivez un brouillon en un clic dès réception de votre nouvel arrivage.'
      ],
      tip: ctx.isPilotPaymentsDisabled
        ? 'Pendant la phase pilote gratuite, les abonnements payants sont désactivés : utilisez les brouillons pour faire tourner votre catalogue sans dépasser votre limite.'
        : 'Si vous atteignez votre limite, archivez en brouillon vos anciens articles ou consultez l’onglet Abonnement.',
      keywords: ['brouillon', 'publie', 'quota', 'limite', 'masquer', 'forfait', 'pilote'],
      primaryAction: { id: 'open_products', label: 'Gérer mes publications' }
    },
    {
      id: 'whatsapp-format',
      category: 'whatsapp',
      categoryLabel: 'WhatsApp',
      featured: true,
      question: 'Quel format de numéro WhatsApp utiliser au Togo ?',
      summary: `Renseignez un numéro togolais à 8 chiffres (actuel : ${waDisplay}). L’indicatif +228 est reconnu et formaté automatiquement.`,
      steps: [
        'Ouvrez Paramètres > Contacts & Encaissements clients.',
        'Saisissez votre numéro WhatsApp togolais à 8 chiffres (ex. +228 90 12 34 56 ou 90123456).',
        'Ajoutez si besoin un Numéro d’appel direct différent pour les clients qui préfèrent téléphoner.',
        'Cliquez sur Enregistrer pour activer immédiatement les boutons WhatsApp de votre vitrine.'
      ],
      tip: 'Utilisez idéalement WhatsApp Business pour configurer un message d’accueil et vos horaires d’ouverture.',
      keywords: ['whatsapp', 'numero', 'format', '228', 'togo', 'telephone', 'business', 'wa.me', 'configurer'],
      primaryAction: { id: 'open_settings_contacts', label: 'Configurer mon WhatsApp' }
    },
    {
      id: 'whatsapp-customer-flow',
      category: 'whatsapp',
      categoryLabel: 'WhatsApp',
      question: 'Comment mes clients me contactent-ils et suivent-ils leurs commandes sur WhatsApp ?',
      summary:
        'Des boutons WhatsApp pré-remplis apparaissent automatiquement sur votre vitrine, vos fiches produits et la page de suivi de commande.',
      steps: [
        `Sur /boutique/${ctx.storeSlug}, un acheteur peut vous écrire directement depuis la page boutique ou depuis un article précis.`,
        'Lorsqu’il valide une commande, un code de suivi unique est généré et la commande apparaît dans votre onglet Commandes.',
        'Le message WhatsApp inclut automatiquement le détail pertinent pour gagner du temps lors de la confirmation.'
      ],
      tip: 'Pensez toujours à confirmer aussi la commande dans l’onglet Commandes afin de déduire le stock et mettre à jour le suivi client.',
      keywords: ['client', 'message', 'pre-rempli', 'contact', 'suivi', 'commande', 'bouton', 'chat'],
      primaryAction: { id: 'open_storefront', label: 'Voir ma vitrine' },
      secondaryAction: { id: 'open_orders', label: 'Ouvrir les commandes' }
    },
    {
      id: 'whatsapp-share-qr',
      category: 'whatsapp',
      categoryLabel: 'WhatsApp',
      question: 'Comment partager ma boutique en Statut WhatsApp et avec le QR Code ?',
      summary:
        'Diffusez le lien court de votre boutique dans vos statuts, groupes et profil WhatsApp Business, et imprimez votre QR Code.',
      steps: [
        'Cliquez sur Copier lien pour récupérer l’adresse exacte de votre vitrine.',
        'Collez ce lien en description de votre profil WhatsApp Business, en légende de vos Statuts ou en réponse rapide.',
        'Téléchargez votre QR Code PNG haute qualité pour l’afficher sur votre comptoir, vos cartes de visite ou vos emballages.'
      ],
      tip: 'Publiez 2 à 3 photos nettes en Statut WhatsApp accompagnées de votre lien direct pour convertir vos contacts en commandes.',
      keywords: ['partager', 'statut', 'lien', 'qr', 'code', 'imprimer', 'bio', 'reseaux', 'facebook'],
      primaryAction: { id: 'copy_store_link', label: 'Copier le lien boutique' },
      secondaryAction: { id: 'open_qr_modal', label: 'Ouvrir le QR Code' }
    },
    {
      id: 'whatsapp-mobile-money',
      category: 'whatsapp',
      categoryLabel: 'WhatsApp',
      question: 'Comment encaisser mes ventes par Moov Flooz ou Yas Mixx avec 0% de commission ?',
      summary:
        'MINISTORE Togo n’intermédie pas l’argent de vos ventes : vos clients vous règlent directement à la livraison ou sur vos numéros Mobile Money.',
      steps: [
        'Rendez-vous dans Paramètres > Contacts & Encaissements clients.',
        'Indiquez votre numéro personnel Moov Flooz et/ou Yas Mixx (8 chiffres togolais).',
        'Enregistrez : vous pouvez ensuite confirmer la réception des transferts avec vos clients sur WhatsApp avant livraison.'
      ],
      tip: ctx.isPilotPaymentsDisabled
        ? 'Bon à savoir : les paiements d’abonnements à la plateforme restent désactivés pendant la phase pilote gratuite.'
        : 'Vérifiez toujours le SMS officiel de votre opérateur avant d’expédier une commande payée par transfert.',
      keywords: ['flooz', 'mixx', 'moov', 'yas', 'tmoney', 'togocom', 'paiement', 'commission', 'encaisser', 'mobile money'],
      primaryAction: { id: 'open_settings_contacts', label: 'Ajouter Flooz / Mixx' }
    }
  ];
}

export function filterMerchantFaqItems(
  items: MerchantFaqItem[],
  category: MerchantFaqCategory,
  searchQuery: string
): MerchantFaqItem[] {
  const byCategory = category === 'all' ? items : items.filter((item) => item.category === category);
  const normalizedQuery = normalizeFaqSearchText(searchQuery);
  if (!normalizedQuery) return byCategory;

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  return byCategory.filter((item) => {
    const haystack = normalizeFaqSearchText(
      [
        item.categoryLabel,
        item.question,
        item.summary,
        ...item.steps,
        item.tip || '',
        ...item.keywords
      ].join(' ')
    );
    return tokens.every((token) => haystack.includes(token));
  });
}
