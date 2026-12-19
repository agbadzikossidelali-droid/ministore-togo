import { validateTogolesePhone } from '../lib/togoData';
import type { Product, Store } from '../types';
import type { TutorialId } from './merchantTutorials';

export type QuickStartStepId =
  | 'create_store'
  | 'brand_store'
  | 'configure_whatsapp'
  | 'add_product'
  | 'share_store';

export type QuickStartActionId =
  | 'focus_create_store'
  | 'open_settings_identity'
  | 'open_settings_contacts'
  | 'add_first_product'
  | 'open_products'
  | 'copy_store_link'
  | 'open_qr_modal'
  | 'open_faq';

export interface QuickStartStep {
  id: QuickStartStepId;
  order: number;
  title: string;
  description: string;
  statusDetail: string;
  estimatedMinutes: number;
  completed: boolean;
  locked: boolean;
  canToggleManually?: boolean;
  actionId: QuickStartActionId;
  actionLabel: string;
  secondaryActionId?: QuickStartActionId;
  secondaryActionLabel?: string;
  tutorialId: TutorialId;
  tutorialDuration: string;
}

export interface QuickStartSummary {
  steps: QuickStartStep[];
  completedCount: number;
  totalCount: number;
  percent: number;
  nextStepId: QuickStartStepId | null;
  recommendedTutorialId: TutorialId;
  allCompleted: boolean;
}

export interface QuickStartInput {
  store: Pick<
    Store,
    | 'name'
    | 'slug'
    | 'description'
    | 'logoUrl'
    | 'bannerUrl'
    | 'neighborhood'
    | 'whatsappNumber'
    | 'floozNumber'
    | 'mixxNumber'
  > | null;
  products: Array<Pick<Product, 'isPublished' | 'stockQuantity' | 'hasVariants' | 'variants'>>;
  ordersCount?: number;
  hasSharedStore?: boolean;
}

function countInStockPublished(
  products: Array<Pick<Product, 'isPublished' | 'stockQuantity' | 'hasVariants' | 'variants'>>
): { publishedCount: number; inStockCount: number } {
  const published = products.filter((p) => p.isPublished);
  const inStock = published.filter((p) => {
    if (p.hasVariants && Array.isArray(p.variants) && p.variants.length > 0) {
      return p.variants.some((v) => (Number(v.stockQuantity) || 0) > 0);
    }
    return (Number(p.stockQuantity) || 0) > 0;
  });
  return { publishedCount: published.length, inStockCount: inStock.length };
}

