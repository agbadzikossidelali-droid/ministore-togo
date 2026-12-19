import { validateTogolesePhone } from '../lib/togoData.ts';
import { isValidPublicImageUrl } from '../lib/urlValidation.ts';
import type { Product, Store, StoreSector } from '../types/index.ts';

export type SeoCheckStatus = 'ok' | 'warn' | 'missing';

export type SeoDiagnosticActionId =
  | 'open_settings_identity'
  | 'open_settings_visuals'
  | 'open_settings_contacts'
  | 'open_products'
  | 'add_product'
  | 'edit_socials'
  | 'activate_store';

export interface MerchantSocialLinks {
  facebook?: string;
  instagram?: string;
  tiktok?: string;
}

export interface SeoCheckItem {
  id:
    | 'store_active'
    | 'store_name'
    | 'store_description'
    | 'social_image'
    | 'local_location'
    | 'whatsapp_contact'
    | 'social_networks'
    | 'catalog_seo';
  label: string;
  status: SeoCheckStatus;
  points: number;
  maxPoints: number;
  summary: string;
  suggestion: string;
  actionId?: SeoDiagnosticActionId;
  actionLabel?: string;
}

export interface MerchantSeoDiagnosticResult {
  score: number;
  maxScore: number;
  gradeLabel: 'Excellent' | 'Bon' | 'À optimiser' | 'Incomplet';
  passedCount: number;
  totalChecks: number;
  checks: SeoCheckItem[];
  suggestedDescription: string;
  suggestedWhatsAppShare: string;
  suggestedKeywords: string[];
  detectedSocialCount: number;
  publishedProductsCount: number;
  productsMissingPhoto: number;
  productsMissingDesc: number;
}

const SECTOR_LABELS_FR: Record<StoreSector, string> = {
  vetements: 'mode et vêtements',
  chaussures: 'chaussures et accessoires',
  sacs: 'sacs et maroquinerie',
  cosmetiques: 'beauté et cosmétiques',
  electronique: 'électronique et téléphonie',
  alimentation: 'alimentation et produits frais',
  maison: 'maison et décoration',
  materiaux: 'matériaux et quincaillerie',
  autres: 'articles du quotidien'
};

const SOCIAL_HOST_ALLOWLIST: Record<keyof MerchantSocialLinks, string[]> = {
  facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com'],
  instagram: ['instagram.com', 'www.instagram.com'],
  tiktok: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']
};

/**
 * Validates an optional merchant social profile URL against an HTTPS domain allowlist.
 * Returns the cleaned HTTPS URL, empty string if blank, or null if invalid/unsafe.
 */
export function validateSafeSocialUrl(
  network: keyof MerchantSocialLinks,
  rawUrl: string
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.length > 300) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  const allowed = SOCIAL_HOST_ALLOWLIST[network];
  if (!allowed.includes(host)) return null;
  if (!parsed.pathname || parsed.pathname === '/') return null;
  return parsed.toString();
}

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function hasValidHttpsImage(url?: string): boolean {
  if (!url || !url.trim()) return false;
  const trimmed = url.trim();
  return isValidPublicImageUrl(trimmed) && (trimmed.startsWith('https://') || trimmed.startsWith('/assets/'));
}

export interface SeoDiagnosticInput {
  store: Pick<
    Store,
    | 'name'
    | 'slug'
    | 'description'
    | 'sector'
    | 'logoUrl'
    | 'bannerUrl'
    | 'whatsappNumber'
    | 'callNumber'
    | 'city'
    | 'neighborhood'
    | 'floozNumber'
    | 'mixxNumber'
    | 'isActive'
  >;
  products: Array<
    Pick<
      Product,
      'id' | 'title' | 'description' | 'category' | 'isPublished' | 'priceXOF' | 'images' | 'stockQuantity' | 'hasVariants' | 'variants'
    >
  >;
  socialLinks?: MerchantSocialLinks;
  origin?: string;
}

