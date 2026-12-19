import type { Request, Response } from 'express';
import type { AppEnvironment } from './envConfig.ts';
import type { PublicAdminHealthReport } from './firebaseAdmin.ts';

export const MAX_PRODUCTION_PROBE_WINDOW_MS = 15 * 60 * 1000;

export interface AdminHealthAuthUser {
  uid: string;
  isSuperAdmin: boolean;
}

export interface AdminHealthRouteDeps {
  environment: AppEnvironment;
  isDefaultDatabase: boolean;
  configMatchesExpectedTarget: boolean;
  buildReport: (options?: { allowLiveProbe?: boolean }) => Promise<PublicAdminHealthReport>;
  getEnvFlag?: () => string | undefined;
  clearEnvFlag?: () => void;
  getEnvExpiresAt?: () => string | undefined;
  clearEnvExpiresAt?: () => void;
  nowMs?: () => number;
}

function isProductionProbeWindowActive(expiresAtRaw: string | undefined, currentNowMs: number): boolean {
  const clean = (expiresAtRaw || '').trim();
  if (!clean) return false;
  const expiresMs = Date.parse(clean);
  if (!Number.isFinite(expiresMs)) return false;
  const remainingMs = expiresMs - currentNowMs;
  return remainingMs > 0 && remainingMs <= MAX_PRODUCTION_PROBE_WINDOW_MS;
}

export function createAdminHealthRouteHandler(deps: AdminHealthRouteDeps) {
  let productionProbeClaimed = false;

  return async function handleAdminHealth(
    req: Request & { authUser?: AdminHealthAuthUser; user?: AdminHealthAuthUser },
    res: Response
  ): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');

    const authUser = req.authUser || req.user;
    if (!authUser) {
      res.status(401).json({
        error: 'Authentification Firebase requise.',
        code: 'AUTH_TOKEN_MISSING'
      });
      return;
    }

    if (!authUser.isSuperAdmin) {
      res.status(403).json({
        error: 'Accès refusé : autorisation Super-Admin requise.',
        code: 'FORBIDDEN_SUPER_ADMIN_REQUIRED'
      });
      return;
    }

    const probeParam = typeof req.query.probe === 'string' ? req.query.probe.trim() : '';
    const wantsProbe = probeParam === '1' || probeParam === 'true';
    const envFlag = (deps.getEnvFlag ? deps.getEnvFlag() : process.env.ENABLE_FIRESTORE_HEALTH_PROBE) || '';
    const envProbeEnabled = envFlag.trim().toLowerCase() === 'true';
    const currentNowMs = deps.nowMs ? deps.nowMs() : Date.now();
    const envExpiresAt = deps.getEnvExpiresAt
      ? deps.getEnvExpiresAt()
      : process.env.FIRESTORE_HEALTH_PROBE_EXPIRES_AT;
    const windowActive = isProductionProbeWindowActive(envExpiresAt, currentNowMs);

    // Désactivée par défaut :
    // - En DEV : uniquement si un Super-Admin authentifié passe explicitement ?probe=1
    // - En PROD : uniquement si Super-Admin + ?probe=1 + ENABLE_FIRESTORE_HEALTH_PROBE=true
    //   + fenêtre UTC explicite FIRESTORE_HEALTH_PROBE_EXPIRES_AT (<= 15 min) + non consommée.
    const allowLiveProbe =
      deps.environment === 'development'
        ? wantsProbe
        : wantsProbe && envProbeEnabled && windowActive && !productionProbeClaimed;

    // Verrouillage et nettoyage synchrones AVANT tout await pour éviter les accès concurrents.
    if (deps.environment === 'production' && allowLiveProbe) {
      productionProbeClaimed = true;
      if (deps.clearEnvFlag) {
        deps.clearEnvFlag();
      } else {
        delete process.env.ENABLE_FIRESTORE_HEALTH_PROBE;
      }
      if (deps.clearEnvExpiresAt) {
        deps.clearEnvExpiresAt();
      } else {
        delete process.env.FIRESTORE_HEALTH_PROBE_EXPIRES_AT;
      }
    }

    try {
      const report = await deps.buildReport({ allowLiveProbe });
      res.json(report);
    } catch {
      res.status(503).json({
        overallStatus: 'degraded',
        environment: deps.environment,
        targetConfigured: false,
        isolationVerified: deps.configMatchesExpectedTarget,
        express: {
          status: 'ok',
          nodeEnv: process.env.NODE_ENV || 'development',
          uptimeSeconds: Math.floor(process.uptime())
        },
        firebaseAdmin: {
          initialized: false,
          credentialMode: 'adc',
          errorCode: 'HEALTH_CHECK_ERROR',
          message: 'Impossible d’évaluer l’état Firebase Admin.'
        },
        firebaseAuth: {
          ready: false,
          mechanism: 'firebase-admin:verifyIdToken',
          status: 'unavailable'
        },
        firestoreConfig: {
          configured: false,
          databaseMode: deps.isDefaultDatabase ? 'default' : 'named',
          matchesExpectedTarget: deps.configMatchesExpectedTarget
        },
        firestoreAccess: {
          checked: false,
          accessible: false,
          status: 'unavailable',
          errorCode: 'HEALTH_CHECK_ERROR',
          detail: 'Contrôle interrompu.'
        }
      });
    }
  };
}
