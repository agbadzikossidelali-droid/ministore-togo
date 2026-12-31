import crypto from 'node:crypto';
import {
  ALLOWED_PUBLIC_IMAGE_FORMATS,
  consumeRateLimit,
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
} from '../_lib/cloudinary';

const UPLOAD_UID_RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();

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
  }>(req, 64 * 1024);

  if (!parsedBody.ok) {
    sendJson(res, parsedBody.status, { error: parsedBody.error });
    return;
  }

  const { storeId, kind, fileSize } = parsedBody.data || {};
  if (!storeId || typeof storeId !== 'string' || !SAFE_ID_REGEX.test(storeId)) {
    sendJson(res, 400, { error: 'Identifiant de boutique invalide.' });
    return;
  }
  if (!kind || typeof kind !== 'string' || !['product', 'logo', 'banner'].includes(kind)) {
    sendJson(res, 400, { error: 'Type de média public invalide.' });
    return;
  }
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
}
