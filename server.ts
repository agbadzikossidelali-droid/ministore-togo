import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { isValidOrderStatusTransition } from './src/lib/orderValidation.ts';
import {
  buildDefaultSeoMeta,
  buildProductSeoMeta,
  buildStoreSeoMeta,
  parsePublicStorefrontPath,
  sanitizeBaseUrl,
  type PublicProductSeoInput,
  type PublicStoreSeoInput,
  type SeoMetaPayload
} from './src/lib/seoMetaBuilders.ts';
import { resolveEffectiveSubscription } from './src/lib/subscriptionUtils.ts';
import type { OrderStatus, Store } from './src/types/index.ts';
import {
  assertNoProductionTargetInDevelopment,
  loadEnvironmentDotenvFiles,
  resolveServerEnvironmentConfig,
  sanitizeEnvValue
} from './server/envConfig.ts';
import {
  classifyTokenVerificationError,
  evaluateSuperAdminFromDecodedToken
} from './server/authMiddleware.ts';
import {
  buildAdminHealthReport,
  getAdminFirestore,
  verifyFirebaseIdTokenWithAdmin
} from './server/firebaseAdmin.ts';
import { createAdminHealthRouteHandler } from './server/healthAdminHandler.ts';
import {
  buildSitemapXml,
  getCanonicalRedirectPath,
  injectSeoMetaIntoHtml,
  isPrivateNoIndexPath,
  OgMetaCache,
  resolveCanonicalOrigin,
  type SitemapUrlEntry
} from './server/openGraphMeta.ts';
import {
  HttpAppError,
  initStorePrivateMetricsWithTransaction,
  processAdminPaymentActionWithTransaction,
  SAFE_ID_REGEX,
  submitSubscriptionPaymentWithTransaction,
  transitionOrderStatusWithTransaction,
  verifyAndCreateOrderWithTransaction
} from './server/firestoreTransactions.ts';

loadEnvironmentDotenvFiles();

const envConfig = resolveServerEnvironmentConfig();
assertNoProductionTargetInDevelopment(
  envConfig.environment,
  envConfig.projectId,
  envConfig.databaseId
);

const PRIVATE_RECEIPT_ID_REGEX =
  /^(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)\/private\/receipts\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/[a-zA-Z0-9_-]+$/;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PUBLIC_IMAGE_FORMATS = 'jpg,jpeg,png,webp,gif';
const PILOT_PAYMENTS_DISABLED_ERROR =
  'Les paiements d’abonnements sont temporairement désactivés pendant la phase pilote gratuite. Aucun transfert Mobile Money n’est requis.';

function isSubscriptionPaymentsEnabledServer(): boolean {
  return sanitizeEnvValue(process.env.ENABLE_SUBSCRIPTION_PAYMENTS).toLowerCase() === 'true';
}

interface VerifiedAuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isSuperAdmin: boolean;
  idToken: string;
}

interface AuthenticatedRequest extends Request {
  authUser?: VerifiedAuthUser;
}

function getCloudinaryConfig() {
  const cloudName = sanitizeEnvValue(process.env.CLOUDINARY_CLOUD_NAME);
  const apiKey = sanitizeEnvValue(process.env.CLOUDINARY_API_KEY);
  const apiSecret = sanitizeEnvValue(process.env.CLOUDINARY_API_SECRET);
  return {
    cloudName,
    apiKey,
    apiSecret,
    isConfigured: Boolean(cloudName && apiKey && apiSecret)
  };
}

function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string): string {
  const sortedEntries = Object.entries(params)
    .filter(([, val]) => val !== undefined && val !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return crypto.createHash('sha1').update(`${sortedEntries}${apiSecret}`).digest('hex');
}

function detectImageFormatFromMagicBytes(buf: Buffer): { format: 'jpg' | 'png' | 'gif' | 'webp'; mime: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { format: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { format: 'png', mime: 'image/png' };
  }
  // GIF: GIF87a / GIF89a
  const gifHeader = buf.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return { format: 'gif', mime: 'image/gif' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { format: 'webp', mime: 'image/webp' };
  }
  return null;
}

const JWT_SHAPE_REGEX = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

function parseCustomClaimsFromLookup(customAttributes?: string): Record<string, unknown> {
  if (!customAttributes || typeof customAttributes !== 'string') return {};
  try {
    const parsed = JSON.parse(customAttributes);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function isServerEvaluatedSuperAdmin(uid: string, customAttributes?: string): boolean {
  const claims = parseCustomClaimsFromLookup(customAttributes);
  if (claims.admin === true || claims.role === 'admin') {
    return true;
  }
  // L'email vérifié ne donne JAMAIS les droits Super-Admin.
  // Seule une liste d'UID explicite propre à l'environnement est tolérée en complément des Custom Claims.
  return envConfig.superAdminUidAllowlist.includes(uid);
}

type TokenVerifyOutcome =
  | { ok: true; user: VerifiedAuthUser }
  | { ok: false; status: 401 | 503; error: string; code: string };

interface VerifyBearerTokenOptions {
  skipFirestoreAdminLookup?: boolean;
  allowRestLookupFallback?: boolean;
}

async function verifyBearerIdTokenUnified(
  idToken: string,
  options?: VerifyBearerTokenOptions
): Promise<TokenVerifyOutcome> {
  const cleanToken = idToken.trim();
  if (!cleanToken || !JWT_SHAPE_REGEX.test(cleanToken)) {
    return {
      ok: false,
      status: 401,
      error: 'Jeton Firebase invalide ou malformé.',
      code: 'AUTH_TOKEN_INVALID'
    };
  }

  // 1. Vérification prioritaire via Firebase Admin SDK (vérifie signature, expiration, audience projet)
  try {
    const decoded = await verifyFirebaseIdTokenWithAdmin(cleanToken);
    if (!decoded || typeof decoded.uid !== 'string' || !decoded.uid.trim()) {
      return {
        ok: false,
        status: 401,
        error: 'Identité Firebase invalide.',
        code: 'AUTH_TOKEN_INVALID'
      };
    }

    const adminEval = evaluateSuperAdminFromDecodedToken(decoded, {
      allowedSuperAdminUids: envConfig.superAdminUidAllowlist,
      allowUidAllowlist: envConfig.superAdminUidAllowlist.length > 0
    });

    let isSuperAdmin = adminEval.isSuperAdmin;
    if (!isSuperAdmin && !options?.skipFirestoreAdminLookup) {
      try {
        const adminSnap = await getAdminFirestore().collection('admins').doc(decoded.uid).get();
        if (adminSnap.exists) {
          isSuperAdmin = true;
        }
      } catch {
        // Ignorer si Firestore Admin indisponible lors de la vérification du registre /admins
      }
    }

    return {
      ok: true,
      user: {
        uid: decoded.uid,
        email: typeof decoded.email === 'string' ? decoded.email : '',
        emailVerified: decoded.email_verified === true,
        isSuperAdmin,
        idToken: cleanToken
      }
    };
  } catch (adminErr) {
    const classified = classifyTokenVerificationError(adminErr);
    if (classified.httpStatus === 401) {
      return {
        ok: false,
        status: 401,
        error: classified.message,
        code: classified.code
      };
    }
    if (options?.allowRestLookupFallback === false) {
      return {
        ok: false,
        status: 503,
        error: classified.message,
        code: classified.code
      };
    }
    // Si ADC indisponible localement mais clé API Web présente pour l'environnement actif,
    // bascule vers Firebase Identity Toolkit scoped sur le projet actif (sans jamais se fier à l'email).
  }

  const webApiKey = envConfig.publicClientConfig.apiKey;
  if (!webApiKey) {
    return {
      ok: false,
      status: 503,
      error: 'Service de vérification Firebase indisponible dans cet environnement.',
      code: 'AUTH_SERVICE_UNAVAILABLE'
    };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: cleanToken })
      }
    );

    if (!lookupRes.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Jeton Firebase invalide ou expiré.',
        code: 'AUTH_TOKEN_INVALID'
      };
    }

    const payload = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        disabled?: boolean;
        customAttributes?: string;
      }>;
    };
    const user = payload.users?.[0];
    if (!user || !user.localId || user.disabled) {
      return {
        ok: false,
        status: 401,
        error: 'Compte Firebase introuvable ou désactivé.',
        code: 'AUTH_TOKEN_INVALID'
      };
    }

    return {
      ok: true,
      user: {
        uid: user.localId,
        email: user.email || '',
        emailVerified: Boolean(user.emailVerified),
        isSuperAdmin: isServerEvaluatedSuperAdmin(user.localId, user.customAttributes),
        idToken: cleanToken
      }
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Impossible de vérifier la session Firebase pour le moment.',
      code: 'AUTH_SERVICE_UNAVAILABLE'
    };
  }
}

