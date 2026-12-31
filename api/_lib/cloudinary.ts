import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  getApp,
  getApps,
  initializeApp,
  cert,
  type ServiceAccount
} from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export type VercelApiRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

export type VercelApiResponse = ServerResponse & {
  status: (code: number) => VercelApiResponse;
  json: (body: unknown) => VercelApiResponse;
  send: (body: unknown) => VercelApiResponse;
};

export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const PRIVATE_RECEIPT_ID_REGEX =
  /^(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)\/private\/receipts\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/[a-zA-Z0-9_-]+$/;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PUBLIC_IMAGE_FORMATS = 'jpg,jpeg,png,webp,gif';
export const PILOT_PAYMENTS_DISABLED_ERROR =
  'Les paiements d’abonnements sont temporairement désactivés pendant la phase pilote gratuite. Aucun transfert Mobile Money n’est requis.';

const JWT_SHAPE_REGEX = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const PRODUCTION_SUPER_ADMIN_UID = '0JjlGBQW4uMYViTzAdoPX4RI1Yi2';
const MAX_RATE_BUCKET_ENTRIES = 5000;

export interface VerifiedAuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isSuperAdmin: boolean;
  idToken: string;
}

interface FirebaseRuntimeConfig {
  environment: 'development' | 'production';
  projectId: string;
  databaseId: string;
  apiKey: string;
  superAdminUidAllowlist: string[];
}

export function sanitizeEnvValue(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/^["']+/, '')
    .replace(/["']+$/, '')
    .trim();
}

export function isSubscriptionPaymentsEnabledServer(): boolean {
  return sanitizeEnvValue(process.env.ENABLE_SUBSCRIPTION_PAYMENTS).toLowerCase() === 'true';
}

export function getCloudinaryConfig() {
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

export function getCloudinaryFolderPrefix(): string {
  const isDev = isExplicitDevelopment();
  const raw = sanitizeEnvValue(process.env.CLOUDINARY_FOLDER_PREFIX);
  const cleaned = raw.replace(/^\/+|\/+$/g, '');
  if (cleaned) return cleaned;
  return isDev ? 'ministore/dev' : 'ministore';
}

export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const sortedEntries = Object.entries(params)
    .filter(([, val]) => val !== undefined && val !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return crypto.createHash('sha1').update(`${sortedEntries}${apiSecret}`).digest('hex');
}

export function detectImageFormatFromMagicBytes(
  buf: Buffer
): { format: 'jpg' | 'png' | 'gif' | 'webp'; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { format: 'jpg', mime: 'image/jpeg' };
  }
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
  const gifHeader = buf.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return { format: 'gif', mime: 'image/gif' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { format: 'webp', mime: 'image/webp' };
  }
  return null;
}

export function setApiSecurityHeaders(res: VercelApiResponse, cacheControl = 'no-store'): void {
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

export function sendJson(res: VercelApiResponse, statusCode: number, body: unknown): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(body);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export function getQueryParam(req: VercelApiRequest, key: string): string {
  if (req.query && key in req.query) {
    const val = req.query[key];
    return Array.isArray(val) ? String(val[0] ?? '').trim() : String(val ?? '').trim();
  }
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return (url.searchParams.get(key) || '').trim();
  } catch {
    return '';
  }
}

export async function readJsonBody<T>(
  req: VercelApiRequest,
  maxBytes: number
): Promise<{ ok: true; data: T } | { ok: false; status: 400 | 413; error: string }> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        return { ok: false, status: 413, error: 'Requête trop volumineuse.' };
      }
      try {
        return { ok: true, data: JSON.parse(req.body) as T };
      } catch {
        return { ok: false, status: 400, error: 'Corps JSON invalide.' };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > maxBytes) {
        return { ok: false, status: 413, error: 'Requête trop volumineuse.' };
      }
      try {
        return { ok: true, data: JSON.parse(req.body.toString('utf8')) as T };
      } catch {
        return { ok: false, status: 400, error: 'Corps JSON invalide.' };
      }
    }
    return { ok: true, data: req.body as T };
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        settled = true;
        resolve({ ok: false, status: 413, error: 'Requête trop volumineuse.' });
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (total === 0) {
        resolve({ ok: true, data: {} as T });
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ ok: true, data: JSON.parse(text) as T });
      } catch {
        resolve({ ok: false, status: 400, error: 'Corps JSON invalide.' });
      }
    });

    req.on('error', () => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, status: 400, error: 'Impossible de lire le corps de la requête.' });
    });
  });
}

