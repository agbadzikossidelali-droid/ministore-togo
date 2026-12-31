import {
  getCloudinaryConfig,
  isSubscriptionPaymentsEnabledServer,
  sendJson,
  setApiSecurityHeaders,
  type VercelApiRequest,
  type VercelApiResponse
} from './_lib/cloudinary';

export default function handler(req: VercelApiRequest, res: VercelApiResponse): void {
  setApiSecurityHeaders(res);

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendJson(res, 405, { error: 'Méthode non autorisée.' });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    serverNowIso: new Date().toISOString(),
    cloudinaryConfigured: getCloudinaryConfig().isConfigured,
    subscriptionPaymentsEnabled: isSubscriptionPaymentsEnabledServer()
  });
}