export function computeQuickStartSummary(input: QuickStartInput): QuickStartSummary {
  const { store, products, ordersCount = 0, hasSharedStore = false } = input;
  const hasStore = Boolean(store);

  const hasVisualOrDesc = Boolean(
    store &&
      ((store.description && store.description.trim().length >= 10) ||
        (store.logoUrl && store.logoUrl.trim().length > 0) ||
        (store.bannerUrl && store.bannerUrl.trim().length > 0))
  );
  const hasNeighborhood = Boolean(store && store.neighborhood && store.neighborhood.trim().length >= 2);
  const brandDone = hasStore && hasVisualOrDesc && hasNeighborhood;

  const waValid = Boolean(store && store.whatsappNumber && validateTogolesePhone(store.whatsappNumber).isValid);
  const hasMobileMoney = Boolean(
    store &&
      ((store.floozNumber && validateTogolesePhone(store.floozNumber).isValid) ||
        (store.mixxNumber && validateTogolesePhone(store.mixxNumber).isValid))
  );

  const { publishedCount, inStockCount } = hasStore
    ? countInStockPublished(products)
    : { publishedCount: 0, inStockCount: 0 };
  const productDone = hasStore && publishedCount > 0;

  const shareDone = hasStore && (Boolean(hasSharedStore) || ordersCount > 0);

  const steps: QuickStartStep[] = [
    {
      id: 'create_store',
      order: 1,
      title: 'Créer la boutique',
      description: 'Choisissez le nom, votre lien public (/boutique/nom), votre secteur et votre ville au Togo.',
      statusDetail: store ? `Vitrine active : /boutique/${store.slug}` : 'Étape initiale requise pour ouvrir votre espace',
      estimatedMinutes: 1,
      completed: hasStore,
      locked: false,
      actionId: hasStore ? 'open_settings_identity' : 'focus_create_store',
      actionLabel: hasStore ? 'Modifier' : 'Remplir le formulaire',
      tutorialId: 'storefront-share',
      tutorialDuration: '1 min 05'
    },
    {
      id: 'configure_whatsapp',
      order: 2,
      title: 'Configurer WhatsApp',
      description: 'Connectez votre numéro WhatsApp togolais (+228) pour recevoir les messages et confirmations clients.',
      statusDetail: !hasStore
        ? 'Disponible dès la création de la boutique'
        : waValid
        ? hasMobileMoney
          ? `Numéro actif : ${store!.whatsappNumber} · Mobile Money configuré`
          : `Numéro actif : ${store!.whatsappNumber}`
        : 'Numéro WhatsApp à 8 chiffres à vérifier',
      estimatedMinutes: 1,
      completed: waValid,
      locked: !hasStore,
      actionId: 'open_settings_contacts',
      actionLabel: waValid ? 'Vérifier' : 'Configurer WhatsApp',
      tutorialId: 'whatsapp-delivery',
      tutorialDuration: '1 min 15'
    },
    {
      id: 'add_product',
      order: 3,
      title: 'Ajouter un produit',
      description: 'Publiez votre premier article avec une photo nette, son prix en FCFA et sa quantité en stock.',
      statusDetail: !hasStore
        ? 'Disponible dès la création de la boutique'
        : productDone
        ? `${publishedCount} article${publishedCount > 1 ? 's' : ''} publié${publishedCount > 1 ? 's' : ''} (${inStockCount} en stock)`
        : 'Aucun article publié pour le moment',
      estimatedMinutes: 2,
      completed: productDone,
      locked: !hasStore,
      actionId: productDone ? 'open_products' : 'add_first_product',
      actionLabel: productDone ? 'Gérer le stock' : 'Ajouter un produit',
      tutorialId: 'stock-management',
      tutorialDuration: '1 min 45'
    },
    {
      id: 'brand_store',
      order: 4,
      title: 'Personnaliser la vitrine',
      description: 'Ajoutez une description de votre activité, un logo ou une bannière et vos zones de livraison.',
      statusDetail: !hasStore
        ? 'Disponible dès la création de la boutique'
        : brandDone
        ? `Quartier ${store!.neighborhood} et identité renseignés`
        : 'Ajoutez une description (10 car. min.) ou un visuel',
      estimatedMinutes: 2,
      completed: brandDone,
      locked: !hasStore,
      actionId: 'open_settings_identity',
      actionLabel: brandDone ? 'Modifier' : 'Personnaliser',
      tutorialId: 'storefront-share',
      tutorialDuration: '1 min 05'
    },
    {
      id: 'share_store',
      order: 5,
      title: 'Partager votre lien ou QR Code',
      description: 'Diffusez votre vitrine en Statut WhatsApp, sur Facebook ou imprimez votre QR Code en boutique.',
      statusDetail: !hasStore
        ? 'Disponible dès la création de la boutique'
        : ordersCount > 0
        ? `Déjà active : ${ordersCount} commande${ordersCount > 1 ? 's' : ''} reçue${ordersCount > 1 ? 's' : ''}`
        : shareDone
        ? 'Lien ou QR Code partagé'
        : 'Copiez votre lien ou téléchargez votre QR Code PNG',
      estimatedMinutes: 1,
      completed: shareDone,
      locked: !hasStore,
      canToggleManually: hasStore && ordersCount === 0,
      actionId: 'copy_store_link',
      actionLabel: shareDone ? 'Recopier le lien' : 'Copier le lien',
      secondaryActionId: 'open_qr_modal',
      secondaryActionLabel: 'QR Code',
      tutorialId: 'storefront-share',
      tutorialDuration: '1 min 05'
    }
  ];

  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;
  const percent = Math.round((completedCount / totalCount) * 100);
  const nextStep = steps.find((s) => !s.completed && !s.locked) ?? null;
  const recommendedTutorialId: TutorialId = nextStep ? nextStep.tutorialId : 'flooz-payments';

  return {
    steps,
    completedCount,
    totalCount,
    percent,
    nextStepId: nextStep ? nextStep.id : null,
    recommendedTutorialId,
    allCompleted: completedCount === totalCount
  };
}
