import {
  getCloudinaryConfig,
  getQueryParam,
  PRIVATE_RECEIPT_ID_REGEX,
  sendJson,
  setApiSecurityHeaders,
  signCloudinaryParams,
  verifyFirebaseRequest,
  type VercelApiRequest,
  type VercelApiResponse
} from '../_lib/cloudinary';

export default async function handler(req: VercelApiRequest, res: VercelApiResponse): Promise<void> {
  setApiSecurityHeaders(res, 'private, no-store, max-age=0');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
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
    sendJson(res, 503, { error: 'Service médias non configuré.' });
    return;
  }

  const publicId = getQueryParam(req, 'id');
  const format = (getQueryParam(req, 'fmt') || 'png').toLowerCase();
  const match = publicId.match(PRIVATE_RECEIPT_ID_REGEX);

  if (!match || !['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(format)) {
    sendJson(res, 400, { error: 'Référence de justificatif invalide.' });
    return;
  }

  const ownerUid = match[1];
  const authUser = authOutcome.user;
  if (authUser.uid !== ownerUid && !authUser.isSuperAdmin) {
    sendJson(res, 403, {
      error: 'Accès interdit : justificatif réservé au commerçant et au Super-Admin.'
    });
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
      sendJson(res, upstream.status === 404 ? 404 : 502, {
        error: 'Justificatif introuvable ou inaccessible.'
      });
      return;
    }

    const contentType =
      upstream.headers.get('content-type') || `image/${format === 'jpg' ? 'jpeg' : format}`;
    const arrayBuffer = await upstream.arrayBuffer();
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.statusCode = 200;
    if (typeof res.send === 'function') {
      res.send(Buffer.from(arrayBuffer));
    } else {
      res.end(Buffer.from(arrayBuffer));
    }
  } catch {
    sendJson(res, 502, { error: 'Impossible de charger le justificatif privé.' });
  }
}