function createVerifyFirebaseIdToken(options?: VerifyBearerTokenOptions) {
  return async function verifyFirebaseIdTokenMiddleware(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
      res.status(401).json({
        error: 'Authentification Firebase requise.',
        code: 'AUTH_TOKEN_MISSING'
      });
      return;
    }

    const outcome = await verifyBearerIdTokenUnified(match[1], options);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error, code: outcome.code });
      return;
    }

    req.authUser = outcome.user;
    next();
  };
}

const verifyFirebaseIdToken = createVerifyFirebaseIdToken();
const verifyFirebaseIdTokenAdminHealth = createVerifyFirebaseIdToken({
  skipFirestoreAdminLookup: true,
  allowRestLookupFallback: envConfig.environment !== 'production'
});

async function extractOptionalAuthUser(
  req: AuthenticatedRequest
): Promise<{ user: VerifiedAuthUser | null; invalidToken: boolean; errorStatus?: 401 | 503 }> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.trim()) {
    return { user: null, invalidToken: false };
  }
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    return { user: null, invalidToken: true, errorStatus: 401 };
  }

  const outcome = await verifyBearerIdTokenUnified(match[1]);
  if (!outcome.ok) {
    return { user: null, invalidToken: true, errorStatus: outcome.status };
  }

  return { user: outcome.user, invalidToken: false };
}

async function verifyStoreOwnershipOrAdmin(storeId: string, authUser: VerifiedAuthUser): Promise<boolean> {
  if (authUser.isSuperAdmin) return true;
  try {
    const storeSnap = await getAdminFirestore().collection('stores').doc(storeId).get();
    if (!storeSnap.exists) return false;
    const storeDoc = storeSnap.data() as Partial<Store> | undefined;
    return Boolean(storeDoc && storeDoc.ownerId === authUser.uid);
  } catch {
    return false;
  }
}

function sendRouteError(res: Response, err: unknown, fallbackMessage: string) {
  if (err instanceof HttpAppError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  const adminCode =
    typeof err === 'object' && err !== null && 'adminCode' in err
      ? String((err as { adminCode?: unknown }).adminCode || '')
      : '';
  if (adminCode === 'ADC_UNAVAILABLE' || adminCode === 'ADMIN_INIT_FAILED' || adminCode === 'PERMISSION_DENIED') {
    res.status(503).json({
      error: 'Service Firestore Admin temporairement indisponible.',
      code: adminCode
    });
    return;
  }
  res.status(500).json({ error: fallbackMessage, code: 'INTERNAL_ERROR' });
}

// Anti-rafale léger pour requêtes sans clientRequestId (complémentaire à l'idempotence Firestore persistante)
const RECENT_ORDER_BURSTS = new Map<string, number>();
const MAX_RATE_BUCKET_ENTRIES = 5000;
const ORDER_IP_RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();
const UPLOAD_UID_RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();
const OG_LOOKUP_IP_RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();
const SITEMAP_IP_RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();
const PUBLIC_OG_META_CACHE = new OgMetaCache<SeoMetaPayload | null>(60_000, 500);
const SITEMAP_XML_CACHE = new OgMetaCache<string>(5 * 60_000, 10);
const OG_FIRESTORE_TIMEOUT_MS = 2_200;
const SITEMAP_FIRESTORE_TIMEOUT_MS = 2_600;
const SITEMAP_MAX_STORES = 200;
const SITEMAP_MAX_URLS = 2000;

function extractPublicStoreSeoInput(
  raw: Record<string, unknown>,
  fallbackSlug: string
): PublicStoreSeoInput | null {
  if (raw.isActive !== true) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const slug = typeof raw.slug === 'string' && raw.slug.trim() ? raw.slug.trim().toLowerCase() : fallbackSlug;
  if (!name) return null;
  return {
    name,
    slug,
    description: typeof raw.description === 'string' ? raw.description : undefined,
    sector: typeof raw.sector === 'string' ? raw.sector : undefined,
    city: typeof raw.city === 'string' ? raw.city : undefined,
    neighborhood: typeof raw.neighborhood === 'string' ? raw.neighborhood : undefined,
    logoUrl: typeof raw.logoUrl === 'string' ? raw.logoUrl : undefined,
    bannerUrl: typeof raw.bannerUrl === 'string' ? raw.bannerUrl : undefined
  };
}

function extractPublicProductSeoInput(
  raw: Record<string, unknown>,
  productId: string,
  expectedStoreId: string
): PublicProductSeoInput | null {
  if (raw.isPublished !== true) return null;
  if (typeof raw.storeId === 'string' && raw.storeId && raw.storeId !== expectedStoreId) {
    return null;
  }
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) return null;
  const images = Array.isArray(raw.images)
    ? raw.images.slice(0, 8).map((img) => {
        const rec = img && typeof img === 'object' ? (img as Record<string, unknown>) : {};
        return {
          url: typeof rec.url === 'string' ? rec.url : undefined,
          isMain: rec.isMain === true
        };
      })
    : [];
  const variants = Array.isArray(raw.variants)
    ? raw.variants.slice(0, 50).map((v) => {
        const rec = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
        return {
          priceXOF: typeof rec.priceXOF === 'number' ? rec.priceXOF : undefined,
          stockQuantity: typeof rec.stockQuantity === 'number' ? rec.stockQuantity : undefined
        };
      })
    : undefined;

  return {
    id: productId,
    title,
    description: typeof raw.description === 'string' ? raw.description : undefined,
    category: typeof raw.category === 'string' ? raw.category : undefined,
    priceXOF: typeof raw.priceXOF === 'number' ? raw.priceXOF : Number(raw.priceXOF) || 0,
    compareAtPriceXOF:
      typeof raw.compareAtPriceXOF === 'number' ? raw.compareAtPriceXOF : undefined,
    stockQuantity: typeof raw.stockQuantity === 'number' ? raw.stockQuantity : 0,
    hasVariants: raw.hasVariants === true,
    variants,
    images
  };
}

