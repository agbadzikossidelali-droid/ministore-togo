import { sanitizeBaseUrl, type SeoMetaPayload } from '../src/lib/seoMetaBuilders.ts';

export const SEO_META_START_MARKER = '<!-- SEO_META_START -->';
export const SEO_META_END_MARKER = '<!-- SEO_META_END -->';
export const SEO_NOSCRIPT_START_MARKER = '<!-- SEO_NOSCRIPT_START -->';
export const SEO_NOSCRIPT_END_MARKER = '<!-- SEO_NOSCRIPT_END -->';

export const CANONICAL_PRODUCTION_ORIGIN = 'https://ministore-togo.ai.studio';

const TRUSTED_PUBLIC_HOSTS = new Set([
  'ministore-togo.ai.studio',
  'www.ministore-togo.ai.studio'
]);

const TRUSTED_CLOUD_RUN_HOST_REGEX =
  /^ais-(?:pre|dev)-mhxkeu3kvg2pgyvaow6hln-[a-z0-9-]+\.run\.app$/i;

/**
 * Escapes all HTML/XML-special characters and strips ASCII control characters so untrusted
 * Firestore fields can never break out of <title>, meta attributes, <noscript> tags, or XML <loc>.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Serializes JSON-LD safely for embedding inside <script type="application/ld+json">,
 * escaping characters that could trigger </script> or HTML comment breakouts.
 */
export function safeJsonLdStringify(payload: Record<string, unknown>): string {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Resolves the canonical origin safely for SEO (canonical, og:url, og:image, robots.txt, sitemap.xml).
 * - Blocks arbitrary Host header spoofing via explicit allowlist.
 * - Prevents stale unrelated Cloud Run APP_URL values (e.g. legacy `nufia-market-*.run.app`) from
 *   polluting production canonicals/sitemaps on `https://ministore-togo.ai.studio`.
 */
export function resolveCanonicalOrigin(params: {
  environment: 'development' | 'production';
  configuredAppUrl?: string;
  forwardedHost?: string;
  hostHeader?: string;
  forwardedProto?: string;
}): string {
  const candidateHost = (params.forwardedHost || params.hostHeader || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  const hostNoPort = candidateHost.split(':')[0] || '';

  // 1. Canonical public production domain always normalizes to https://ministore-togo.ai.studio
  if (TRUSTED_PUBLIC_HOSTS.has(hostNoPort)) {
    return CANONICAL_PRODUCTION_ORIGIN;
  }

  // 2. Check configured APP_URL (reject placeholder or obsolete unrelated run.app hostname in prod)
  const rawConfigured = (params.configuredAppUrl || '').trim().replace(/\/+$/, '');
  if (rawConfigured && /^https?:\/\//i.test(rawConfigured) && !rawConfigured.includes('MY_APP_URL')) {
    const cleanConfigured = sanitizeBaseUrl(rawConfigured);
    try {
      const parsed = new URL(cleanConfigured);
      const cfgHost = parsed.hostname.toLowerCase();
      if (params.environment === 'production') {
        if (TRUSTED_PUBLIC_HOSTS.has(cfgHost)) {
          return CANONICAL_PRODUCTION_ORIGIN;
        }
        // Reject legacy unrelated *.run.app domains (e.g. nufia-market-*)
        if (!cfgHost.endsWith('.run.app') || TRUSTED_CLOUD_RUN_HOST_REGEX.test(cfgHost)) {
          return cleanConfigured;
        }
      } else {
        return cleanConfigured;
      }
    } catch {
      // Fall through to safe fallback
    }
  }

  // 3. In production without a valid matching APP_URL, always default to the official public domain
  if (params.environment === 'production') {
    return CANONICAL_PRODUCTION_ORIGIN;
  }

  // 4. Development fallback (strictly allowlisted Cloud Run dev host or localhost)
  if (TRUSTED_CLOUD_RUN_HOST_REGEX.test(hostNoPort)) {
    return `https://${hostNoPort}`;
  }
  if (hostNoPort === 'localhost' || hostNoPort === '127.0.0.1') {
    const proto = params.forwardedProto?.split(',')[0]?.trim().toLowerCase() === 'https' ? 'https' : 'http';
    const portPart = candidateHost.includes(':') ? candidateHost.split(':')[1] : '';
    const safePort = /^\d{1,5}$/.test(portPart) ? `:${portPart}` : '';
    return `${proto}://${hostNoPort}${safePort}`;
  }

  return CANONICAL_PRODUCTION_ORIGIN;
}

/**
 * Checks whether a storefront/product URL needs a 301 canonical redirect
 * (removes duplicate trailing slash or uppercase slug characters).
 */
export function getCanonicalRedirectPath(rawPathname: string): string | null {
  if (typeof rawPathname !== 'string' || !rawPathname.startsWith('/boutique/')) return null;
  if (rawPathname.includes('..') || rawPathname.includes('\\')) return null;

  const hasTrailingSlash = rawPathname.length > 1 && rawPathname.endsWith('/');
  const segments = rawPathname.split('/').filter(Boolean);
  if (segments[0] !== 'boutique' || segments.length < 2) return null;

  let decodedSlug: string;
  try {
    decodedSlug = decodeURIComponent(segments[1]);
  } catch {
    return null;
  }
  const lowerSlug = decodedSlug.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(lowerSlug)) return null;

  if (segments.length === 2) {
    const canonical = `/boutique/${encodeURIComponent(lowerSlug)}`;
    return rawPathname !== canonical && (hasTrailingSlash || segments[1] !== lowerSlug)
      ? canonical
      : null;
  }

  if (segments.length === 4 && segments[2] === 'produit') {
    let decodedProdId: string;
    try {
      decodedProdId = decodeURIComponent(segments[3]).trim();
    } catch {
      return null;
    }
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(decodedProdId)) return null;
    const canonical = `/boutique/${encodeURIComponent(lowerSlug)}/produit/${encodeURIComponent(decodedProdId)}`;
    return rawPathname !== canonical && (hasTrailingSlash || segments[1] !== lowerSlug)
      ? canonical
      : null;
  }

  return null;
}

