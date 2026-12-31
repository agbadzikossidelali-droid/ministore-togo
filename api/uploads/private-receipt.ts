import crypto from 'node:crypto';
import {
  consumeRateLimit,
  detectImageFormatFromMagicBytes,
  getCloudinaryConfig,
  getCloudinaryFolderPrefix,
  isSubscriptionPaymentsEnabledServer,
  MAX_IMAGE_BYTES,
  PILOT_PAYMENTS_DISABLED_ERROR,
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

const RECEIPT_UID_RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();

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

  if (!isSubscriptionPaymentsEnabledServer()) {
    sendJson(res, 403, {
      error: PILOT_PAYMENTS_DISABLED_ERROR,
      code: 'PILOT_PAYMENTS_DISABLED'
    });
    return;
  }

  const cloud = getCloudinaryConfig();
  if (!cloud.isConfigured) {
    sendJson(res, 503, {
      error: 'Service de justificatifs privés non configuré (variables Cloudinary serveur manquantes).'
    });
    return;
  }

  const authUser = authOutcome.user;
  const uploadLimit = consumeRateLimit(RECEIPT_UID_RATE_BUCKETS, authUser.uid, 15, 60_000, Date.now());
  if (!uploadLimit.allowed) {
    res.setHeader('Retry-After', String(uploadLimit.retryAfterSec));
    sendJson(res, 429, {
      error: 'Trop de justificatifs envoyés en peu de temps. Réessayez dans quelques instants.',
      code: 'RATE_LIMITED'
    });
    return;
  }

  const parsedBody = await readJsonBody<{
    storeId?: string;
    fileBase64?: string;
  }>(req, 8 * 1024 * 1024);

  if (!parsedBody.ok) {
    sendJson(res, parsedBody.status, { error: parsedBody.error });
    return;
  }

  const { storeId, fileBase64 } = parsedBody.data || {};
  if (!storeId || typeof storeId !== 'string' || !SAFE_ID_REGEX.test(storeId)) {
    sendJson(res, 400, { error: 'Identifiant de boutique invalide.' });
    return;
  }
  if (!fileBase64 || typeof fileBase64 !== 'string') {
    sendJson(res, 400, { error: 'Image justificative manquante.' });
    return;
  }

  const rawBase64 = fileBase64.includes(',') ? fileBase64.split(',').pop() || '' : fileBase64;
  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length <= 0 || buffer.length > MAX_IMAGE_BYTES) {
    sendJson(res, 400, { error: 'Le justificatif doit être inférieur ou égal à 5 Mo.' });
    return;
  }

  const detected = detectImageFormatFromMagicBytes(buffer);
  if (!detected) {
    sendJson(res, 400, {
      error: 'Fichier rejeté : utilisez une vraie image JPG, PNG, WEBP ou GIF.'
    });
    return;
  }

  const authorized = await verifyStoreOwnershipOrAdmin(storeId, authUser);
  if (!authorized) {
    sendJson(res, 403, { error: 'Accès refusé : cette boutique ne vous appartient pas.' });
    return;
  }

  const folderPrefix = getCloudinaryFolderPrefix();
  const assetName = `receipt_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  const fullPublicId = `${folderPrefix}/private/receipts/${authUser.uid}/${storeId}/${assetName}`;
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
      sendJson(res, 502, { error: 'Échec de sauvegarde sécurisée du justificatif.' });
      return;
    }

    const uploaded = (await uploadResp.json()) as { public_id?: string; format?: string };
    const storedPublicId = uploaded.public_id || fullPublicId;
    const storedFormat = uploaded.format || detected.format;

    const protectedUrl = `/api/media/receipt?id=${encodeURIComponent(storedPublicId)}&fmt=${encodeURIComponent(storedFormat)}`;
    sendJson(res, 200, { url: protectedUrl });
  } catch (err) {
    console.error('Private receipt upload error:', err);
    sendJson(res, 502, {
      error: 'Erreur réseau lors de l’enregistrement privé du justificatif.'
    });
  }
}