async function resolvePublicSeoMetaForRequest(req: Request): Promise<SeoMetaPayload> {
  const baseUrl = sanitizeBaseUrl(getBaseUrl(req));
  if (isPrivateNoIndexPath(req.path)) {
    return buildDefaultSeoMeta(baseUrl, req.path || '/', 'noindex, nofollow');
  }

  const parsed = parsePublicStorefrontPath(req.path);
  if (!parsed) {
    const isKnownPublic =
      req.path === '/' ||
      req.path === '/politique-confidentialite' ||
      req.path === '/suppression-donnees';
    return buildDefaultSeoMeta(
      baseUrl,
      req.path || '/',
      isKnownPublic ? 'index, follow' : 'noindex, follow'
    );
  }

  const cacheKey = `${envConfig.environment}|${baseUrl}|${parsed.kind}|${parsed.slug}|${
    parsed.kind === 'product' ? parsed.productId : ''
  }`;
  const cached = PUBLIC_OG_META_CACHE.get(cacheKey);
  if (cached.hit) {
    return cached.value ?? buildDefaultSeoMeta(baseUrl, req.path, 'noindex, follow');
  }

  const ipKey = extractClientIpKey(req);
  const rl = consumeRateLimit(OG_LOOKUP_IP_RATE_BUCKETS, ipKey, 90, 60_000, Date.now());
  if (!rl.allowed) {
    return buildDefaultSeoMeta(baseUrl, req.path, 'index, follow');
  }

  const lookupPromise = (async (): Promise<SeoMetaPayload | null> => {
    const db = getAdminFirestore();
    let storeId = '';
    let storeRaw: Record<string, unknown> | null = null;

    const slugSnap = await db.collection('storeSlugs').doc(parsed.slug).get();
    if (slugSnap.exists) {
      const slugData = slugSnap.data() as Record<string, unknown> | undefined;
      if (typeof slugData?.storeId === 'string' && SAFE_ID_REGEX.test(slugData.storeId)) {
        storeId = slugData.storeId;
        const storeSnap = await db.collection('stores').doc(storeId).get();
        if (storeSnap.exists) {
          storeRaw = (storeSnap.data() as Record<string, unknown>) || null;
        }
      }
    }

    if (!storeRaw) {
      const querySnap = await db
        .collection('stores')
        .where('slug', '==', parsed.slug)
        .limit(1)
        .get();
      if (!querySnap.empty) {
        const docSnap = querySnap.docs[0];
        storeId = docSnap.id;
        storeRaw = (docSnap.data() as Record<string, unknown>) || null;
      }
    }

    if (!storeRaw || !storeId) {
      return null;
    }

    const publicStore = extractPublicStoreSeoInput(storeRaw, parsed.slug);
    if (!publicStore) {
      return null;
    }

    if (parsed.kind === 'product') {
      const productSnap = await db
        .collection('stores')
        .doc(storeId)
        .collection('products')
        .doc(parsed.productId)
        .get();
      if (productSnap.exists) {
        const productRaw = (productSnap.data() as Record<string, unknown>) || {};
        const publicProduct = extractPublicProductSeoInput(productRaw, productSnap.id, storeId);
        if (publicProduct) {
          return buildProductSeoMeta(publicProduct, publicStore, baseUrl);
        }
      }
      // Produit inexistant ou brouillon : éviter d'indexer une URL invalide comme fiche produit active
      const storeFallback = buildStoreSeoMeta(publicStore, baseUrl);
      return { ...storeFallback, robots: 'noindex, follow' };
    }

    return buildStoreSeoMeta(publicStore, baseUrl);
  })();

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<'__TIMEOUT__'>((resolve) => {
    timeoutHandle = setTimeout(() => resolve('__TIMEOUT__'), OG_FIRESTORE_TIMEOUT_MS);
  });

  try {
    const result = await Promise.race([lookupPromise, timeoutPromise]);
    if (timeoutHandle) clearTimeout(timeoutHandle);
    if (result === '__TIMEOUT__') {
      return buildDefaultSeoMeta(baseUrl, req.path, 'index, follow');
    }
    PUBLIC_OG_META_CACHE.set(cacheKey, result);
    return result ?? buildDefaultSeoMeta(baseUrl, req.path, 'noindex, follow');
  } catch {
    if (timeoutHandle) clearTimeout(timeoutHandle);
    // Repli neutre si Firestore Admin est indisponible en local
    return buildDefaultSeoMeta(baseUrl, req.path, 'index, follow');
  }
}

