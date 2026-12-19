export type TutorialCategory = 'all' | 'paiements' | 'stock' | 'whatsapp' | 'boutique';

export type TutorialId =
  | 'flooz-payments'
  | 'stock-management'
  | 'whatsapp-delivery'
  | 'storefront-share';

export type TutorialActionId =
  | 'open_settings_contacts'
  | 'open_settings_delivery'
  | 'open_settings_visuals'
  | 'open_products'
  | 'add_product'
  | 'open_orders'
  | 'copy_store_link'
  | 'open_qr_modal'
  | 'open_storefront';

export interface TutorialScene {
  id: string;
  title: string;
  caption: string;
  durationSec: number;
  uiPath: string;
  highlightLabel: string;
  highlightValue: string;
  keyPoints: string[];
}

export interface MerchantTutorial {
  id: TutorialId;
  category: Exclude<TutorialCategory, 'all'>;
  categoryLabel: string;
  title: string;
  summary: string;
  durationLabel: string;
  scenes: TutorialScene[];
  primaryAction: { id: TutorialActionId; label: string };
  secondaryAction?: { id: TutorialActionId; label: string };
}

export interface MerchantTutorialContext {
  storeName: string;
  storeSlug: string;
  whatsappNumber?: string;
  floozNumber?: string;
  mixxNumber?: string;
  maxProducts: number;
  maxImagesPerProduct: number;
  planLabel: string;
  isPilotPaymentsDisabled: boolean;
}

export interface ParsedTutorialVideo {
  kind: 'iframe' | 'video';
  src: string;
  providerLabel: string;
}

export const TUTORIAL_CATEGORIES: Array<{ id: TutorialCategory; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'paiements', label: 'Paiements Flooz' },
  { id: 'stock', label: 'Stocks' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'boutique', label: 'Vitrine' }
];

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const VIMEO_ID_REGEX = /^\d{6,12}$/;
const CLOUDINARY_VIDEO_PATH_REGEX = /^\/[a-zA-Z0-9_-]+\/video\/upload\/.+\.(mp4|webm)$/i;

/**
 * Valide et convertit une URL vidéo externe selon une liste blanche stricte (HTTPS uniquement).
 * Accepte YouTube, Vimeo et les vidéos directes Cloudinary (.mp4 / .webm).
 * Rejette tout autre domaine, protocole non sécurisé ou URL malformée.
 */
export function parseSafeTutorialVideoUrl(rawUrl: string): ParsedTutorialVideo | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();

  // YouTube (watch, shorts, embed, youtu.be)
  if (
    host === 'www.youtube.com' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'www.youtube-nocookie.com'
  ) {
    let videoId = '';
    if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v') || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.slice('/embed/'.length).split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.slice('/shorts/'.length).split('/')[0] || '';
    }
    if (YOUTUBE_ID_REGEX.test(videoId)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
        providerLabel: 'YouTube'
      };
    }
    return null;
  }

  if (host === 'youtu.be') {
    const videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
    if (YOUTUBE_ID_REGEX.test(videoId)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
        providerLabel: 'YouTube'
      };
    }
    return null;
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const segments = parsed.pathname.split('/').filter(Boolean);
    const candidate =
      host === 'player.vimeo.com' && segments[0] === 'video' ? segments[1] || '' : segments[0] || '';
    if (VIMEO_ID_REGEX.test(candidate)) {
      return {
        kind: 'iframe',
        src: `https://player.vimeo.com/video/${candidate}?dnt=1`,
        providerLabel: 'Vimeo'
      };
    }
    return null;
  }

  // Direct Cloudinary MP4 / WebM
  if (host === 'res.cloudinary.com' && CLOUDINARY_VIDEO_PATH_REGEX.test(parsed.pathname)) {
    return {
      kind: 'video',
      src: parsed.toString(),
      providerLabel: 'Cloudinary MP4'
    };
  }

  return null;
}

