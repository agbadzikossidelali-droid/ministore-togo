import type { SeoMetaPayload } from './seoMetaBuilders';

const JSON_LD_SCRIPT_ID = 'ministore-jsonld';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMeta(attr: 'name' | 'property', key: string): void {
  const el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(payload: Record<string, unknown>): void {
  let script = document.getElementById(JSON_LD_SCRIPT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.head.querySelector('script[type="application/ld+json"]') as HTMLScriptElement | null;
  }
  if (!script) {
    script = document.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    document.head.appendChild(script);
  }
  script.id = JSON_LD_SCRIPT_ID;
  script.textContent = JSON.stringify(payload);
}

/**
 * Safely updates document title, canonical link, Open Graph, product price/availability,
 * Twitter Card tags, and Schema.org JSON-LD using safe DOM setters (no innerHTML).
 */
export function applyClientSeoMeta(meta: SeoMetaPayload): void {
  if (typeof document === 'undefined' || !document.head) return;

  document.title = meta.title;
  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots);
  upsertCanonical(meta.canonicalUrl);

  upsertMeta('property', 'og:site_name', meta.ogSiteName);
  upsertMeta('property', 'og:locale', meta.ogLocale);
  upsertMeta('property', 'og:type', meta.ogType);
  upsertMeta('property', 'og:url', meta.canonicalUrl);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:image', meta.ogImage);
  upsertMeta('property', 'og:image:alt', meta.ogImageAlt);

  if (meta.productMeta) {
    upsertMeta('property', 'product:price:amount', meta.productMeta.priceAmount);
    upsertMeta('property', 'product:price:currency', meta.productMeta.priceCurrency);
    upsertMeta('property', 'product:availability', meta.productMeta.availability);
    upsertMeta('property', 'product:brand', meta.productMeta.brand);
    if (meta.productMeta.category) {
      upsertMeta('property', 'product:category', meta.productMeta.category);
    } else {
      removeMeta('property', 'product:category');
    }
  } else {
    removeMeta('property', 'product:price:amount');
    removeMeta('property', 'product:price:currency');
    removeMeta('property', 'product:availability');
    removeMeta('property', 'product:brand');
    removeMeta('property', 'product:category');
  }

  upsertMeta('name', 'twitter:card', meta.twitterCard);
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:image', meta.ogImage);

  upsertJsonLd(meta.jsonLd);
}
