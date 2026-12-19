import { isValidPublicImageUrl } from './urlValidation.ts';

export const SAFE_STORE_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,79}$/;
export const SAFE_PRODUCT_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export const DEFAULT_SITE_NAME = 'MINISTORE Togo';
export const DEFAULT_LOCALE = 'fr_TG';
export const DEFAULT_TITLE = 'MINISTORE Togo — Créez votre boutique en ligne au Togo';
export const DEFAULT_DESCRIPTION =
  'Plateforme SaaS e-commerce multi-tenant pour les commerçants togolais avec gestion multi-boutiques, stocks automatiques, commandes WhatsApp et paiements Flooz & Mixx.';
export const DEFAULT_OG_IMAGE_PATH = '/assets/ministore-logo.png';

export type ParsedStorefrontRoute =
  | { kind: 'store'; slug: string }
  | { kind: 'product'; slug: string; productId: string };

export interface PublicStoreSeoInput {
  name: string;
  slug: string;
  description?: string;
  sector?: string;
  city?: string;
  neighborhood?: string;
  logoUrl?: string;
  bannerUrl?: string;
}

export interface PublicProductSeoInput {
  id: string;
  title: string;
  description?: string;
  category?: string;
  priceXOF: number;
  compareAtPriceXOF?: number;
  stockQuantity?: number;
  hasVariants?: boolean;
  variants?: Array<{
    priceXOF?: number;
    stockQuantity?: number;
  }>;
  images?: Array<{
    url?: string;
    isMain?: boolean;
  }>;
}

export interface SeoMetaPayload {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'product';
  ogSiteName: string;
  ogLocale: string;
  ogImage: string;
  ogImageAlt: string;
  twitterCard: 'summary_large_image' | 'summary';
  robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  noscriptSummary?: {
    kind: 'store' | 'product';
    heading: string;
    subtitle: string;
    description: string;
    priceLabel?: string;
    availabilityLabel?: string;
    locationLabel?: string;
    imageUrl: string;
    imageAlt: string;
    storeUrl?: string;
    storeName?: string;
  };
  productMeta?: {
    priceAmount: string;
    priceCurrency: 'XOF';
    availability: 'in stock' | 'out of stock';
    brand: string;
    category?: string;
  };
  jsonLd: Record<string, unknown>;
}

/**
 * Strips ASCII control chars, collapses whitespace, and trims cleanly without cutting mid-word when possible.
 */
export function normalizeSeoText(raw: unknown, maxLength: number): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLength) return cleaned;
  const sliced = cleaned.slice(0, Math.max(1, maxLength - 1));
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace >= Math.floor(maxLength * 0.65) ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[,;:.–—-]+$/, '').trim()}…`;
}

/**
 * Normalizes a request base URL (`https://domain.tld`) while rejecting untrusted characters or schemes.
 */
export function sanitizeBaseUrl(rawBaseUrl: string): string {
  const fallback = 'https://ministore-togo.ai.studio';
  const trimmed = String(rawBaseUrl ?? '').trim().replace(/\/+$/, '');
  if (!trimmed || trimmed.length > 256) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return fallback;
    }
    if (!parsed.hostname || /[\s"'<>\\]/.test(parsed.host)) {
      return fallback;
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return fallback;
  }
}

/**
 * Optimizes public Cloudinary image URLs for WhatsApp & Facebook Open Graph crawlers
 * (explicit JPEG output capped at 1200x630 avoids AVIF/WebP decoding rejections in legacy crawlers).
 */
