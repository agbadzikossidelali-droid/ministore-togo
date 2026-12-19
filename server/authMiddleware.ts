import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { resolveServerEnvironmentConfig } from './envConfig.ts';
import {
  sanitizeFirebaseAdminError,
  verifyFirebaseIdTokenWithAdmin
} from './firebaseAdmin.ts';

/**
 * Évaluation Super-Admin côté serveur (sans jamais se baser sur un email vérifié) :
 * 1. Priorité absolue aux Custom Claims Firebase vérifiés (`admin === true` ou `role === 'admin'`).
 * 2. Liste d'UID explicite propre à l'environnement actif (`DEV_SUPER_ADMIN_UID` en dev uniquement ;
 *    jamais d'email vérifié, jamais d'UID prod en dev).
 */
export interface SuperAdminEvaluation {
  isSuperAdminByClaim: boolean;
  isSuperAdminByAllowedUid: boolean;
  isSuperAdmin: boolean;
  source: 'custom_claim' | 'env_uid_allowlist' | 'none';
}

export interface VerifiedRequestUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  claims: Record<string, unknown>;
  isSuperAdmin: boolean;
  superAdminSource: SuperAdminEvaluation['source'];
  idToken: string;
}

export interface AuthenticatedExpressRequest extends Request {
  user?: VerifiedRequestUser;
}

export type TokenVerifierFn = (idToken: string) => Promise<DecodedIdToken>;

export interface AuthMiddlewareOptions {
  verifyIdToken?: TokenVerifierFn;
  allowedSuperAdminUids?: string[];
  allowUidAllowlist?: boolean;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.trim()) {
    return null;
  }
  const match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match || !match[1]) {
    return null;
  }
  return match[1].trim() || null;
}

export function evaluateSuperAdminFromDecodedToken(
  decoded: DecodedIdToken,
  options?: { allowedSuperAdminUids?: string[]; allowUidAllowlist?: boolean }
): SuperAdminEvaluation {
  const claims = decoded as Record<string, unknown>;
  const isSuperAdminByClaim = claims.admin === true || claims.role === 'admin';

  // SÉCURITÉ : L'email vérifié n'est JAMAIS pris en compte pour attribuer des droits Super-Admin.
  const allowlist = options?.allowedSuperAdminUids || [];
  const isSuperAdminByAllowedUid =
    Boolean(options?.allowUidAllowlist) &&
    typeof decoded.uid === 'string' &&
    decoded.uid.trim().length > 0 &&
    allowlist.includes(decoded.uid.trim());

  if (isSuperAdminByClaim) {
    return {
      isSuperAdminByClaim: true,
      isSuperAdminByAllowedUid,
      isSuperAdmin: true,
      source: 'custom_claim'
    };
  }

  if (isSuperAdminByAllowedUid) {
    return {
      isSuperAdminByClaim: false,
      isSuperAdminByAllowedUid: true,
      isSuperAdmin: true,
      source: 'env_uid_allowlist'
    };
  }

  return {
    isSuperAdminByClaim: false,
    isSuperAdminByAllowedUid: false,
    isSuperAdmin: false,
    source: 'none'
  };
}