export function consumeRateLimit(
  buckets: Map<string, { count: number; resetAt: number }>,
  key: string,
  maxRequests: number,
  windowMs: number,
  now: number
): { allowed: boolean; retryAfterSec: number } {
  if (buckets.size > MAX_RATE_BUCKET_ENTRIES) {
    for (const [entryKey, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(entryKey);
      }
    }
  }
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (current.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000))
    };
  }
  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function isExplicitDevelopment(): boolean {
  const vercelEnv = sanitizeEnvValue(process.env.VERCEL_ENV).toLowerCase();
  if (vercelEnv === 'production') return false;
  const appEnv = sanitizeEnvValue(process.env.APP_ENV).toLowerCase();
  return appEnv === 'development';
}

function readBundledProdFirebaseConfig(): Partial<{
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
}> {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', 'firebase-applet-config.json')
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
          projectId?: string;
          firestoreDatabaseId?: string;
          apiKey?: string;
        };
        return parsed || {};
      }
    } catch {
      // Continuer vers les variables d'environnement si le fichier n'est pas lisible
    }
  }
  return {};
}

function resolveFirebaseRuntimeConfig(): FirebaseRuntimeConfig {
  const isDev = isExplicitDevelopment();
  if (isDev) {
    const devAdminUid = sanitizeEnvValue(process.env.DEV_SUPER_ADMIN_UID);
    return {
      environment: 'development',
      projectId: sanitizeEnvValue(process.env.DEV_FIREBASE_PROJECT_ID) || 'ministore-togo-development',
      databaseId: sanitizeEnvValue(process.env.DEV_FIREBASE_DATABASE_ID) || '(default)',
      apiKey:
        sanitizeEnvValue(process.env.DEV_FIREBASE_API_KEY) ||
        sanitizeEnvValue(process.env.VITE_FIREBASE_API_KEY),
      superAdminUidAllowlist: devAdminUid ? [devAdminUid] : []
    };
  }

  const fileCfg = readBundledProdFirebaseConfig();
  return {
    environment: 'production',
    projectId:
      sanitizeEnvValue(process.env.PROD_FIREBASE_PROJECT_ID) ||
      sanitizeEnvValue(process.env.FIREBASE_PROJECT_ID) ||
      sanitizeEnvValue(fileCfg.projectId),
    databaseId:
      sanitizeEnvValue(process.env.PROD_FIREBASE_DATABASE_ID) ||
      sanitizeEnvValue(process.env.FIREBASE_DATABASE_ID) ||
      sanitizeEnvValue(fileCfg.firestoreDatabaseId) ||
      '(default)',
    apiKey:
      sanitizeEnvValue(process.env.PROD_FIREBASE_API_KEY) ||
      sanitizeEnvValue(process.env.FIREBASE_API_KEY) ||
      sanitizeEnvValue(process.env.VITE_FIREBASE_API_KEY) ||
      sanitizeEnvValue(fileCfg.apiKey),
    superAdminUidAllowlist: [PRODUCTION_SUPER_ADMIN_UID]
  };
}

let cachedAdminFirestore: Firestore | null | undefined;
let cachedAdminInitialized: boolean | undefined;

function tryGetAdminApp(config: FirebaseRuntimeConfig): boolean {
  if (cachedAdminInitialized !== undefined) {
    return cachedAdminInitialized;
  }

  if (getApps().length > 0) {
    cachedAdminInitialized = true;
    return true;
  }

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!rawServiceAccount || !config.projectId) {
    cachedAdminInitialized = false;
    return false;
  }

  try {
    const parsed = JSON.parse(rawServiceAccount) as ServiceAccount;
    const app = initializeApp({
      credential: cert(parsed),
      projectId: config.projectId
    });
    cachedAdminFirestore =
      !config.databaseId || config.databaseId === '(default)'
        ? getFirestore(app)
        : getFirestore(app, config.databaseId);
    cachedAdminInitialized = true;
    return true;
  } catch {
    cachedAdminInitialized = false;
    return false;
  }
}

function getOptionalAdminFirestore(config: FirebaseRuntimeConfig): Firestore | null {
  if (!tryGetAdminApp(config)) return null;
  if (cachedAdminFirestore !== undefined) return cachedAdminFirestore;
  try {
    const app = getApp();
    cachedAdminFirestore =
      !config.databaseId || config.databaseId === '(default)'
        ? getFirestore(app)
        : getFirestore(app, config.databaseId);
    return cachedAdminFirestore;
  } catch {
    cachedAdminFirestore = null;
    return null;
  }
}