export function toSocialPreviewImageUrl(httpsUrl: string): string {
  try {
    const parsed = new URL(httpsUrl);
    if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') {
      return httpsUrl;
    }
    const markerAuto = '/image/upload/f_auto,q_auto/';
    if (parsed.pathname.includes(markerAuto)) {
      parsed.pathname = parsed.pathname.replace(
        markerAuto,
        '/image/upload/c_limit,w_1200,h_630,f_jpg,q_auto/'
      );
      return parsed.toString();
    }
    const markerPlain = '/image/upload/';
    const idx = parsed.pathname.indexOf(markerPlain);
    if (idx !== -1) {
      const rest = parsed.pathname.slice(idx + markerPlain.length);
      if (/^v\d+\//.test(rest)) {
        parsed.pathname = `${parsed.pathname.slice(0, idx + markerPlain.length)}c_limit,w_1200,h_630,f_jpg,q_auto/${rest}`;
        return parsed.toString();
      }
    }
    return httpsUrl;
  } catch {
    return httpsUrl;
  }
}

/**
 * Resolves a validated absolute image URL suitable for Open Graph & Twitter tags.
 * Blocks http://, javascript:, data:, traversal segments, and invalid values.
 */
export function resolveSafeAbsoluteImageUrl(rawUrl: unknown, rawBaseUrl: string): string {
  const baseUrl = sanitizeBaseUrl(rawBaseUrl);
  const fallback = `${baseUrl}${DEFAULT_OG_IMAGE_PATH}`;
  if (typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed || !isValidPublicImageUrl(trimmed)) {
    return fallback;
  }
  if (trimmed.startsWith('/assets/')) {
    return `${baseUrl}${trimmed}`;
  }
  return toSocialPreviewImageUrl(trimmed);
}

/**
 * Formats integer price in FCFA using plain ASCII spaces for reliable rendering in WhatsApp/Facebook previews.
 */