export function computeMerchantSeoDiagnostic(
  input: SeoDiagnosticInput
): MerchantSeoDiagnosticResult {
  const { store, products, socialLinks = {}, origin = 'https://ministore-togo.ai.studio' } = input;
  const cleanOrigin = origin.replace(/\/+$/, '');
  const storeName = (store.name || '').trim();
  const desc = (store.description || '').trim();
  const city = (store.city || '').trim() || 'Lomé';
  const neighborhood = (store.neighborhood || '').trim();
  const sectorLabel = SECTOR_LABELS_FR[store.sector] || 'commerce local';

  const published = products.filter((p) => p.isPublished);
  const productsMissingPhoto = published.filter(
    (p) => !Array.isArray(p.images) || !p.images.some((img) => hasValidHttpsImage(img?.url))
  ).length;
  const productsMissingDesc = published.filter(
    (p) => !p.description || p.description.trim().length < 25
  ).length;

  const topCategories = Array.from(
    new Set(
      published
        .map((p) => (p.category || '').trim())
        .filter((c) => c.length >= 2)
    )
  ).slice(0, 3);

  const checks: SeoCheckItem[] = [];

  // 1. Statut public de la boutique (10 pts)
  checks.push({
    id: 'store_active',
    label: 'Visibilité publique de la boutique',
    status: store.isActive ? 'ok' : 'missing',
    points: store.isActive ? 10 : 0,
    maxPoints: 10,
    summary: store.isActive
      ? `Active et indexable sur /boutique/${store.slug}`
      : 'Boutique en pause : masquée de Google, du sitemap et des aperçus WhatsApp',
    suggestion: store.isActive
      ? 'Votre boutique est bien ouverte aux moteurs de recherche et aux partages sociaux.'
      : 'Réactivez votre boutique pour autoriser Google et WhatsApp à afficher vos fiches produits.',
    actionId: store.isActive ? undefined : 'activate_store',
    actionLabel: store.isActive ? undefined : 'Réactiver'
  });

  // 2. Nom de la boutique (15 pts)
  const nameLen = storeName.length;
  const nameGeneric = /^(ma boutique|boutique|store|shop|test)$/i.test(storeName);
  const nameStatus: SeoCheckStatus =
    nameLen >= 3 && nameLen <= 55 && !nameGeneric ? 'ok' : nameLen >= 2 ? 'warn' : 'missing';
  checks.push({
    id: 'store_name',
    label: 'Nom de la boutique',
    status: nameStatus,
    points: nameStatus === 'ok' ? 15 : nameStatus === 'warn' ? 8 : 0,
    maxPoints: 15,
    summary:
      nameLen === 0
        ? 'Aucun nom renseigné'
        : nameGeneric
        ? `« ${storeName} » est trop générique pour ressortir sur Google`
        : nameLen > 55
        ? `${nameLen} caractères (risque de troncature sur mobile)`
        : `« ${storeName} » (${nameLen} car. — format idéal pour Google et WhatsApp)`,
    suggestion:
      nameStatus === 'ok'
        ? 'Conservez ce nom court et mémorable sur vos réseaux et votre WhatsApp Business.'
        : 'Choisissez un nom distinctif entre 3 et 50 caractères (ex. « Atelier Kente Lomé »).',
    actionId: 'open_settings_identity',
    actionLabel: nameStatus === 'ok' ? 'Modifier' : 'Optimiser le nom'
  });

  // 3. Description SEO (20 pts)
  const descNorm = normalizeForMatch(desc);
  const mentionsCity = Boolean(city && descNorm.includes(normalizeForMatch(city)));
  let descStatus: SeoCheckStatus = 'missing';
  let descPoints = 0;
  if (desc.length >= 80 && desc.length <= 260 && mentionsCity) {
    descStatus = 'ok';
    descPoints = 20;
  } else if (desc.length >= 80) {
    descStatus = 'ok';
    descPoints = 16;
  } else if (desc.length >= 25) {
    descStatus = 'warn';
    descPoints = 10;
  }
  checks.push({
    id: 'store_description',
    label: 'Description SEO (Google & WhatsApp)',
    status: descStatus,
    points: descPoints,
    maxPoints: 20,
    summary:
      desc.length === 0
        ? 'Description vide : un texte générique sera affiché lors des partages'
        : desc.length < 80
        ? `Trop courte (${desc.length} car.) — visez 90 à 160 caractères`
        : !mentionsCity
        ? `${desc.length} car., mais la ville « ${city} » n’y apparaît pas`
        : `${desc.length} car. avec mot-clé local (« ${city} »)`,
    suggestion:
      descStatus === 'ok' && mentionsCity
        ? 'Description complète et claire pour inciter au clic sur Google et WhatsApp.'
        : 'Utilisez la suggestion automatique ci-dessous mentionnant votre activité, votre quartier et la livraison.',
    actionId: 'open_settings_identity',
    actionLabel: descStatus === 'ok' ? 'Ajuster' : 'Compléter'
  });

  // 4. Image d'aperçu social Open Graph (15 pts)
  const hasBanner = hasValidHttpsImage(store.bannerUrl);
  const hasLogo = hasValidHttpsImage(store.logoUrl);
  const imageStatus: SeoCheckStatus = hasBanner && hasLogo ? 'ok' : hasBanner || hasLogo ? 'warn' : 'missing';
  checks.push({
    id: 'social_image',
    label: 'Visuels d’aperçu (logo & bannière)',
    status: imageStatus,
    points: hasBanner && hasLogo ? 15 : hasBanner || hasLogo ? 9 : 0,
    maxPoints: 15,
    summary:
      hasBanner && hasLogo
        ? 'Logo et bannière HTTPS prêts pour les cartes WhatsApp & Facebook'
        : hasBanner
        ? 'Bannière prête, mais logo manquant'
        : hasLogo
        ? 'Logo présent : ajoutez une bannière horizontale (16:9) pour un meilleur aperçu'
        : 'Aucun visuel : le logo générique MINISTORE sera affiché au partage',
    suggestion:
      imageStatus === 'ok'
        ? 'Vos aperçus de lien mettent bien en avant votre marque.'
        : 'Importez une bannière claire et votre logo (format JPG/PNG/WEBP ≤ 5 Mo).',
    actionId: 'open_settings_visuals',
    actionLabel: imageStatus === 'ok' ? 'Voir visuels' : 'Ajouter un visuel'
  });

  // 5. Localisation locale Togo (10 pts)
  const hasCity = city.length >= 2;
  const hasNeighborhood = neighborhood.length >= 2;
  const locStatus: SeoCheckStatus = hasCity && hasNeighborhood ? 'ok' : hasCity ? 'warn' : 'missing';
  checks.push({
    id: 'local_location',
    label: 'Référencement local (ville & quartier)',
    status: locStatus,
    points: locStatus === 'ok' ? 10 : locStatus === 'warn' ? 5 : 0,
    maxPoints: 10,
    summary: hasNeighborhood ? `${neighborhood}, ${city} (Togo)` : `${city} — quartier non précisé`,
    suggestion:
      locStatus === 'ok'
        ? 'Les données structurées Schema.org indiquent votre zone géographique au Togo.'
        : 'Précisez votre quartier (ex. Tokoin, Agoè, Baguida) pour rassurer les acheteurs proches.',
    actionId: 'open_settings_identity',
    actionLabel: 'Préciser'
  });

  // 6. WhatsApp & contact direct (10 pts)
  const waValid = Boolean(store.whatsappNumber && validateTogolesePhone(store.whatsappNumber).isValid);
  checks.push({
    id: 'whatsapp_contact',
    label: 'WhatsApp Business (+228)',
    status: waValid ? 'ok' : 'missing',
    points: waValid ? 10 : 0,
    maxPoints: 10,
    summary: waValid
      ? `Numéro togolais actif (${store.whatsappNumber})`
      : 'Numéro WhatsApp +228 manquant ou invalide',
    suggestion: waValid
      ? 'Placez aussi le lien de votre boutique dans votre bio WhatsApp Business et vos statuts.'
      : 'Ajoutez un numéro WhatsApp togolais à 8 chiffres pour convertir vos visiteurs.',
    actionId: 'open_settings_contacts',
    actionLabel: waValid ? 'Vérifier' : 'Configurer'
  });

  // 7. Réseaux sociaux (10 pts — liens HTTPS validés ou mentions dans la description)
  const validFb = Boolean(socialLinks.facebook && validateSafeSocialUrl('facebook', socialLinks.facebook));
  const validIg = Boolean(socialLinks.instagram && validateSafeSocialUrl('instagram', socialLinks.instagram));
  const validTt = Boolean(socialLinks.tiktok && validateSafeSocialUrl('tiktok', socialLinks.tiktok));
  const mentionedInDesc = /(facebook|fb\.com|instagram|insta|tiktok)/i.test(desc);
  const detectedSocialCount = [validFb, validIg, validTt].filter(Boolean).length;

  const socialStatus: SeoCheckStatus =
    detectedSocialCount >= 2
      ? 'ok'
      : detectedSocialCount === 1 || mentionedInDesc
      ? 'warn'
      : 'missing';
  checks.push({
    id: 'social_networks',
    label: 'Présence réseaux sociaux (Facebook, Instagram, TikTok)',
    status: socialStatus,
    points: detectedSocialCount >= 2 ? 10 : detectedSocialCount === 1 ? 6 : mentionedInDesc ? 4 : 0,
    maxPoints: 10,
    summary:
      detectedSocialCount >= 2
        ? `${detectedSocialCount} profils sociaux renseignés et validés (HTTPS)`
        : detectedSocialCount === 1
        ? '1 réseau social renseigné — ajoutez-en un second pour élargir votre portée'
        : mentionedInDesc
        ? 'Mention détectée dans la description, ajoutez vos liens exacts ci-dessous'
        : 'Aucun lien Facebook, Instagram ou TikTok renseigné',
    suggestion:
      socialStatus === 'ok'
        ? 'Partagez régulièrement vos liens produits /boutique/.../produit/... sur chaque page.'
        : 'Enregistrez vos pages Facebook, Instagram ou TikTok ci-dessous pour préparer vos partages croisés.',
    actionId: 'edit_socials',
    actionLabel: detectedSocialCount > 0 ? 'Modifier les liens' : 'Ajouter mes réseaux'
  });

  // 8. Fiches produits publiées (10 pts)
  let catalogStatus: SeoCheckStatus = 'missing';
  let catalogPoints = 0;
  if (published.length > 0 && productsMissingPhoto === 0 && productsMissingDesc === 0) {
    catalogStatus = 'ok';
    catalogPoints = 10;
  } else if (published.length > 0) {
    catalogStatus = 'warn';
    catalogPoints = productsMissingPhoto === 0 ? 7 : 5;
  }
  checks.push({
    id: 'catalog_seo',
    label: 'Fiches produits optimisées (photos & textes)',
    status: catalogStatus,
    points: catalogPoints,
    maxPoints: 10,
    summary:
      published.length === 0
        ? 'Aucun article publié dans le sitemap'
        : productsMissingPhoto === 0 && productsMissingDesc === 0
        ? `${published.length} fiche(s) publiée(s) avec photo HTTPS et description`
        : `${published.length} publié(s) · ${productsMissingPhoto} sans photo · ${productsMissingDesc} description courte`,
    suggestion:
      catalogStatus === 'ok'
        ? 'Chaque article possède sa propre URL, sa carte WhatsApp/Facebook et son prix en XOF.'
        : published.length === 0
        ? 'Publiez votre premier produit avec une photo nette et une description d’au moins 25 caractères.'
        : 'Complétez les photos et descriptions courtes pour maximiser les clics sur vos fiches partagées.',
    actionId: published.length === 0 ? 'add_product' : 'open_products',
    actionLabel: published.length === 0 ? 'Ajouter un produit' : 'Voir le catalogue'
  });

  const score = checks.reduce((sum, c) => sum + c.points, 0);
  const maxScore = checks.reduce((sum, c) => sum + c.maxPoints, 0);
  const passedCount = checks.filter((c) => c.status === 'ok').length;

  const gradeLabel: MerchantSeoDiagnosticResult['gradeLabel'] =
    score >= 85 ? 'Excellent' : score >= 65 ? 'Bon' : score >= 40 ? 'À optimiser' : 'Incomplet';

  // Automatic personalized description suggestion (~140–158 chars for Google & WhatsApp)
  const locationPhrase = neighborhood ? `${neighborhood} (${city})` : city;
  const catPhrase =
    topCategories.length > 0 ? topCategories.join(', ').toLowerCase() : sectorLabel;
  const paymentHint =
    store.floozNumber || store.mixxNumber ? 'paiement Flooz, Mixx ou à la livraison' : 'commande rapide sur WhatsApp';
  const rawSuggestedDesc = `${storeName || 'Notre boutique'} à ${locationPhrase} : ${catPhrase} de qualité au Togo. Livraison rapide et ${paymentHint}.`;
  const suggestedDescription =
    rawSuggestedDesc.length <= 160
      ? rawSuggestedDesc
      : `${storeName || 'Notre boutique'} (${city}) : ${catPhrase} au Togo. Livraison rapide et commande WhatsApp.`;

  const storePublicUrl = `${cleanOrigin}/boutique/${encodeURIComponent(store.slug)}`;
  const socialLines: string[] = [];
  if (validFb) socialLines.push(`Facebook : ${socialLinks.facebook}`);
  if (validIg) socialLines.push(`Instagram : ${socialLinks.instagram}`);
  if (validTt) socialLines.push(`TikTok : ${socialLinks.tiktok}`);

  const suggestedWhatsAppShare = [
    `🛍️ Découvrez *${storeName || 'notre boutique'}* à ${locationPhrase} !`,
    `${suggestedDescription}`,
    `👉 Voir notre catalogue et nos prix en FCFA : ${storePublicUrl}`,
    ...(socialLines.length > 0 ? ['', ...socialLines] : [])
  ].join('\n');

  const suggestedKeywords = Array.from(
    new Set(
      [
        `${sectorLabel.split(' ')[0]} ${city}`,
        storeName ? `${storeName} Togo` : '',
        neighborhood ? `boutique ${neighborhood}` : '',
        ...topCategories.map((c) => `${c.toLowerCase()} ${city}`),
        `achat en ligne Togo`,
        `livraison ${city}`
      ].filter(Boolean)
    )
  ).slice(0, 6);

  return {
    score,
    maxScore,
    gradeLabel,
    passedCount,
    totalChecks: checks.length,
    checks,
    suggestedDescription,
    suggestedWhatsAppShare,
    suggestedKeywords,
    detectedSocialCount,
    publishedProductsCount: published.length,
    productsMissingPhoto,
    productsMissingDesc
  };
}
