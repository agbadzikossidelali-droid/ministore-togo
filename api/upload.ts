import crypto from 'node:crypto';
import {
  ALLOWED_PUBLIC_IMAGE_FORMATS,
  consumeRateLimit,
  detectImageFormatFromMagicBytes,
  getCloudinaryConfig,
  getCloudinaryFolderPrefix,
  MAX_IMAGE_BYTES,
  readJsonBody,
  SAFE_ID_REGEX,
  sendJson,
  setApiSecurityHeaders,
  signCloudinaryParams,
  verifyFirebaseRequest,
  verifyStoreOwnershipOrAdmin,
  type VercelApiRequest,
  type VercelApiResponse
} from './_lib/cloudinary';

const UPLOAD_UID_RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();

function optimizePublicCloudinaryUrl(secureUrl: string): string {
  const marker = '/image/upload/';
  const idx = secureUrl.indexOf(marker);
  if (idx === -1) return secureUrl;
  const suffix = secureUrl.slice(idx + marker.length);
  if (suffix.startsWith('f_auto,q_auto/')) return secureUrl;
  return `${secureUrl.slice(0, idx + marker.length)}f_auto,q_auto/${suffix}`;
}

/**
 * Vercel Serverless Function: POST /api/upload
 * - Supports signed direct upload params ({ storeId, kind, fileSize })
 * - Supports server-side Cloudinary upload ({ storeId, kind, fileBase64 })
 * Requires server-side env vars: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
 */
export default async function handler(req: VercelApiRequest, res: VercelApiResponse): Promise<void> {
  setApiSecurityHeaders(res);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return;
  }

  const authOutcome = await verifyFirebaseRequest(req);
  if (!authOutcome.ok) {
    sendJson(res, authOutcome.status, { error: authOutcome.error, code: authOutcome.code });
    return;
  }

  const cloud = getCloudinaryConfig();
  if (!cloud.isConfigured) {
    sendJson(res, 503, {
      error:
        'Service médias Cloudinary non configuré (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).'
    });
    return;
  }

  const authUser = authOutcome.user;
  const uploadLimit = consumeRateLimit(UPLOAD_UID_RATE_BUCKETS, authUser.uid, 30, 60_000, Date.now());
  if (!uploadLimit.allowed) {
    res.setHeader('Retry-After', String(uploadLimit.retryAfterSec));
    sendJson(res, 429, {
      error: 'Trop de téléversements en peu de temps. Réessayez dans quelques instants.',
      code: 'RATE_LIMITED'
    });
    return;
  }

  const parsedBody = await readJsonBody<{
    storeId?: string;
    kind?: string;
    fileSize?: number;
    fileBase64?: string;
  }>(req, 8 * 1024 * 1024);

  if (!parsedBody.ok) {
    sendJson(res, parsedBody.status, { error: parsedBody.error });
    return;
  }

  const { storeId, kind, fileSize, fileBase64 } = parsedBody.data || {};
  if (!storeId || typeof storeId !== 'string' || !SAFE_ID_REGEX.test(storeId)) {
    sendJson(res, 400, { error: 'Identifiant de boutique invalide.' });
    return;
  }
  if (!kind || typeof kind !== 'string' || !['product', 'logo', 'banner'].includes(kind)) {
    sendJson(res, 400, { error: 'Type de média invalide (product, logo ou banner).' });
    return;
  }

  const authorized = await verifyStoreOwnershipOrAdmin(storeId, authUser);
  if (!authorized) {
    sendJson(res, 403, { error: 'Vous n’êtes pas autorisé à téléverser pour cette boutique.' });
    return;
  }

  const subFolder = kind === 'product' ? 'products' : 'branding';
  const folderPrefix = getCloudinaryFolderPrefix();
  const folder = `${folderPrefix}/public/${authUser.uid}/${storeId}/${subFolder}`;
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

  // Mode 1: Direct signed upload parameters (recommended for large images on mobile)
  if (!fileBase64) {
    if (fileSize !== undefined) {
      if (
        typeof fileSize !== 'number' ||
        !Number.isFinite(fileSize) ||
        fileSize <= 0 ||
        fileSize > MAX_IMAGE_BYTES
      ) {
        sendJson(res, 400, {
          error: 'La taille de l’image doit être comprise entre 1 octet et 5 Mo.'
        });
        return;
      }
    }

    sendJson(res, 200, {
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
    return;
  }

  // Mode 2: Server-side upload to Cloudinary from base64 Data URL
  if (typeof fileBase64 !== 'string') {
    sendJson(res, 400, { error: 'Contenu image invalide.' });
    return;
  }

  const rawBase64 = fileBase64.includes(',') ? fileBase64.split(',').pop() || '' : fileBase64;
  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length <= 0 || buffer.length > MAX_IMAGE_BYTES) {
    sendJson(res, 400, { error: 'La taille de l’image ne doit pas dépasser 5 Mo.' });
    return;
  }

  const detected = detectImageFormatFromMagicBytes(buffer);
  if (!detected) {
    sendJson(res, 400, {
      error: 'Format de fichier rejeté : utilisez une vraie image JPG, PNG, WEBP ou GIF.'
    });
    return;
  }

  try {
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: detected.mime }), `${publicId}.${detected.format}`);
    form.append('api_key', cloud.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('allowed_formats', ALLOWED_PUBLIC_IMAGE_FORMATS);
    form.append('folder', folder);
    form.append('public_id', publicId);
    form.append('type', 'upload');
    form.append('signature', signature);

    const cloudRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud.cloudName)}/image/upload`,
      {
        method: 'POST',
        body: form
      }
    );

    const cloudJson = (await cloudRes.json().catch(() => ({}))) as {
      secure_url?: string;
      public_id?: string;
      format?: string;
      error?: { message?: string };
    };

    if (!cloudRes.ok || !cloudJson.secure_url) {
      sendJson(res, 502, {
        error: cloudJson.error?.message || 'Échec de l’envoi de l’image vers Cloudinary.'
      });
      return;
    }

    const optimizedUrl = optimizePublicCloudinaryUrl(cloudJson.secure_url);
    sendJson(res, 200, {
      url: optimizedUrl,
      secureUrl: cloudJson.secure_url,
      publicId: cloudJson.public_id || `${folder}/${publicId}`,
      format: cloudJson.format || detected.format
    });
  } catch {
    sendJson(res, 502, { error: 'Erreur réseau lors de l’envoi vers Cloudinary.' });
  }
}