export function classifyTokenVerificationError(err: unknown): {
  httpStatus: 401 | 503;
  code:
    | 'AUTH_TOKEN_EXPIRED'
    | 'AUTH_TOKEN_REVOKED'
    | 'AUTH_TOKEN_INVALID'
    | 'AUTH_SERVICE_UNAVAILABLE';
  message: string;
} {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const adminCode =
    typeof err === 'object' && err !== null && 'adminCode' in err
      ? String((err as { adminCode?: unknown }).adminCode || '')
      : '';
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const lower = `${rawCode} ${rawMsg}`.toLowerCase();

  if (
    adminCode === 'ADMIN_INIT_FAILED' ||
    adminCode === 'ADC_UNAVAILABLE' ||
    adminCode === 'TARGET_PROJECT_MISMATCH' ||
    adminCode === 'CONFIG_INVALID' ||
    adminCode === 'ISOLATION_VIOLATION'
  ) {
    return {
      httpStatus: 503,
      code: 'AUTH_SERVICE_UNAVAILABLE',
      message: 'Service de vérification d’authentification temporairement indisponible.'
    };
  }

  if (rawCode === 'auth/id-token-expired' || lower.includes('token has expired') || lower.includes('id-token-expired')) {
    return {
      httpStatus: 401,
      code: 'AUTH_TOKEN_EXPIRED',
      message: 'Session expirée : veuillez vous reconnecter.'
    };
  }

  if (rawCode === 'auth/id-token-revoked' || lower.includes('revoked')) {
    return {
      httpStatus: 401,
      code: 'AUTH_TOKEN_REVOKED',
      message: 'Jeton révoqué : veuillez vous reconnecter.'
    };
  }

  if (
    rawCode.startsWith('auth/argument-error') ||
    rawCode.startsWith('auth/invalid-id-token') ||
    rawCode.startsWith('auth/user-disabled') ||
    rawCode.startsWith('auth/user-not-found') ||
    lower.includes('decoding firebase id token') ||
    lower.includes('firebase id token has incorrect') ||
    lower.includes('invalid') ||
    lower.includes('malformed') ||
    lower.includes('signature')
  ) {
    return {
      httpStatus: 401,
      code: 'AUTH_TOKEN_INVALID',
      message: 'Jeton Firebase invalide.'
    };
  }

  const sanitized = sanitizeFirebaseAdminError(err);
  if (
    sanitized.code === 'ADC_UNAVAILABLE' ||
    sanitized.code === 'BACKEND_UNREACHABLE' ||
    sanitized.code === 'ADMIN_INIT_FAILED' ||
    sanitized.code === 'CONFIG_INVALID' ||
    sanitized.code === 'ISOLATION_VIOLATION'
  ) {
    return {
      httpStatus: 503,
      code: 'AUTH_SERVICE_UNAVAILABLE',
      message: 'Impossible de vérifier le jeton pour le moment (erreur serveur).'
    };
  }

  return {
    httpStatus: 401,
    code: 'AUTH_TOKEN_INVALID',
    message: 'Jeton Firebase invalide ou rejeté.'
  };
}

export function createRequireFirebaseAuth(options: AuthMiddlewareOptions = {}) {
  const verifyFn = options.verifyIdToken || verifyFirebaseIdTokenWithAdmin;

  return async function requireFirebaseAuth(
    req: AuthenticatedExpressRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        error: 'Authentification Firebase requise (en-tête Authorization: Bearer manquant).',
        code: 'AUTH_TOKEN_MISSING'
      });
      return;
    }

    try {
      const decoded = await verifyFn(token);
      if (!decoded || typeof decoded.uid !== 'string' || !decoded.uid.trim()) {
        res.status(401).json({
          error: 'Identité Firebase invalide.',
          code: 'AUTH_TOKEN_INVALID'
        });
        return;
      }

      const allowedUids =
        options.allowedSuperAdminUids ??
        (() => {
          try {
            return resolveServerEnvironmentConfig().superAdminUidAllowlist;
          } catch {
            return [];
          }
        })();

      const superAdminEval = evaluateSuperAdminFromDecodedToken(decoded, {
        allowedSuperAdminUids: allowedUids,
        allowUidAllowlist: Boolean(options.allowUidAllowlist)
      });

      // Sécurité stricte : req.user provient exclusivement du jeton vérifié par Firebase Admin.
      req.user = {
        uid: decoded.uid,
        email: typeof decoded.email === 'string' ? decoded.email : '',
        emailVerified: decoded.email_verified === true,
        claims: { ...(decoded as Record<string, unknown>) },
        isSuperAdmin: superAdminEval.isSuperAdmin,
        superAdminSource: superAdminEval.source,
        idToken: token
      };

      next();
    } catch (err) {
      const classified = classifyTokenVerificationError(err);
      res.status(classified.httpStatus).json({
        error: classified.message,
        code: classified.code
      });
    }
  };
}

export function createRequireSuperAdmin(options?: { allowUidAllowlistFallback?: boolean }) {
  const allowUidFallback = Boolean(options?.allowUidAllowlistFallback);

  return function requireSuperAdmin(
    req: AuthenticatedExpressRequest,
    res: Response,
    next: NextFunction
  ): void {
    if (!req.user) {
      res.status(401).json({
        error: 'Authentification requise.',
        code: 'AUTH_TOKEN_MISSING'
      });
      return;
    }

    const hasClaim = req.user.claims.admin === true || req.user.claims.role === 'admin';
    const hasAllowedUid = allowUidFallback && req.user.isSuperAdmin;

    if (!hasClaim && !hasAllowedUid) {
      res.status(403).json({
        error: 'Accès refusé : privilèges Super-Admin vérifiés côté serveur requis.',
        code: 'FORBIDDEN_SUPER_ADMIN_REQUIRED'
      });
      return;
    }

    next();
  };
}

export const requireFirebaseAuth = createRequireFirebaseAuth();
export const requireSuperAdmin = createRequireSuperAdmin();