/**
 * Returns true if the path belongs to a private/transactional area that must never be indexed.
 */
export function isPrivateNoIndexPath(pathname: string): boolean {
  const lower = (pathname || '').split('?')[0].toLowerCase();
  return (
    lower === '/compte' ||
    lower.startsWith('/compte/') ||
    lower === '/suivi' ||
    lower.startsWith('/suivi/') ||
    lower === '/api' ||
    lower.startsWith('/api/') ||
    lower === '/admin' ||
    lower.startsWith('/admin/')
  );
}

/**
 * Renders the full Open Graph, product price/availability, Twitter Card, robots, canonical link,
 * and Schema.org JSON-LD head fragment with strict escaping on every interpolated value.
 */
export function renderSeoHeadBlock(meta: SeoMetaPayload): string {
  const lines: string[] = [
    SEO_META_START_MARKER,
    `    <title>${escapeHtml(meta.title)}</title>`,
    `    <meta name="description" content="${escapeHtml(meta.description)}" />`,
    `    <meta name="robots" content="${escapeHtml(meta.robots)}" />`,
    `    <link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`,
    `    <meta property="og:site_name" content="${escapeHtml(meta.ogSiteName)}" />`,
    `    <meta property="og:locale" content="${escapeHtml(meta.ogLocale)}" />`,
    `    <meta property="og:type" content="${escapeHtml(meta.ogType)}" />`,
    `    <meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`,
    `    <meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `    <meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `    <meta property="og:image" content="${escapeHtml(meta.ogImage)}" />`,
    `    <meta property="og:image:alt" content="${escapeHtml(meta.ogImageAlt)}" />`
  ];

  if (meta.productMeta) {
    lines.push(
      `    <meta property="product:price:amount" content="${escapeHtml(meta.productMeta.priceAmount)}" />`,
      `    <meta property="product:price:currency" content="${escapeHtml(meta.productMeta.priceCurrency)}" />`,
      `    <meta property="product:availability" content="${escapeHtml(meta.productMeta.availability)}" />`,
      `    <meta property="product:brand" content="${escapeHtml(meta.productMeta.brand)}" />`
    );
    if (meta.productMeta.category) {
      lines.push(
        `    <meta property="product:category" content="${escapeHtml(meta.productMeta.category)}" />`
      );
    }
  }

  lines.push(
    `    <meta name="twitter:card" content="${escapeHtml(meta.twitterCard)}" />`,
    `    <meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `    <meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `    <meta name="twitter:image" content="${escapeHtml(meta.ogImage)}" />`,
    `    <script id="ministore-jsonld" type="application/ld+json">${safeJsonLdStringify(meta.jsonLd)}</script>`,
    `    ${SEO_META_END_MARKER}`
  );

  return lines.join('\n');
}

/**
 * Renders a strictly escaped semantic <noscript> block so search engines and preview bots
 * that do not execute JavaScript receive structured, readable HTML content in <body>.
 */