export function formatSeoPriceXOF(amount: number): string {
  const safe = Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
  const formatted = String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} FCFA`;
}

/**
 * Strictly parses `/boutique/:slug` and `/boutique/:slug/produit/:productId` routes.
 * Returns null for any other path, traversal attempt, or malformed slug/productId.
 */
export function parsePublicStorefrontPath(rawPathname: string): ParsedStorefrontRoute | null {
  if (typeof rawPathname !== 'string') return null;
  const pathOnly = rawPathname.split('?')[0].split('#')[0];
  if (!pathOnly.startsWith('/boutique/') || pathOnly.includes('..') || pathOnly.includes('\\')) {
    return null;
  }

  const segments = pathOnly.split('/').filter(Boolean);
  if (segments[0] !== 'boutique') return null;

  let rawSlug: string;
  try {
    rawSlug = decodeURIComponent(segments[1] || '').trim().toLowerCase();
  } catch {
    return null;
  }
  if (!SAFE_STORE_SLUG_REGEX.test(rawSlug)) {
    return null;
  }

  if (segments.length === 2) {
    return { kind: 'store', slug: rawSlug };
  }

  if (segments.length === 4 && segments[2] === 'produit') {
    let rawProductId: string;
    try {
      rawProductId = decodeURIComponent(segments[3] || '').trim();
    } catch {
      return null;
    }
    if (!SAFE_PRODUCT_ID_REGEX.test(rawProductId)) {
      return null;
    }
    return { kind: 'product', slug: rawSlug, productId: rawProductId };
  }

  return null;
}

function resolveProductStockAndPrice(product: PublicProductSeoInput): {
  inStock: boolean;
  displayPrice: number;
} {
  const basePrice = Number.isFinite(product.priceXOF) && product.priceXOF >= 0 ? Math.round(product.priceXOF) : 0;
  if (product.hasVariants && Array.isArray(product.variants) && product.variants.length > 0) {
    const inStock = product.variants.some((v) => (Number(v.stockQuantity) || 0) > 0);
    const variantPrices = product.variants
      .map((v) => Number(v.priceXOF))
      .filter((p) => Number.isFinite(p) && p > 0)
      .map((p) => Math.round(p));
    const displayPrice = variantPrices.length > 0 ? Math.min(...variantPrices) : basePrice;
    return { inStock, displayPrice };
  }
  return {
    inStock: (Number(product.stockQuantity) || 0) > 0,
    displayPrice: basePrice
  };
}

function pickPrimaryProductImage(product: PublicProductSeoInput, store: PublicStoreSeoInput): string {
  const images = Array.isArray(product.images) ? product.images : [];
  const main = images.find((img) => img && img.isMain && typeof img.url === 'string' && img.url.trim());
  if (main?.url) return main.url;
  const firstValid = images.find((img) => img && typeof img.url === 'string' && img.url.trim());
  if (firstValid?.url) return firstValid.url;
  if (store.bannerUrl && store.bannerUrl.trim()) return store.bannerUrl;
  if (store.logoUrl && store.logoUrl.trim()) return store.logoUrl;
  return DEFAULT_OG_IMAGE_PATH;
}

export function buildDefaultSeoMeta(
  rawBaseUrl: string,
  pathname = '/',
  robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow' = 'index, follow'
): SeoMetaPayload {
  const baseUrl = sanitizeBaseUrl(rawBaseUrl);
  const rawPath =
    typeof pathname === 'string' && pathname.startsWith('/') && !pathname.includes('..')
      ? pathname.split('?')[0].split('#')[0]
      : '/';
  const normalizedPath = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : '/';
  const canonicalUrl = `${baseUrl}${normalizedPath || '/'}`;
  const ogImage = `${baseUrl}${DEFAULT_OG_IMAGE_PATH}`;

  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalUrl,
    ogType: 'website',
    ogSiteName: DEFAULT_SITE_NAME,
    ogLocale: DEFAULT_LOCALE,
    ogImage,
    ogImageAlt: 'Logo MINISTORE Togo',
    twitterCard: 'summary_large_image',
    robots,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: DEFAULT_SITE_NAME,
      url: `${baseUrl}/`,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, Android',
      inLanguage: 'fr-TG',
      areaServed: {
        '@type': 'Country',
        name: 'Togo'
      },
      description: DEFAULT_DESCRIPTION,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'XOF'
      }
    }
  };
}

export function buildStoreSeoMeta(
  store: PublicStoreSeoInput,
  rawBaseUrl: string
): SeoMetaPayload {
  const baseUrl = sanitizeBaseUrl(rawBaseUrl);
  const storeName = normalizeSeoText(store.name, 70) || 'Boutique';
  const slug = store.slug.trim().toLowerCase();
  const city = normalizeSeoText(store.city, 40) || 'Togo';
  const neighborhood = normalizeSeoText(store.neighborhood, 40);
  const locationText = neighborhood ? `${neighborhood}, ${city}` : city;
  const canonicalUrl = `${baseUrl}/boutique/${encodeURIComponent(slug)}`;

  const title = normalizeSeoText(`${storeName} — Boutique en ligne (${city}) | MINISTORE Togo`, 95);
  const rawDesc = normalizeSeoText(store.description, 120);
  const description = normalizeSeoText(
    rawDesc
      ? `${rawDesc} Commandez en ligne chez ${storeName} (${locationText}) sur MINISTORE Togo.`
      : `Découvrez le catalogue de ${storeName} à ${locationText}. Commandez facilement en ligne et sur WhatsApp via MINISTORE Togo.`,
    160
  );

  const chosenImage =
    (store.bannerUrl && store.bannerUrl.trim()) ||
    (store.logoUrl && store.logoUrl.trim()) ||
    DEFAULT_OG_IMAGE_PATH;
  const ogImage = resolveSafeAbsoluteImageUrl(chosenImage, baseUrl);
  const logoImage = store.logoUrl?.trim()
    ? resolveSafeAbsoluteImageUrl(store.logoUrl, baseUrl)
    : undefined;

  return {
    title,
    description,
    canonicalUrl,
    ogType: 'website',
    ogSiteName: DEFAULT_SITE_NAME,
    ogLocale: DEFAULT_LOCALE,
    ogImage,
    ogImageAlt: `Vitrine de la boutique ${storeName}`,
    twitterCard: 'summary_large_image',
    robots: 'index, follow',
    noscriptSummary: {
      kind: 'store',
      heading: storeName,
      subtitle: `Boutique en ligne — ${locationText}`,
      description,
      locationLabel: locationText,
      imageUrl: ogImage,
      imageAlt: `Vitrine de la boutique ${storeName}`,
      storeUrl: canonicalUrl,
      storeName
    },
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: storeName,
      description,
      url: canonicalUrl,
      image: ogImage,
      ...(logoImage ? { logo: logoImage } : {}),
      address: {
        '@type': 'PostalAddress',
        addressLocality: city,
        ...(neighborhood ? { streetAddress: neighborhood } : {}),
        addressCountry: 'TG'
      }
    }
  };
}

export function buildProductSeoMeta(
  product: PublicProductSeoInput,
  store: PublicStoreSeoInput,
  rawBaseUrl: string
): SeoMetaPayload {
  const baseUrl = sanitizeBaseUrl(rawBaseUrl);
  const productTitle = normalizeSeoText(product.title, 70) || 'Article';
  const storeName = normalizeSeoText(store.name, 50) || 'Boutique';
  const category = normalizeSeoText(product.category, 40);
  const city = normalizeSeoText(store.city, 40) || 'Togo';
  const slug = store.slug.trim().toLowerCase();
  const canonicalUrl = `${baseUrl}/boutique/${encodeURIComponent(slug)}/produit/${encodeURIComponent(product.id)}`;

  const { inStock, displayPrice } = resolveProductStockAndPrice(product);
  const priceLabel = formatSeoPriceXOF(displayPrice);
  const stockLabel = inStock ? 'En stock' : 'Rupture de stock';

  const title = normalizeSeoText(`${productTitle} — ${priceLabel} | ${storeName}`, 95);
  const descExcerpt = normalizeSeoText(product.description, 105);
  const description = normalizeSeoText(
    descExcerpt
      ? `${priceLabel} · ${stockLabel} chez ${storeName} (${city}). ${descExcerpt}`
      : `${productTitle} à ${priceLabel} (${stockLabel}) chez ${storeName} à ${city}. Commandez sur MINISTORE Togo et WhatsApp.`,
    160
  );

  const primaryImage = pickPrimaryProductImage(product, store);
  const ogImage = resolveSafeAbsoluteImageUrl(primaryImage, baseUrl);
  const validGallery = (Array.isArray(product.images) ? product.images : [])
    .map((img) => (img?.url && isValidPublicImageUrl(img.url) ? resolveSafeAbsoluteImageUrl(img.url, baseUrl) : null))
    .filter((u): u is string => Boolean(u));
  const jsonLdImages = validGallery.length > 0 ? Array.from(new Set(validGallery)).slice(0, 5) : [ogImage];

  return {
    title,
    description,
    canonicalUrl,
    ogType: 'product',
    ogSiteName: `${storeName} · ${DEFAULT_SITE_NAME}`,
    ogLocale: DEFAULT_LOCALE,
    ogImage,
    ogImageAlt: `${productTitle} — ${storeName}`,
    twitterCard: 'summary_large_image',
    robots: 'index, follow',
    noscriptSummary: {
      kind: 'product',
      heading: productTitle,
      subtitle: `${storeName} · ${city}`,
      description,
      priceLabel,
      availabilityLabel: stockLabel,
      locationLabel: city,
      imageUrl: ogImage,
      imageAlt: `${productTitle} — ${storeName}`,
      storeUrl: `${baseUrl}/boutique/${encodeURIComponent(slug)}`,
      storeName
    },
    productMeta: {
      priceAmount: String(displayPrice),
      priceCurrency: 'XOF',
      availability: inStock ? 'in stock' : 'out of stock',
      brand: storeName,
      ...(category ? { category } : {})
    },
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: productTitle,
      description,
      image: jsonLdImages,
      url: canonicalUrl,
      ...(category ? { category } : {}),
      brand: {
        '@type': 'Brand',
        name: storeName
      },
      offers: {
        '@type': 'Offer',
        url: canonicalUrl,
        priceCurrency: 'XOF',
        price: String(displayPrice),
        availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: {
          '@type': 'Organization',
          name: storeName
        }
      }
    }
  };
}