async function buildDynamicSitemapForBaseUrl(req: Request, baseUrl: string): Promise<string> {
  const staticEntries: SitemapUrlEntry[] = [
    { loc: `${baseUrl}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${baseUrl}/politique-confidentialite`, changefreq: 'monthly', priority: '0.5' },
    { loc: `${baseUrl}/suppression-donnees`, changefreq: 'monthly', priority: '0.4' }
  ];

  const cacheKey = `${envConfig.environment}|${baseUrl}`;
  const cached = SITEMAP_XML_CACHE.get(cacheKey);
  if (cached.hit) {
    return cached.value;
  }

  const ipKey = extractClientIpKey(req);
  const rl = consumeRateLimit(SITEMAP_IP_RATE_BUCKETS, ipKey, 20, 60_000, Date.now());
  if (!rl.allowed) {
    return buildSitemapXml(staticEntries);
  }

  const fetchEntries = (async (): Promise<SitemapUrlEntry[]> => {
    const db = getAdminFirestore();
    const storesSnap = await db
      .collection('stores')
      .where('isActive', '==', true)
      .limit(SITEMAP_MAX_STORES)
      .get();

    const dynamicEntries: SitemapUrlEntry[] = [...staticEntries];
    const activeStores: Array<{ id: string; slug: string; updatedAt?: string }> = [];

    for (const docSnap of storesSnap.docs) {
      const data = (docSnap.data() as Record<string, unknown>) || {};
      if (data.isActive !== true) continue;
      const slug = typeof data.slug === 'string' ? data.slug.trim().toLowerCase() : '';
      if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) continue;
      const updatedAt = typeof data.updatedAt === 'string' ? data.updatedAt : undefined;
      activeStores.push({ id: docSnap.id, slug, updatedAt });
      dynamicEntries.push({
        loc: `${baseUrl}/boutique/${encodeURIComponent(slug)}`,
        lastmod: updatedAt,
        changefreq: 'daily',
        priority: '0.8'
      });
      if (dynamicEntries.length >= SITEMAP_MAX_URLS) break;
    }

    // Fetch published products per active store in bounded batches to protect Firestore latency
    const BATCH_SIZE = 10;
    for (let i = 0; i < activeStores.length && dynamicEntries.length < SITEMAP_MAX_URLS; i += BATCH_SIZE) {
      const chunk = activeStores.slice(i, i + BATCH_SIZE);
      const productSnaps = await Promise.all(
        chunk.map((st) =>
          db
            .collection('stores')
            .doc(st.id)
            .collection('products')
            .where('isPublished', '==', true)
            .limit(100)
            .get()
        )
      );
      for (let j = 0; j < chunk.length; j += 1) {
        const st = chunk[j];
        const snap = productSnaps[j];
        for (const pDoc of snap.docs) {
          if (dynamicEntries.length >= SITEMAP_MAX_URLS) break;
          const pData = (pDoc.data() as Record<string, unknown>) || {};
          if (pData.isPublished !== true) continue;
          if (!SAFE_ID_REGEX.test(pDoc.id)) continue;
          const pUpdated = typeof pData.updatedAt === 'string' ? pData.updatedAt : st.updatedAt;
          dynamicEntries.push({
            loc: `${baseUrl}/boutique/${encodeURIComponent(st.slug)}/produit/${encodeURIComponent(pDoc.id)}`,
            lastmod: pUpdated,
            changefreq: 'weekly',
            priority: '0.7'
          });
        }
      }
    }

    return dynamicEntries;
  })();

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<'__TIMEOUT__'>((resolve) => {
    timeoutHandle = setTimeout(() => resolve('__TIMEOUT__'), SITEMAP_FIRESTORE_TIMEOUT_MS);
  });

  try {
    const result = await Promise.race([fetchEntries, timeoutPromise]);
    if (timeoutHandle) clearTimeout(timeoutHandle);
    if (result === '__TIMEOUT__') {
      return buildSitemapXml(staticEntries);
    }
    const xml = buildSitemapXml(result);
    SITEMAP_XML_CACHE.set(cacheKey, xml);
    return xml;
  } catch {
    if (timeoutHandle) clearTimeout(timeoutHandle);
    return buildSitemapXml(staticEntries);
  }
}

function pruneBurstCache(now: number) {
  for (const [k, exp] of RECENT_ORDER_BURSTS.entries()) {
    if (exp <= now) RECENT_ORDER_BURSTS.delete(k);
  }
  if (RECENT_ORDER_BURSTS.size > MAX_RATE_BUCKET_ENTRIES) {
    RECENT_ORDER_BURSTS.clear();
  }
}