export function renderNoscriptSummaryBlock(meta: SeoMetaPayload): string {
  const s = meta.noscriptSummary;
  if (!s) {
    return `${SEO_NOSCRIPT_START_MARKER}${SEO_NOSCRIPT_END_MARKER}`;
  }
  const parts: string[] = [
    SEO_NOSCRIPT_START_MARKER,
    `    <noscript><main>`,
    `      <h1>${escapeHtml(s.heading)}</h1>`,
    `      <p>${escapeHtml(s.subtitle)}</p>`
  ];
  if (s.priceLabel) {
    parts.push(
      `      <p><strong>${escapeHtml(s.priceLabel)}</strong>${
        s.availabilityLabel ? ` — ${escapeHtml(s.availabilityLabel)}` : ''
      }</p>`
    );
  }
  parts.push(
    `      <p>${escapeHtml(s.description)}</p>`,
    `      <img src="${escapeHtml(s.imageUrl)}" alt="${escapeHtml(s.imageAlt)}" />`
  );
  if (s.kind === 'product' && s.storeUrl && s.storeName) {
    parts.push(
      `      <p><a href="${escapeHtml(s.storeUrl)}">Voir toute la boutique ${escapeHtml(s.storeName)}</a></p>`
    );
  }
  parts.push(`    </main></noscript>`, `    ${SEO_NOSCRIPT_END_MARKER}`);
  return parts.join('\n');
}

/**
 * Replaces the delimited SEO <head> and <noscript> blocks inside index.html without duplicates.
 */
export function injectSeoMetaIntoHtml(html: string, meta: SeoMetaPayload): string {
  const headBlock = renderSeoHeadBlock(meta);
  const startIdx = html.indexOf(SEO_META_START_MARKER);
  const endIdx = html.indexOf(SEO_META_END_MARKER);

  let output: string;
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    output = `${html.slice(0, startIdx)}${headBlock}${html.slice(endIdx + SEO_META_END_MARKER.length)}`;
  } else {
    const headCloseIdx = html.toLowerCase().indexOf('</head>');
    output =
      headCloseIdx !== -1
        ? `${html.slice(0, headCloseIdx)}\n    ${headBlock}\n  ${html.slice(headCloseIdx)}`
        : html;
  }

  const nsBlock = renderNoscriptSummaryBlock(meta);
  const nsStart = output.indexOf(SEO_NOSCRIPT_START_MARKER);
  const nsEnd = output.indexOf(SEO_NOSCRIPT_END_MARKER);
  if (nsStart !== -1 && nsEnd !== -1 && nsEnd > nsStart) {
    output = `${output.slice(0, nsStart)}${nsBlock}${output.slice(nsEnd + SEO_NOSCRIPT_END_MARKER.length)}`;
  }

  return output;
}

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

/**
 * Builds a standards-compliant, XML-escaped sitemap.xml containing only public indexable URLs.
 */
export function buildSitemapXml(entries: SitemapUrlEntry[]): string {
  const seen = new Set<string>();
  const urlNodes: string[] = [];

  for (const entry of entries) {
    if (!entry.loc || seen.has(entry.loc)) continue;
    seen.add(entry.loc);
    const lines = [
      '  <url>',
      `    <loc>${escapeHtml(entry.loc)}</loc>`
    ];
    if (entry.lastmod && /^\d{4}-\d{2}-\d{2}/.test(entry.lastmod)) {
      lines.push(`    <lastmod>${escapeHtml(entry.lastmod.slice(0, 10))}</lastmod>`);
    }
    lines.push(
      `    <changefreq>${escapeHtml(entry.changefreq)}</changefreq>`,
      `    <priority>${escapeHtml(entry.priority)}</priority>`,
      '  </url>'
    );
    urlNodes.push(lines.join('\n'));
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urlNodes,
    '</urlset>',
    ''
  ].join('\n');
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Bounded in-memory TTL cache protecting Firestore read quotas during viral shares & crawler sweeps.
 */
export class OgMetaCache<T = SeoMetaPayload | null> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs = 60_000, maxEntries = 500) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  get(key: string, now = Date.now()): { hit: true; value: T } | { hit: false } {
    const entry = this.store.get(key);
    if (!entry) return { hit: false };
    if (now >= entry.expiresAt) {
      this.store.delete(key);
      return { hit: false };
    }
    return { hit: true, value: entry.value };
  }

  set(key: string, value: T, now = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: now + this.ttlMs });
  }

  get size(): number {
    return this.store.size;
  }
}
