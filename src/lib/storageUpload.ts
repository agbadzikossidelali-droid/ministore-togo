import {
  PILOT_PAYMENTS_DISABLED_MESSAGE,
  resolveSubscriptionPaymentsEnabled
} from '../config/paymentConfig';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif'
]);

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 Mo strictement aligné
const MAX_FALLBACK_DATAURL_BYTES = 250 * 1024; // 250 Ko max si fallback offline local

export interface PublicUploadOptions {
  storeId: string;
  kind: 'product' | 'logo' | 'banner';
  idToken: string;
  allowDataUrlFallback?: boolean;
}

export interface PrivateReceiptUploadOptions {
  storeId: string;
  idToken: string;
  paymentsEnabled?: boolean;
}

interface SignPublicResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  publicId: string;
  allowedFormats?: string;
  maxBytes?: number;
  type: 'upload';
}

function validateImageFile(file: File | Blob): string {
  const contentType = (file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
    throw new Error('Format de fichier non supporté. Utilisez uniquement JPG, PNG, WEBP ou GIF.');
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    throw new Error('La taille de l’image ne doit pas dépasser 5 Mo.');
  }
  return contentType;
}

/**
 * Injecte f_auto,q_auto dans l'URL Cloudinary publique pour accélérer le chargement au Togo.
 */
function optimizePublicCloudinaryUrl(secureUrl: string): string {
  const marker = '/image/upload/';
  const idx = secureUrl.indexOf(marker);
  if (idx === -1) return secureUrl;
  const suffix = secureUrl.slice(idx + marker.length);
  if (suffix.startsWith('f_auto,q_auto/')) return secureUrl;
  return `${secureUrl.slice(0, idx + marker.length)}f_auto,q_auto/${suffix}`;
}

/**
 * 1. Téléversement d'image PUBLIQUE (produits, logo, bannière) vers Cloudinary.
 * La signature d'upload est délivrée uniquement aux commerçants authentifiés via /api/uploads/sign-public.
 */
export async function uploadPublicImageToCloudinary(
  file: File | Blob,
  options: PublicUploadOptions
): Promise<string> {
  validateImageFile(file);

  if (!options.idToken) {
    throw new Error('Session Firebase requise pour téléverser une image.');
  }

  try {
    const signRes = await fetch('/api/uploads/sign-public', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.idToken}`
      },
      body: JSON.stringify({
        storeId: options.storeId,
        kind: options.kind,
        fileSize: file.size
      })
    });

    const contentType = (signRes.headers.get('content-type') || '').toLowerCase();
    const signData = contentType.includes('application/json')
      ? ((await signRes.json().catch(() => ({}))) as Partial<SignPublicResponse> & {
          error?: string;
        })
      : ({} as Partial<SignPublicResponse> & { error?: string });

    if (!signRes.ok || !signData.cloudName || !signData.signature || !signData.apiKey) {
      throw new Error(
        signData.error ||
          (signRes.status === 404
            ? 'Endpoint /api/uploads/sign-public introuvable sur le serveur.'
            : 'Service de médias Cloudinary indisponible.')
      );
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', signData.apiKey);
    formData.append('timestamp', String(signData.timestamp));
    if (signData.allowedFormats) {
      formData.append('allowed_formats', signData.allowedFormats);
    }
    formData.append('folder', signData.folder || '');
    formData.append('public_id', signData.publicId || '');
    formData.append('type', signData.type || 'upload');
    formData.append('signature', signData.signature);

    const cloudRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(signData.cloudName)}/image/upload`,
      {
        method: 'POST',
        body: formData
      }
    );

    const cloudJson = (await cloudRes.json().catch(() => ({}))) as {
      secure_url?: string;
      error?: { message?: string };
    };

    if (!cloudRes.ok || !cloudJson.secure_url) {
      throw new Error(cloudJson.error?.message || 'Échec de l’envoi vers Cloudinary.');
    }

    return optimizePublicCloudinaryUrl(cloudJson.secure_url);
  } catch (err) {
    if (!options.allowDataUrlFallback) {
      throw err instanceof Error
        ? err
        : new Error('Impossible de téléverser l’image pour le moment.');
    }
    if (file.size > MAX_FALLBACK_DATAURL_BYTES) {
      throw new Error(
        err instanceof Error
          ? `${err.message} (Et image > 250 Ko pour le mode hors-ligne.)`
          : 'Téléversement cloud indisponible et image > 250 Ko.'
      );
    }
    return convertBlobToDataUrl(file);
  }
}

/**
 * 2. Téléversement de justificatif de paiement PRIVÉ (Flooz / Mixx).
 * N'utilise JAMAIS d'upload public / unsigned et ne bascule jamais en Data URL publique :
 * passe par le proxy serveur authentifié qui stocke en type `authenticated` sur Cloudinary.
 */
export async function uploadPrivateReceiptToCloudinary(
  file: File | Blob,
  options: PrivateReceiptUploadOptions
): Promise<string> {
  if (!resolveSubscriptionPaymentsEnabled(options.paymentsEnabled)) {
    throw new Error(PILOT_PAYMENTS_DISABLED_MESSAGE);
  }
  validateImageFile(file);

  if (!options.idToken) {
    throw new Error('Session Firebase requise pour déposer un justificatif privé.');
  }

  const fileBase64 = await convertBlobToDataUrl(file);
  const resp = await fetch('/api/uploads/private-receipt', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.idToken}`
    },
    body: JSON.stringify({
      storeId: options.storeId,
      fileBase64
    })
  });

  const payload = (await resp.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!resp.ok || !payload.url) {
    throw new Error(
      payload.error ||
        'Impossible d’enregistrer le justificatif privé. Vous pouvez saisir la référence SMS exacte.'
    );
  }

  return payload.url;
}

export function isProtectedReceiptUrl(url: string): boolean {
  return url.startsWith('/api/media/receipt');
}

/**
 * Utility to convert file/blob into base64 Data URL
 */
export function convertBlobToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Erreur de conversion de fichier'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