function parseCustomClaimsFromLookup(customAttributes?: string): Record<string, unknown> {
  if (!customAttributes || typeof customAttributes !== 'string') return {};
  try {
    const parsed = JSON.parse(customAttributes);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function evaluateSuperAdmin(
  uid: string,
  claims: Record<string, unknown>,
  allowlist: string[]
): boolean {
  if (claims.admin === true || claims.role === 'admin') {
    return true;
  }
  return allowlist.includes(uid);
}

function extractBearerToken(req: VercelApiRequest): string | null {
  const header = req.headers.authorization;
  const authValue = Array.isArray(header) ? header[0] || '' : header || '';
  const match = authValue.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) return null;
  return match[1].trim();
}

export async function verifyFirebaseRequest(
  req: VercelApiRequest
): Promise<
  | { ok: true; user: VerifiedAuthUser }
  | { ok: false; status: 401 | 503; error: string; code: string }
> {
  const idToken = extractBearerToken(req);
  if (!idToken) {
    return {
      ok: false,
      status: 401,
      error: 'Authentification Firebase requise.',
      code: 'AUTH_TOKEN_MISSING'
    };
  }
  if (!JWT_SHAPE_REGEX.test(idToken)) {
    return {
      ok: false,
      status: 401,
      error: 'Jeton Firebase invalide ou malformé.',
      code: 'AUTH_TOKEN_INVALID'
    };
  }

  const config = resolveFirebaseRuntimeConfig();

  // 1. Vérification prioritaire via Firebase Admin SDK si FIREBASE_SERVICE_ACCOUNT_KEY est fourni
  if (tryGetAdminApp(config)) {
    try {
      const decoded: DecodedIdToken = await getAuth(getApp()).verifyIdToken(idToken, false);
      if (!decoded || typeof decoded.uid !== 'string' || !decoded.uid.trim()) {
        return {
          ok: false,
          status: 401,
          error: 'Identité Firebase invalide.',
          code: 'AUTH_TOKEN_INVALID'
        };
      }

      let isSuperAdmin = evaluateSuperAdmin(
        decoded.uid,
        decoded as unknown as Record<string, unknown>,
        config.superAdminUidAllowlist
      );
      if (!isSuperAdmin) {
        try {
          const db = getOptionalAdminFirestore(config);
          if (db) {
            const adminSnap = await db.collection('admins').doc(decoded.uid).get();
            if (adminSnap.exists) {
              isSuperAdmin = true;
            }
          }
        } catch {
          // Ignorer si la lecture /admins échoue
        }
      }

      return {
        ok: true,
        user: {
          uid: decoded.uid,
          email: typeof decoded.email === 'string' ? decoded.email : '',
          emailVerified: decoded.email_verified === true,
          isSuperAdmin,
          idToken
        }
      };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code.startsWith('auth/')) {
        return {
          ok: false,
          status: 401,
          error: 'Jeton Firebase invalide ou expiré.',
          code: 'AUTH_TOKEN_INVALID'
        };
      }
      // Autre erreur Admin : bascule vers Identity Toolkit ci-dessous
    }
  }

  // 2. Vérification officielle via Firebase Identity Toolkit (adapté à Vercel sans service account)
  if (!config.apiKey) {
    return {
      ok: false,
      status: 503,
      error: 'Service de vérification Firebase indisponible dans cet environnement.',
      code: 'AUTH_SERVICE_UNAVAILABLE'
    };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(config.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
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

    const claims = parseCustomClaimsFromLookup(user.customAttributes);
    return {
      ok: true,
      user: {
        uid: user.localId,
        email: user.email || '',
        emailVerified: Boolean(user.emailVerified),
        isSuperAdmin: evaluateSuperAdmin(user.localId, claims, config.superAdminUidAllowlist),
        idToken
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

export async function verifyStoreOwnershipOrAdmin(
  storeId: string,
  authUser: VerifiedAuthUser
): Promise<boolean> {
  if (authUser.isSuperAdmin) return true;
  if (!SAFE_ID_REGEX.test(storeId)) return false;

  const config = resolveFirebaseRuntimeConfig();

  // 1. Si Firebase Admin Firestore est disponible
  const adminDb = getOptionalAdminFirestore(config);
  if (adminDb) {
    try {
      const storeSnap = await adminDb.collection('stores').doc(storeId).get();
      if (!storeSnap.exists) return false;
      const storeDoc = storeSnap.data() as { ownerId?: unknown } | undefined;
      return Boolean(storeDoc && storeDoc.ownerId === authUser.uid);
    } catch {
      return false;
    }
  }

  // 2. Sinon, lecture Firestore REST avec le jeton Firebase vérifié du commerçant (respecte firestore.rules)
  if (!config.projectId || !config.databaseId) return false;
  try {
    const url =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}` +
      `/databases/${encodeURIComponent(config.databaseId)}` +
      `/documents/stores/${encodeURIComponent(storeId)}`;
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${authUser.idToken}`
      }
    });
    if (!resp.ok) return false;
    const doc = (await resp.json()) as {
      fields?: {
        ownerId?: { stringValue?: string };
      };
    };
    const ownerId = doc.fields?.ownerId?.stringValue;
    return typeof ownerId === 'string' && ownerId === authUser.uid;
  } catch {
    return false;
  }
}