export function buildMerchantTutorials(ctx: MerchantTutorialContext): MerchantTutorial[] {
  const floozDisplay = ctx.floozNumber?.trim() || '+228 97 XX XX XX';
  const mixxDisplay = ctx.mixxNumber?.trim() || '+228 90 XX XX XX';
  const waDisplay = ctx.whatsappNumber?.trim() || '+228 90 12 34 56';

  return [
    {
      id: 'flooz-payments',
      category: 'paiements',
      categoryLabel: 'Paiements Flooz',
      title: 'Configurer les paiements Flooz & Mixx',
      summary:
        'Encaissez vos ventes directement sur vos numéros Moov Flooz et Yas Mixx au Togo avec 0% de commission.',
      durationLabel: '1 min 30',
      scenes: [
        {
          id: 'flooz-1',
          title: 'Ouvrir vos paramètres d’encaissement',
          caption:
            'Dans votre tableau de bord, cliquez sur Paramètres puis descendez jusqu’à la section Contacts & Encaissements clients.',
          durationSec: 6,
          uiPath: 'Espace Vendeur → Paramètres → Contacts',
          highlightLabel: 'Commission sur vos ventes',
          highlightValue: '0% (encaissement direct)',
          keyPoints: [
            'MINISTORE Togo ne bloque ni n’intermédie l’argent de vos clients.',
            'Vos acheteurs paient à la livraison ou sur votre propre compte Mobile Money.'
          ]
        },
        {
          id: 'flooz-2',
          title: 'Renseigner votre numéro Moov Flooz',
          caption:
            'Saisissez votre numéro Moov Money (Flooz) à 8 chiffres togolais. L’indicatif +228 est vérifié automatiquement.',
          durationSec: 6,
          uiPath: 'Votre numéro Flooz (ventes clients)',
          highlightLabel: 'Numéro Flooz actuel',
          highlightValue: floozDisplay,
          keyPoints: [
            'Format accepté : 8 chiffres (ex. 97 12 34 56 ou +22897123456).',
            'Menu USSD Moov Africa Togo : *155#.'
          ]
        },
        {
          id: 'flooz-3',
          title: 'Ajouter Yas Mixx en complément',
          caption:
            'Complétez aussi votre numéro Yas (Mixx by Togocom) pour offrir plus de choix à vos clients et enregistrer les modifications.',
          durationSec: 6,
          uiPath: 'Votre numéro Mixx → Enregistrer',
          highlightLabel: 'Numéro Yas Mixx actuel',
          highlightValue: mixxDisplay,
          keyPoints: [
            'Menu USSD Yas / Togocom : *145#.',
            'Cliquez sur Enregistrer les modifications en bas du formulaire.'
          ]
        },
        {
          id: 'flooz-4',
          title: 'Vérifier le SMS avant de livrer',
          caption: ctx.isPilotPaymentsDisabled
            ? 'Contrôlez toujours le SMS officiel Flooz ou Mixx reçu avant l’expédition. Côté plateforme, les abonnements payants sont désactivés pendant le pilote gratuit.'
            : 'Contrôlez toujours le SMS officiel Flooz ou Mixx avant de livrer la commande, puis confirmez-la dans votre onglet Commandes.',
          durationSec: 7,
          uiPath: 'Commandes → Confirmer la réception',
          highlightLabel: ctx.isPilotPaymentsDisabled ? 'Abonnement plateforme' : 'Bon réflexe sécurité',
          highlightValue: ctx.isPilotPaymentsDisabled ? 'Gratuit (Phase pilote)' : 'Vérifier SMS opérateur',
          keyPoints: [
            'Demandez au client la référence de transfert dans la discussion WhatsApp.',
            ctx.isPilotPaymentsDisabled
              ? 'Aucun transfert d’abonnement n’est requis durant la phase pilote.'
              : 'Pour votre forfait Starter/Business, passez par l’onglet Abonnement.'
          ]
        }
      ],
      primaryAction: { id: 'open_settings_contacts', label: 'Configurer Flooz & Mixx' },
      secondaryAction: { id: 'open_orders', label: 'Voir mes commandes' }
    },
    {
      id: 'stock-management',
      category: 'stock',
      categoryLabel: 'Stocks',
      title: 'Gérer vos stocks et variantes automatiquement',
      summary:
        'Créez vos produits, suivez vos tailles et couleurs, et profitez de la déduction automatique à chaque commande confirmée.',
      durationLabel: '1 min 45',
      scenes: [
        {
          id: 'stock-1',
          title: 'Créer une fiche produit complète',
          caption: `Ouvrez l’onglet Produits et ajoutez un article avec son prix en FCFA, son stock initial et jusqu’à ${ctx.maxImagesPerProduct} photo(s).`,
          durationSec: 6,
          uiPath: 'Espace Vendeur → Produits → Ajouter',
          highlightLabel: `Quota actuel (${ctx.planLabel})`,
          highlightValue: `${ctx.maxProducts} produits · ${ctx.maxImagesPerProduct} photos/art.`,
          keyPoints: [
            'Formats d’images acceptés : JPG, PNG, WEBP ou GIF (5 Mo max).',
            'La première photo sert de miniature sur la vitrine et sur WhatsApp.'
          ]
        },
        {
          id: 'stock-2',
          title: 'Activer les variantes (tailles, couleurs)',
          caption:
            'Activez les variantes si un article existe en plusieurs tailles ou coloris afin de définir un stock précis pour chaque modèle.',
          durationSec: 6,
          uiPath: 'Fiche produit → Options & Variantes',
          highlightLabel: 'Exemple de suivi',
          highlightValue: 'Taille M : 4 · Taille L : 2 · XL : 0',
          keyPoints: [
            'Une variante à 0 devient indisponible sans bloquer les autres modèles.',
            'Vous pouvez ajuster un prix spécifique sur une variante donnée.'
          ]
        },
        {
          id: 'stock-3',
          title: 'Déduction et restauration automatiques',
          caption:
            'Une commande En attente ne touche pas au stock. Dès que vous la confirmez, le stock est déduit côté serveur — et restitué en cas d’annulation.',
          durationSec: 7,
          uiPath: 'Commandes → Confirmer / Annuler',
          highlightLabel: 'Protection anti-survente',
          highlightValue: 'Attente (0) → Confirmée (-Q) → Annulée (+Q)',
          keyPoints: [
            'Empêche les fausses réservations de bloquer votre inventaire.',
            'Calcul sécurisé côté serveur pour éviter les doubles déductions.'
          ]
        },
        {
          id: 'stock-4',
          title: 'Utiliser les brouillons pour vos ruptures',
          caption:
            'Passez un article en Brouillon lors d’une rupture saisonnière : il reste sauvegardé mais ne consomme pas votre limite de produits publiés.',
          durationSec: 6,
          uiPath: 'Produits → Modifier → Publié / Brouillon',
          highlightLabel: 'Rotation du catalogue',
          highlightValue: 'Brouillon = 0 quota consommé',
          keyPoints: [
            'Réactivez un brouillon en un clic dès le retour en stock.',
            'Pensez à déduire vos ventes effectuées en boutique physique.'
          ]
        }
      ],
      primaryAction: { id: 'add_product', label: 'Ajouter un produit' },
      secondaryAction: { id: 'open_products', label: 'Ouvrir le catalogue' }
    },
    {
      id: 'whatsapp-delivery',
      category: 'whatsapp',
      categoryLabel: 'WhatsApp',
      title: 'Connecter WhatsApp et livrer au Togo',
      summary:
        'Configurez votre numéro WhatsApp +228 et vos tarifs de livraison par quartier pour convertir rapidement sur mobile.',
      durationLabel: '1 min 15',
      scenes: [
        {
          id: 'wa-1',
          title: 'Vérifier le format WhatsApp Togo',
          caption:
            'Saisissez un numéro togolais à 8 chiffres dans Paramètres > Contacts. L’application génère automatiquement vos liens wa.me/228.',
          durationSec: 6,
          uiPath: 'Paramètres → Numéro WhatsApp *',
          highlightLabel: 'WhatsApp configuré',
          highlightValue: waDisplay,
          keyPoints: [
            'Utilisez WhatsApp Business pour un message d’accueil et vos horaires.',
            'Vous pouvez définir un numéro d’appel direct différent si souhaité.'
          ]
        },
        {
          id: 'wa-2',
          title: 'Ajouter vos zones de livraison en FCFA',
          caption:
            'Créez vos zones (ex. Lomé Centre, Agoè, Baguida) avec le prix exact en FCFA et le délai estimé, ou activez le retrait gratuit en boutique.',
          durationSec: 6,
          uiPath: 'Paramètres → Livraison Togo & Retrait',
          highlightLabel: 'Tarif par défaut sans zone',
          highlightValue: '1 000 FCFA (modifiable)',
          keyPoints: [
            'Ajoutez un délai réaliste (ex. 2h à 4h à Lomé, 24h intérieur).',
            'Indiquez un repère clair si le retrait en boutique est activé.'
          ]
        },
        {
          id: 'wa-3',
          title: 'Recevoir des messages pré-remplis',
          caption:
            'Chaque fiche produit et la page de suivi /suivi/code affichent un bouton WhatsApp prêt à l’emploi contenant les informations de l’acheteur.',
          durationSec: 6,
          uiPath: `/boutique/${ctx.storeSlug} → Bouton WhatsApp`,
          highlightLabel: 'Gain de temps',
          highlightValue: 'Produit + code de suivi inclus',
          keyPoints: [
            'Confirmez toujours la commande dans l’onglet Commandes en parallèle.',
            'Partagez le lien /suivi/code pour rassurer le client jusqu’à la livraison.'
          ]
        }
      ],
      primaryAction: { id: 'open_settings_delivery', label: 'Zones de livraison' },
      secondaryAction: { id: 'open_settings_contacts', label: 'Modifier WhatsApp' }
    },
    {
      id: 'storefront-share',
      category: 'boutique',
      categoryLabel: 'Vitrine',
      title: 'Habiller et partager votre vitrine',
      summary:
        'Importez votre logo, diffusez votre lien en Statut WhatsApp et imprimez votre QR Code PNG pour vos clients physiques.',
      durationLabel: '1 min 05',
      scenes: [
        {
          id: 'share-1',
          title: 'Ajouter logo et bannière sécurisés',
          caption:
            'Dans Paramètres > Visuels, importez un logo carré lisible et une bannière lumineuse pour donner une image professionnelle à votre vitrine.',
          durationSec: 6,
          uiPath: 'Paramètres → Visuels (Logo & Bannière)',
          highlightLabel: 'Boutique active',
          highlightValue: ctx.storeName,
          keyPoints: [
            'Privilégiez des photos claires prises à la lumière du jour.',
            'Images optimisées automatiquement pour le chargement 3G/4G.'
          ]
        },
        {
          id: 'share-2',
          title: 'Partager en Statut WhatsApp & Facebook',
          caption: `Copiez votre lien court /boutique/${ctx.storeSlug} et placez-le dans votre bio WhatsApp Business, vos statuts quotidiens et vos groupes.`,
          durationSec: 6,
          uiPath: 'En-tête vendeur → Copier lien',
          highlightLabel: 'Votre lien public',
          highlightValue: `/boutique/${ctx.storeSlug}`,
          keyPoints: [
            'Publiez 2 à 3 nouveautés en Statut avec le lien juste dessous.',
            'Les clients consultent vos prix et stocks sans vous redemander.'
          ]
        },
        {
          id: 'share-3',
          title: 'Télécharger le QR Code PNG',
          caption:
            'Générez instantanément votre QR Code hors-ligne en PNG pour l’imprimer sur votre comptoir, vos sacs ou vos cartes de visite.',
          durationSec: 6,
          uiPath: 'En-tête vendeur → QR Code → Télécharger',
          highlightLabel: 'Format prêt à imprimer',
          highlightValue: 'Image PNG locale haute netteté',
          keyPoints: [
            'Généré directement dans votre navigateur, sans service externe.',
            'Un simple scan ouvre votre catalogue complet sur téléphone.'
          ]
        }
      ],
      primaryAction: { id: 'copy_store_link', label: 'Copier mon lien' },
      secondaryAction: { id: 'open_qr_modal', label: 'Ouvrir le QR Code' }
    }
  ];
}

export function filterMerchantTutorials(
  tutorials: MerchantTutorial[],
  category: TutorialCategory
): MerchantTutorial[] {
  if (category === 'all') return tutorials;
  return tutorials.filter((t) => t.category === category);
}