function consumeRateLimit(
  buckets: Map<string, { count: number; resetAt: number }>,
  key: string,
  limit: number,
  windowMs: number,
  now: number
): { allowed: boolean; retryAfterSec: number } {
  if (buckets.size > MAX_RATE_BUCKET_ENTRIES) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
    if (buckets.size > MAX_RATE_BUCKET_ENTRIES) {
      buckets.clear();
    }
  }
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function extractClientIpKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const firstHop = typeof raw === 'string' ? raw.split(',')[0]?.trim() : '';
  return (firstHop || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function getBaseUrl(req: Request): string {
  const forwardedHostHeader = req.headers['x-forwarded-host'];
  const forwardedHost = Array.isArray(forwardedHostHeader) ? forwardedHostHeader[0] : forwardedHostHeader;
  const forwardedProtoHeader = req.headers['x-forwarded-proto'];
  const forwardedProto = Array.isArray(forwardedProtoHeader) ? forwardedProtoHeader[0] : forwardedProtoHeader;

  return resolveCanonicalOrigin({
    environment: envConfig.environment,
    configuredAppUrl: process.env.APP_URL,
    forwardedHost: typeof forwardedHost === 'string' ? forwardedHost : undefined,
    hostHeader: req.get('host') || undefined,
    forwardedProto: typeof forwardedProto === 'string' ? forwardedProto : req.protocol
  });
}

function resolveServerPort(isProd: boolean): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
    } else if (arg === '--port' && i + 1 < args.length) {
      const parsed = Number(args[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
    }
  }

  const rawEnvPort = Number(process.env.PORT);
  const kService = sanitizeEnvValue(process.env.K_SERVICE);
  // Dans le conteneur Cloud Run AI Studio (ais-dev-*), nginx écoute sur 8080 et proxifie vers 3000.
  if (!isProd && kService.startsWith('ais-dev-') && rawEnvPort === 8080) {
    return 3000;
  }

  return Number.isInteger(rawEnvPort) && rawEnvPort > 0 ? rawEnvPort : 3000;
}

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const PORT = resolveServerPort(isProd);

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (isPrivateNoIndexPath(req.path)) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && req.path.startsWith('/boutique/')) {
      const canonicalRedirect = getCanonicalRedirectPath(req.path);
      if (canonicalRedirect) {
        const queryIdx = req.originalUrl.indexOf('?');
        const querySuffix = queryIdx !== -1 ? req.originalUrl.slice(queryIdx) : '';
        res.redirect(301, `${canonicalRedirect}${querySuffix}`);
        return;
      }
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    const cloud = getCloudinaryConfig();
    const subscriptionPaymentsEnabled = isSubscriptionPaymentsEnabledServer();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      service: 'ministore-togo',
      environment: envConfig.environment,
      cloudinaryConfigured: cloud.isConfigured,
      subscriptionPaymentsEnabled,
      pilotPaymentsDisabled: !subscriptionPaymentsEnabled,
      serverNowIso: new Date().toISOString()
    });
  });

  /**
   * Injection runtime synchrone de la configuration Firebase Web publique pour le navigateur.
   * Garantit une isolation stricte DEVELOPMENT vs PRODUCTION sans exposer aucun secret serveur.
   */
  app.get('/api/firebase-public-config.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');

    const cfg = envConfig.publicClientConfig;
    if (cfg.environment === 'development') {
      assertNoProductionTargetInDevelopment(cfg.environment, cfg.projectId, cfg.firestoreDatabaseId);
    }

    const payload = cfg.configured ? cfg : null;
    const subscriptionPaymentsEnabled = isSubscriptionPaymentsEnabledServer();
    res.send(
      `window.__MINISTORE_ENV__=${JSON.stringify(envConfig.environment)};` +
        `window.__MINISTORE_FIREBASE_CONFIG__=${JSON.stringify(payload)};` +
        `window.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__=${JSON.stringify(subscriptionPaymentsEnabled)};`
    );
  });

  /**
   * Non-destructive Firebase Admin / Auth / Firestore health diagnostic endpoint (Super-Admin only).
   * Never returns project IDs, database IDs, secrets, tokens, PII, merchant documents, or IAM details.
   */
  app.get(
    '/api/health/admin',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    verifyFirebaseIdTokenAdminHealth,
    createAdminHealthRouteHandler({
      environment: envConfig.environment,
      isDefaultDatabase: envConfig.isDefaultDatabase,
      configMatchesExpectedTarget: envConfig.configMatchesExpectedTarget,
      buildReport: buildAdminHealthReport
    })
  );

  /**
   * 1. PUBLIC IMAGE UPLOAD SIGNATURE (Products, Store Logo, Store Banner)
   * Protected by Firebase Auth + store ownership check to prevent anonymous quota abuse.
   * Uploaded directly to Cloudinary public folder (type=upload) for fast CDN delivery.
   */
  app.post('/api/uploads/sign-public', express.json({ limit: '64kb' }), verifyFirebaseIdToken, async (req: AuthenticatedRequest, res) => {
    const cloud = getCloudinaryConfig();
    if (!cloud.isConfigured) {
      res.status(503).json({
        error: 'Service médias Cloudinary non configuré (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).'
      });
      return;
    }

    const authUser = req.authUser!;
    const uploadLimit = consumeRateLimit(UPLOAD_UID_RATE_BUCKETS, authUser.uid, 30, 60_000, Date.now());
    if (!uploadLimit.allowed) {
      res.setHeader('Retry-After', String(uploadLimit.retryAfterSec));
      res.status(429).json({
        error: 'Trop de téléversements en peu de temps. Réessayez dans quelques instants.',
        code: 'RATE_LIMITED'
      });
      return;
    }

    const { storeId, kind, fileSize } = (req.body || {}) as {
      storeId?: string;
      kind?: string;
      fileSize?: number;
    };
    if (!storeId || !SAFE_ID_REGEX.test(storeId)) {
      res.status(400).json({ error: 'Identifiant de boutique invalide.' });
      return;
    }
    if (!kind || !['product', 'logo', 'banner'].includes(kind)) {
      res.status(400).json({ error: 'Type de média public invalide.' });
      return;
    }
    if (fileSize !== undefined) {
      if (typeof fileSize !== 'number' || !Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_IMAGE_BYTES) {
        res.status(400).json({ error: 'La taille de l’image doit être comprise entre 1 octet et 5 Mo.' });
        return;
      }
    }

    const authorized = await verifyStoreOwnershipOrAdmin(storeId, authUser);
    if (!authorized) {
      res.status(403).json({ error: 'Vous n’êtes pas autorisé à téléverser pour cette boutique.' });
      return;
    }

    const subFolder = kind === 'product' ? 'products' : 'branding';
    const folder = `${envConfig.cloudinaryFolderPrefix}/public/${authUser.uid}/${storeId}/${subFolder}`;
    const publicId = `${kind}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const timestamp = Math.floor(Date.now() / 1000);

    const signature = signCloudinaryParams(
      {
        allowed_formats: ALLOWED_PUBLIC_IMAGE_FORMATS,
        folder,
        public_id: publicId,
        timestamp,
        type: 'upload'
      },
      cloud.apiSecret
    );

    res.json({
      cloudName: cloud.cloudName,
      apiKey: cloud.apiKey,
      timestamp,
      signature,
      folder,
      publicId,
      allowedFormats: ALLOWED_PUBLIC_IMAGE_FORMATS,
      maxBytes: MAX_IMAGE_BYTES,
      type: 'upload'
    });
  });

  /**
   * 2. PRIVATE PAYMENT RECEIPT UPLOAD (Flooz / Mixx proofs)
   * Never uses unsigned/public upload: verified via Firebase Auth + ownership + magic bytes,
   * uploaded server-side to Cloudinary with `type=authenticated` (inaccessible publicly).
   */
  app.post('/api/uploads/private-receipt', express.json({ limit: '8mb' }), verifyFirebaseIdToken, async (req: AuthenticatedRequest, res) => {
    if (!isSubscriptionPaymentsEnabledServer()) {
      res.status(403).json({
        error: PILOT_PAYMENTS_DISABLED_ERROR,
        code: 'PILOT_PAYMENTS_DISABLED'
      });
      return;
    }

    const cloud = getCloudinaryConfig();
    if (!cloud.isConfigured) {
      res.status(503).json({
        error: 'Service de justificatifs privés non configuré (variables Cloudinary serveur manquantes).'
      });
      return;
    }

    const authUser = req.authUser!;
    const { storeId, fileBase64 } = (req.body || {}) as { storeId?: string; fileBase64?: string };

    if (!storeId || !SAFE_ID_REGEX.test(storeId)) {
      res.status(400).json({ error: 'Identifiant de boutique invalide.' });
      return;
    }
    if (!fileBase64 || typeof fileBase64 !== 'string') {
      res.status(400).json({ error: 'Image justificative manquante.' });
      return;
    }

    const rawBase64 = fileBase64.includes(',') ? fileBase64.split(',').pop() || '' : fileBase64;
    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.length <= 0 || buffer.length > MAX_IMAGE_BYTES) {
      res.status(400).json({ error: 'Le justificatif doit être inférieur ou égal à 5 Mo.' });
      return;
    }

    const detected = detectImageFormatFromMagicBytes(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Fichier rejeté : utilisez une vraie image JPG, PNG, WEBP ou GIF.' });
      return;
    }

    const authorized = await verifyStoreOwnershipOrAdmin(storeId, authUser);
    if (!authorized) {
      res.status(403).json({ error: 'Accès refusé : cette boutique ne vous appartient pas.' });
      return;
    }

    const assetName = `receipt_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    const fullPublicId = `${envConfig.cloudinaryFolderPrefix}/private/receipts/${authUser.uid}/${storeId}/${assetName}`;
    const timestamp = Math.floor(Date.now() / 1000);

    const signature = signCloudinaryParams(
      {
        public_id: fullPublicId,
        timestamp,
        type: 'authenticated'
      },
      cloud.apiSecret
    );

    try {
      const form = new FormData();
      form.append('file', new Blob([buffer], { type: detected.mime }), `${assetName}.${detected.format}`);
      form.append('api_key', cloud.apiKey);
      form.append('timestamp', String(timestamp));
      form.append('public_id', fullPublicId);
      form.append('type', 'authenticated');
      form.append('signature', signature);

      const uploadResp = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud.cloudName)}/image/upload`,
        {
          method: 'POST',
          body: form
        }
      );

      if (!uploadResp.ok) {
        const errBody = await uploadResp.text();
        console.error('Cloudinary private receipt upload failed:', uploadResp.status, errBody);
        res.status(502).json({ error: 'Échec de sauvegarde sécurisée du justificatif.' });
        return;
      }

      const uploaded = (await uploadResp.json()) as { public_id?: string; format?: string };
      const storedPublicId = uploaded.public_id || fullPublicId;
      const storedFormat = uploaded.format || detected.format;

      const protectedUrl = `/api/media/receipt?id=${encodeURIComponent(storedPublicId)}&fmt=${encodeURIComponent(storedFormat)}`;
      res.json({ url: protectedUrl });
    } catch (err) {
      console.error('Private receipt upload error:', err);
      res.status(502).json({ error: 'Erreur réseau lors de l’enregistrement privé du justificatif.' });
    }
  });

  /**
   * 3. PRIVATE PAYMENT RECEIPT VIEWER PROXY
   * Enforces strict owner-only or Super-Admin RBAC before fetching the authenticated asset from Cloudinary.
   */
  app.get('/api/media/receipt', verifyFirebaseIdToken, async (req: AuthenticatedRequest, res) => {
    const cloud = getCloudinaryConfig();
    if (!cloud.isConfigured) {
      res.status(503).json({ error: 'Service médias non configuré.' });
      return;
    }

    const publicId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    const format = typeof req.query.fmt === 'string' ? req.query.fmt.trim().toLowerCase() : 'png';
    const match = publicId.match(PRIVATE_RECEIPT_ID_REGEX);

    if (!match || !['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(format)) {
      res.status(400).json({ error: 'Référence de justificatif invalide.' });
      return;
    }

    const ownerUid = match[1];
    const authUser = req.authUser!;
    if (authUser.uid !== ownerUid && !authUser.isSuperAdmin) {
      res.status(403).json({ error: 'Accès interdit : justificatif réservé au commerçant et au Super-Admin.' });
      return;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signCloudinaryParams(
      {
        format,
        public_id: publicId,
        timestamp,
        type: 'authenticated'
      },
      cloud.apiSecret
    );

    const downloadUrl =
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud.cloudName)}/image/download` +
      `?api_key=${encodeURIComponent(cloud.apiKey)}` +
      `&format=${encodeURIComponent(format)}` +
      `&public_id=${encodeURIComponent(publicId)}` +
      `&timestamp=${timestamp}` +
      `&type=authenticated` +
      `&signature=${signature}`;

    try {
      const upstream = await fetch(downloadUrl);
      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).json({ error: 'Justificatif introuvable ou inaccessible.' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || `image/${format === 'jpg' ? 'jpeg' : format}`;
      const arrayBuffer = await upstream.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.send(Buffer.from(arrayBuffer));
    } catch {
      res.status(502).json({ error: 'Impossible de charger le justificatif privé.' });
    }
  });

  /**
   * 4. SERVER-SIDE ORDER PRICE, QUANTITY, STOCK & ATOMIC CREATION (H2)
   * Recalculates authoritative prices, variant prices, delivery fees, and totals
   * inside an Admin SDK Firestore transaction creating both /orders and /orderTracking.
   */
  app.post('/api/orders/verify', express.json({ limit: '128kb' }), async (req: AuthenticatedRequest, res) => {
    const now = Date.now();
    pruneBurstCache(now);

    const ipKey = extractClientIpKey(req);
    const ipLimit = consumeRateLimit(ORDER_IP_RATE_BUCKETS, ipKey, 25, 60_000, now);
    if (!ipLimit.allowed) {
      res.setHeader('Retry-After', String(ipLimit.retryAfterSec));
      res.status(429).json({
        error: 'Trop de tentatives de commande. Patientez quelques instants avant de réessayer.',
        code: 'RATE_LIMITED'
      });
      return;
    }

    const { user: authUser, invalidToken, errorStatus } = await extractOptionalAuthUser(req);
    if (invalidToken) {
      res.status(errorStatus || 401).json({ error: 'Jeton d’authentification invalide.' });
      return;
    }

    const body = (req.body || {}) as Record<string, any>;
    const storeId = typeof body.storeId === 'string' ? body.storeId.trim() : '';
    const clientRequestId =
      typeof body.clientRequestId === 'string' && SAFE_ID_REGEX.test(body.clientRequestId.trim())
        ? body.clientRequestId.trim()
        : '';

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const burstPhone = String(body.customerInfo?.phone || '').replace(/\D/g, '');
    const itemsSig = rawItems
      .map((i) => `${i?.productId || ''}:${i?.variantId || ''}:${i?.quantity || 0}`)
      .sort()
      .join('|');
    const burstKey = `${storeId}:${burstPhone}:${itemsSig}`;
    const burstExpiry = RECENT_ORDER_BURSTS.get(burstKey);
    if (burstPhone && burstExpiry && burstExpiry > now && !clientRequestId) {
      res.status(409).json({
        error: 'Une commande identique vient déjà d’être soumise. Patientez quelques secondes avant de réessayer.'
      });
      return;
    }

    try {
      const db = getAdminFirestore();
      const result = await verifyAndCreateOrderWithTransaction({
        db,
        authUser,
        body,
        nowMs: now
      });

      if (!result.deduplicated && burstPhone) {
        RECENT_ORDER_BURSTS.set(burstKey, now + 10_000);
      }

      res.status(200).json(result);
    } catch (err) {
      sendRouteError(res, err, 'Erreur lors de la création sécurisée de la commande.');
    }
  });

  /**
   * 4b. SERVER-SIDE ATOMIC ORDER STATUS TRANSITION + STOCK + PRIVATE METRICS (H3 & H4)
   */
  app.post('/api/orders/transition', express.json({ limit: '32kb' }), verifyFirebaseIdToken, async (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    const { storeId, orderId, status, rejectionReason } = (req.body || {}) as {
      storeId?: string;
      orderId?: string;
      status?: OrderStatus;
      rejectionReason?: string;
    };

    if (!status) {
      res.status(400).json({ error: 'Nouveau statut requis.' });
      return;
    }

    try {
      const db = getAdminFirestore();
      const result = await transitionOrderStatusWithTransaction({
        db,
        authUser,
        storeId: typeof storeId === 'string' ? storeId.trim() : '',
        orderId: typeof orderId === 'string' ? orderId.trim() : '',
        newStatus: status,
        rejectionReason
      });
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 'Erreur lors de la mise à jour transactionnelle de la commande.');
    }
  });

  /**
   * 4c. SERVER-SIDE PRIVATE STORE METRICS INITIALIZATION (H3)
   */
  app.post('/api/stores/init-private-metrics', express.json({ limit: '16kb' }), verifyFirebaseIdToken, async (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    const { storeId } = (req.body || {}) as { storeId?: string };

    try {
      const db = getAdminFirestore();
      const metrics = await initStorePrivateMetricsWithTransaction({
        db,
        authUser,
        storeId: typeof storeId === 'string' ? storeId.trim() : ''
      });
      res.json({ ok: true, metrics });
    } catch (err) {
      sendRouteError(res, err, 'Erreur lors de l’initialisation des métriques privées.');
    }
  });

  /**
   * 5. SERVER-SIDE SUBSCRIPTION EXPIRATION & QUOTA EVALUATION
   * Computes authoritative trial/paid expiration using server UTC clock.
   */
  app.post('/api/subscriptions/evaluate', express.json({ limit: '32kb' }), async (req: AuthenticatedRequest, res) => {
    const { user: authUser, invalidToken, errorStatus } = await extractOptionalAuthUser(req);
    if (invalidToken) {
      res.status(errorStatus || 401).json({ error: 'Jeton d’authentification invalide.' });
      return;
    }

    const { storeId } = (req.body || {}) as { storeId?: string };
    const cleanStoreId = typeof storeId === 'string' ? storeId.trim() : '';
    if (!cleanStoreId || !SAFE_ID_REGEX.test(cleanStoreId)) {
      res.status(400).json({ error: 'Identifiant de boutique invalide.' });
      return;
    }

    try {
      const storeSnap = await getAdminFirestore().collection('stores').doc(cleanStoreId).get();
      if (!storeSnap.exists) {
        res.status(404).json({ error: 'Boutique introuvable.' });
        return;
      }
      const store = storeSnap.data() as Store;
      if (!store.isActive && (!authUser || (!authUser.isSuperAdmin && store.ownerId !== authUser.uid))) {
        res.status(404).json({ error: 'Boutique introuvable.' });
        return;
      }

      const nowMs = Date.now();
      const effective = resolveEffectiveSubscription(store.subscription, nowMs, store.createdAt);
      res.json({
        storeId: store.id,
        effective,
        serverNowIso: new Date(nowMs).toISOString()
      });
    } catch (err) {
      sendRouteError(res, err, 'Impossible d’évaluer l’abonnement.');
    }
  });

  /**
   * 6. SERVER-SIDE ATOMIC PAYMENT SUBMISSION & PERSISTENT REFERENCE ANTI-REPLAY (H5)
   */
  app.post('/api/payments/verify-submission', express.json({ limit: '64kb' }), verifyFirebaseIdToken, async (req: AuthenticatedRequest, res) => {
    if (!isSubscriptionPaymentsEnabledServer()) {
      res.status(403).json({
        error: PILOT_PAYMENTS_DISABLED_ERROR,
        code: 'PILOT_PAYMENTS_DISABLED'
      });
      return;
    }

    const authUser = req.authUser!;
    const body = (req.body || {}) as {
      storeId?: string;
      plan?: string;
      period?: string;
      amountXOF?: number;
      provider?: string;
      senderPhoneNumber?: string;
      transactionReference?: string;
      screenshotProofUrl?: string;
      recipientName?: string;
    };

    try {
      const db = getAdminFirestore();
      const result = await submitSubscriptionPaymentWithTransaction({
        db,
        authUser,
        body
      });
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 'Erreur lors de la soumission sécurisée du paiement.');
    }
  });

  /**
   * 7. SERVER-SIDE ATOMIC ADMIN AUTHORIZATION & PAYMENT APPROVAL / REJECTION (H5)
   * Strictly rejects non-Super-Admin callers and updates payment, paymentReferences lock & store subscription atomically.
   */
  app.post('/api/payments/verify-admin-action', express.json({ limit: '64kb' }), verifyFirebaseIdToken, async (req: AuthenticatedRequest, res) => {
    if (!isSubscriptionPaymentsEnabledServer()) {
      res.status(403).json({
        error: PILOT_PAYMENTS_DISABLED_ERROR,
        code: 'PILOT_PAYMENTS_DISABLED'
      });
      return;
    }

    const authUser = req.authUser!;
    const { paymentId, action, rejectionReason } = (req.body || {}) as {
      paymentId?: string;
      action?: 'approve' | 'reject';
      rejectionReason?: string;
    };

    try {
      const db = getAdminFirestore();
      const result = await processAdminPaymentActionWithTransaction({
        db,
        authUser,
        paymentId: typeof paymentId === 'string' ? paymentId.trim() : '',
        action: action as 'approve' | 'reject',
        rejectionReason
      });
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 'Erreur lors du traitement administratif du paiement.');
    }
  });

  /**
   * Export pure order transition check + optional live Firestore ownership & status verification
   */
  app.post('/api/orders/validate-transition', express.json({ limit: '16kb' }), verifyFirebaseIdToken, async (req: AuthenticatedRequest, res) => {
    const { fromStatus, toStatus, storeId, orderId } = (req.body || {}) as {
      fromStatus?: string;
      toStatus?: string;
      storeId?: string;
      orderId?: string;
    };

    if (storeId !== undefined || orderId !== undefined) {
      if (!storeId || !SAFE_ID_REGEX.test(storeId) || !orderId || !SAFE_ID_REGEX.test(orderId)) {
        res.status(400).json({ valid: false, error: 'Identifiants de boutique ou de commande invalides.' });
        return;
      }
      const authorized = await verifyStoreOwnershipOrAdmin(storeId, req.authUser!);
      if (!authorized) {
        res.status(403).json({ valid: false, error: 'Action interdite : cette boutique ne vous appartient pas.' });
        return;
      }
      try {
        const orderSnap = await getAdminFirestore()
          .collection('stores')
          .doc(storeId)
          .collection('orders')
          .doc(orderId)
          .get();
        if (!orderSnap.exists) {
          res.status(404).json({ valid: false, error: 'Commande introuvable dans Firestore.' });
          return;
        }
        const liveOrder = orderSnap.data() as { status: OrderStatus };
        if (fromStatus && liveOrder.status !== fromStatus) {
          res.status(409).json({
            valid: false,
            error: `Désynchronisation : le statut réel en base est "${liveOrder.status}".`
          });
          return;
        }
        const allowedLive = isValidOrderStatusTransition(liveOrder.status, toStatus as OrderStatus);
        if (!allowedLive) {
          res.status(400).json({
            valid: false,
            error: `Transition de statut interdite (${liveOrder.status} -> ${toStatus}).`
          });
          return;
        }
        res.json({ valid: true, liveStatus: liveOrder.status });
        return;
      } catch (err) {
        sendRouteError(res, err, 'Impossible de vérifier la transition.');
        return;
      }
    }

    const allowed = isValidOrderStatusTransition(fromStatus as OrderStatus, toStatus as OrderStatus);
    if (!allowed) {
      res.status(400).json({ valid: false, error: `Transition de statut interdite (${fromStatus} -> ${toStatus}).` });
      return;
    }
    res.json({ valid: true });
  });

  // Dynamic SEO endpoints matching canonical domain (no stale run.app pollution)
  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Allow: /boutique/',
        'Allow: /politique-confidentialite',
        'Allow: /suppression-donnees',
        'Disallow: /suivi/',
        'Disallow: /compte',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        `Sitemap: ${baseUrl}/sitemap.xml`
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = getBaseUrl(req);
    const xml = await buildDynamicSitemapForBaseUrl(req, baseUrl);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('application/xml; charset=utf-8').send(xml);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API introuvable.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const disableWs =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(sanitizeEnvValue(process.env.K_SERVICE)) ||
      PORT !== 3000;
    const vite = await createViteServer({
      plugins: disableWs
        ? [
            {
              name: 'ministore-disable-hmr-websocket',
              transform(code, id) {
                const cleanId = id.split('?')[0];
                if (
                  cleanId.endsWith('/vite/dist/client/client.mjs') ||
                  cleanId.endsWith('\\vite\\dist\\client\\client.mjs')
                ) {
                  const patched = code.replace(
                    /let wsTransport = createWebSocketModuleRunnerTransport\([\s\S]*?return \{[\s\S]*?send\(data\) \{[\s\S]*?\}\s*\};/,
                    `return {\n\t\tasync connect() {},\n\t\tasync disconnect() {},\n\t\tasync send() {}\n\t};`
                  );
                  if (patched !== code) {
                    return { code: patched, map: null };
                  }
                }
                return null;
              }
            }
          ]
        : [],
      server: {
        middlewareMode: true,
        ...(disableWs ? { hmr: false, ws: false } : {})
      },
      appType: 'spa'
    });
    const devIndexHtmlPath = path.resolve(import.meta.dirname, 'index.html');
    app.get(
      [
        '/',
        '/boutique/:slug',
        '/boutique/:slug/produit/:productId',
        '/suivi',
        '/suivi/:orderCode',
        '/compte',
        '/politique-confidentialite',
        '/suppression-donnees'
      ],
      async (req, res, next) => {
        try {
          const template = fs.readFileSync(devIndexHtmlPath, 'utf8');
          const seoMeta = await resolvePublicSeoMetaForRequest(req);
          const withMeta = injectSeoMetaIntoHtml(template, seoMeta);
          const transformed = await vite.transformIndexHtml(req.originalUrl, withMeta);
          res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.send(transformed);
        } catch (err) {
          next(err);
        }
      }
    );
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    const distIndexHtmlPath = path.join(distDir, 'index.html');
    let cachedDistIndexHtml: string | null = null;
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1y',
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'manifest.webmanifest' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base.startsWith('workbox-')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        }
      })
    );
    app.get('*', async (req, res) => {
      try {
        if (!cachedDistIndexHtml) {
          cachedDistIndexHtml = fs.readFileSync(distIndexHtmlPath, 'utf8');
        }
        const seoMeta = await resolvePublicSeoMetaForRequest(req);
        const html = injectSeoMetaIntoHtml(cachedDistIndexHtml, seoMeta);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(html);
      } catch {
        res.sendFile(distIndexHtmlPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MINISTORE Togo server listening on port ${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MINISTORE server:', err);
  process.exit(1);
});
