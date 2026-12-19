import {
  applicationDefault,
  getApp,
  getApps,
  initializeApp,
  type App,
  type AppOptions
} from 'firebase-admin/app';
import { getAuth, type Auth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import {
  assertNoProductionTargetInDevelopment,
  resolveServerEnvironmentConfig,
  type AppEnvironment,
  type ResolvedServerEnvironmentConfig
} from './envConfig.ts';

export interface FirebaseAdminConfig {
  environment: AppEnvironment;
  projectId: string;
  databaseId: string;
  isDefaultDatabase: boolean;
  configMatchesExpected: boolean;
}

export interface FirebaseAdminStatus {
  environment: AppEnvironment;
  initialized: boolean;
  credentialMode: 'adc';
  projectId: string;
  databaseId: string;
  isDefaultDatabase: boolean;
  configMatchesExpected: boolean;
  authReady: boolean;
  firestoreConfigured: boolean;
  initializationErrorCode: string | null;
  initializationErrorMessage: string | null;
}

export interface PublicAdminHealthReport {
  overallStatus: 'ok' | 'initialized_access_unverified' | 'degraded';
  checkedAtIso: string;
  environment: AppEnvironment;
  targetConfigured: boolean;
  isolationVerified: boolean;
  express: {
    status: 'ok';
    nodeEnv: string;
    uptimeSeconds: number;
  };
  firebaseAdmin: {
    initialized: boolean;
    credentialMode: 'adc';
    errorCode: string | null;
    message: string | null;
  };
  firebaseAuth: {
    ready: boolean;
    mechanism: 'firebase-admin:verifyIdToken';
    status: 'ready' | 'unavailable';
  };
  firestoreConfig: {
    configured: boolean;
    databaseMode: 'default' | 'named';
    matchesExpectedTarget: boolean;
  };
  firestoreAccess: {
    checked: boolean;
    accessible: boolean | null;
    status: FirestoreAccessProbeResult['status'];
    errorCode: string | null;
    detail: string;
  };
}

export interface FirestoreAccessProbeResult {
  checked: boolean;
  accessible: boolean | null;
  status:
    | 'accessible'
    | 'permission_denied'
    | 'adc_unavailable'
    | 'unavailable'
    | 'sdk_not_initialized'
    | 'skipped_shared_db_isolation_required';
  errorCode: string | null;
  detail: string;
}

export interface FirebaseAdminDeps {
  loadConfig?: () => FirebaseAdminConfig;
  getApps?: () => App[];
  getApp?: () => App;
  initializeApp?: (options: AppOptions) => App;
  applicationDefault?: AppOptions['credential'] extends infer C ? () => C : never;
  getAuth?: (app: App) => Auth;
  getFirestore?: (app: App, databaseId?: string) => Firestore;
  probeFirestoreDoc?: (db: Firestore) => Promise<void>;
}

interface InternalAdminState {
  initialized: boolean;
  app: App | null;
  auth: Auth | null;
  firestore: Firestore | null;
  config: FirebaseAdminConfig;
  errorCode: string | null;
  errorMessage: string | null;
}

export function loadFirebaseAdminConfig(
  resolved?: ResolvedServerEnvironmentConfig
): FirebaseAdminConfig {
  const cfg = resolved || resolveServerEnvironmentConfig();

  if (!cfg.projectId || !cfg.databaseId) {
    throw new Error('CONFIGURATION_INVALID: projectId ou databaseId manquant.');
  }

  assertNoProductionTargetInDevelopment(cfg.environment, cfg.projectId, cfg.databaseId);

  return {
    environment: cfg.environment,
    projectId: cfg.projectId,
    databaseId: cfg.databaseId,
    isDefaultDatabase: cfg.databaseId === '(default)',
    configMatchesExpected: cfg.configMatchesExpectedTarget
  };
}

export function sanitizeFirebaseAdminError(err: unknown): { code: string; message: string } {
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const lower = `${rawCode} ${rawMsg}`.toLowerCase();

  if (lower.includes('isolation_violation')) {
    return {
      code: 'ISOLATION_VIOLATION',
      message: 'Blocage de sécurité : cible non autorisée pour cet environnement.'
    };
  }

  if (
    lower.includes('could not load the default credentials') ||
    lower.includes('default credentials') ||
    lower.includes('applicationdefault') ||
    lower.includes('credential')
  ) {
    return {
      code: 'ADC_UNAVAILABLE',
      message: 'Application Default Credentials (ADC) indisponibles dans cet environnement.'
    };
  }

  if (
    lower.includes('permission_denied') ||
    lower.includes('permission-denied') ||
    lower.includes('missing or insufficient permissions') ||
    rawCode === '7'
  ) {
    return {
      code: 'PERMISSION_DENIED',
      message: 'Permissions IAM insuffisantes pour accéder à la ressource Firebase ciblée.'
    };
  }

  if (lower.includes('configuration_invalid') || lower.includes('invalid_argument') || lower.includes('reserved')) {
    return {
      code: 'CONFIG_INVALID',
      message: 'Configuration Firebase/Firestore invalide ou chemin de sonde non autorisé.'
    };
  }

  if (lower.includes('timeout') || lower.includes('network') || lower.includes('econn') || rawCode === '14') {
    return {
      code: 'BACKEND_UNREACHABLE',
      message: 'Service Firebase temporairement inaccessible.'
    };
  }

  return {
    code: 'ADMIN_INIT_FAILED',
    message: 'Initialisation ou appel Firebase Admin impossible dans l’état actuel.'
  };
}

export function createFirebaseAdminManager(deps: FirebaseAdminDeps = {}) {
  const _loadConfig = deps.loadConfig || (() => loadFirebaseAdminConfig());
  const _getApps = deps.getApps || getApps;
  const _getApp = deps.getApp || getApp;
  const _initializeApp = deps.initializeApp || initializeApp;
  const _applicationDefault = deps.applicationDefault || applicationDefault;
  const _getAuth = deps.getAuth || getAuth;
  // Compatibilité firebase-admin v14.5.1 : getFirestore(app) sans second argument pour '(default)'
  const _getFirestore =
    deps.getFirestore ||
    ((app: App, databaseId?: string) =>
      !databaseId || databaseId === '(default)' ? getFirestore(app) : getFirestore(app, databaseId));
  const _probeFirestoreDoc =
    deps.probeFirestoreDoc ||
    (async (db: Firestore) => {
      await db.collection('health_probe').doc('ping').get();
    });

  let cachedState: InternalAdminState | null = null;
  let productionProbeConsumed = false;

  function ensureInitialized(): InternalAdminState {
    if (cachedState) {
      return cachedState;
    }

    let config: FirebaseAdminConfig;
    try {
      config = _loadConfig();
      assertNoProductionTargetInDevelopment(config.environment, config.projectId, config.databaseId);
    } catch (err) {
      const sanitized = sanitizeFirebaseAdminError(err);
      cachedState = {
        initialized: false,
        app: null,
        auth: null,
        firestore: null,
        config: {
          environment: 'development',
          projectId: '',
          databaseId: '(default)',
          isDefaultDatabase: true,
          configMatchesExpected: false
        },
        errorCode: sanitized.code,
        errorMessage: sanitized.message
      };
      return cachedState;
    }

    if (!config.configMatchesExpected) {
      cachedState = {
        initialized: false,
        app: null,
        auth: null,
        firestore: null,
        config,
        errorCode: 'TARGET_PROJECT_MISMATCH',
        errorMessage: 'La cible Firebase ne correspond pas à l’environnement actif.'
      };
      return cachedState;
    }

    try {
      const existingApps = _getApps();
      const app =
        existingApps.length > 0
          ? _getApp()
          : _initializeApp({
              credential: _applicationDefault(),
              projectId: config.projectId
            });

      const auth = _getAuth(app);
      const dbArg = config.databaseId === '(default)' ? undefined : config.databaseId;
      const firestore = _getFirestore(app, dbArg);

      cachedState = {
        initialized: true,
        app,
        auth,
        firestore,
        config,
        errorCode: null,
        errorMessage: null
      };
      return cachedState;
    } catch (err) {
      const sanitized = sanitizeFirebaseAdminError(err);
      cachedState = {
        initialized: false,
        app: null,
        auth: null,
        firestore: null,
        config,
        errorCode: sanitized.code,
        errorMessage: sanitized.message
      };
      return cachedState;
    }
  }

  function getStatus(): FirebaseAdminStatus {
    const state = ensureInitialized();
    return {
      environment: state.config.environment,
      initialized: state.initialized,
      credentialMode: 'adc',
      projectId: state.config.projectId,
      databaseId: state.config.databaseId,
      isDefaultDatabase: state.config.isDefaultDatabase,
      configMatchesExpected: state.config.configMatchesExpected,
      authReady: Boolean(state.initialized && state.auth),
      firestoreConfigured: Boolean(
        state.config.projectId && state.config.databaseId && state.config.configMatchesExpected
      ),
      initializationErrorCode: state.errorCode,
      initializationErrorMessage: state.errorMessage
    };
  }

  function getAdminAuth(): Auth {
    const state = ensureInitialized();
    if (!state.initialized || !state.auth) {
      const err = new Error(state.errorMessage || 'Firebase Admin Auth non initialisé.');
      (err as Error & { adminCode?: string }).adminCode = state.errorCode || 'ADMIN_INIT_FAILED';
      throw err;
    }
    return state.auth;
  }

  function getAdminFirestore(): Firestore {
    const state = ensureInitialized();
    if (!state.initialized || !state.firestore) {
      const err = new Error(state.errorMessage || 'Firebase Admin Firestore non initialisé.');
      (err as Error & { adminCode?: string }).adminCode = state.errorCode || 'ADMIN_INIT_FAILED';
      throw err;
    }
    return state.firestore;
  }

  async function verifyIdToken(idToken: string): Promise<DecodedIdToken> {
    const auth = getAdminAuth();
    return auth.verifyIdToken(idToken, false);
  }

  async function probeFirestoreAccess(options?: {
    allowLiveProbe?: boolean;
  }): Promise<FirestoreAccessProbeResult> {
    const state = ensureInitialized();
    if (!state.initialized || !state.firestore) {
      return {
        checked: false,
        accessible: false,
        status: 'sdk_not_initialized',
        errorCode: state.errorCode || 'ADMIN_INIT_FAILED',
        detail: state.errorMessage || 'SDK Firebase Admin non initialisé.'
      };
    }

    // Désactivée par défaut : exige une autorisation explicite côté route sécurisée.
    const allowProbe = options?.allowLiveProbe === true;

    if (!allowProbe) {
      return {
        checked: false,
        accessible: null,
        status: 'skipped_shared_db_isolation_required',
        errorCode: null,
        detail:
          'Contrôle Firestore réel désactivé tant que la sonde explicite ENABLE_FIRESTORE_HEALTH_PROBE n’est pas activée.'
      };
    }

    if (state.config.environment === 'production') {
      if (productionProbeConsumed) {
        return {
          checked: false,
          accessible: null,
          status: 'skipped_shared_db_isolation_required',
          errorCode: null,
          detail:
            'Sonde de production déjà exécutée puis désactivée automatiquement après ce test.'
        };
      }
      // Verrouiller de façon synchrone avant tout await pour bloquer les rafales concurrentes.
      productionProbeConsumed = true;
    }

    try {
      await _probeFirestoreDoc(state.firestore);
      return {
        checked: true,
        accessible: true,
        status: 'accessible',
        errorCode: null,
        detail:
          state.config.environment === 'production'
            ? 'Accès Firestore en lecture seule confirmé (sonde désactivée automatiquement après test).'
            : 'Accès Firestore en lecture seule confirmé.'
      };
    } catch (err) {
      const sanitized = sanitizeFirebaseAdminError(err);
      const status =
        sanitized.code === 'PERMISSION_DENIED'
          ? 'permission_denied'
          : sanitized.code === 'ADC_UNAVAILABLE'
          ? 'adc_unavailable'
          : 'unavailable';

      return {
        checked: true,
        accessible: false,
        status,
        errorCode: sanitized.code,
        detail: sanitized.message
      };
    }
  }

  async function buildHealthReport(options?: {
    allowLiveProbe?: boolean;
  }): Promise<PublicAdminHealthReport> {
    const adminStatus = getStatus();
    const firestoreAccess = await probeFirestoreAccess({
      allowLiveProbe: options?.allowLiveProbe
    });

    const coreSdkReady =
      adminStatus.initialized &&
      adminStatus.authReady &&
      adminStatus.firestoreConfigured;

    const overallStatus: PublicAdminHealthReport['overallStatus'] =
      !coreSdkReady || firestoreAccess.accessible === false
        ? 'degraded'
        : firestoreAccess.accessible === true
        ? 'ok'
        : 'initialized_access_unverified';

    // Sécurité : aucune exposition publique de projectId, databaseId, email, UID ou détail IAM.
    return {
      overallStatus,
      checkedAtIso: new Date().toISOString(),
      environment: adminStatus.environment,
      targetConfigured: adminStatus.firestoreConfigured,
      isolationVerified: adminStatus.configMatchesExpected,
      express: {
        status: 'ok',
        nodeEnv: process.env.NODE_ENV || 'development',
        uptimeSeconds: Math.floor(process.uptime())
      },
      firebaseAdmin: {
        initialized: adminStatus.initialized,
        credentialMode: adminStatus.credentialMode,
        errorCode: adminStatus.initializationErrorCode,
        message: adminStatus.initialized
          ? 'SDK Firebase Admin initialisé via ADC.'
          : adminStatus.initializationErrorMessage
      },
      firebaseAuth: {
        ready: adminStatus.authReady,
        mechanism: 'firebase-admin:verifyIdToken',
        status: adminStatus.authReady ? 'ready' : 'unavailable'
      },
      firestoreConfig: {
        configured: adminStatus.firestoreConfigured,
        databaseMode: adminStatus.isDefaultDatabase ? 'default' : 'named',
        matchesExpectedTarget: adminStatus.configMatchesExpected
      },
      firestoreAccess: {
        checked: firestoreAccess.checked,
        accessible: firestoreAccess.accessible,
        status: firestoreAccess.status,
        errorCode: firestoreAccess.errorCode,
        detail: firestoreAccess.detail
      }
    };
  }

  return {
    ensureInitialized,
    getStatus,
    getAdminAuth,
    getAdminFirestore,
    verifyIdToken,
    probeFirestoreAccess,
    buildHealthReport
  };
}

const defaultFirebaseAdminManager = createFirebaseAdminManager();

export function getFirebaseAdminStatus(): FirebaseAdminStatus {
  return defaultFirebaseAdminManager.getStatus();
}

export function getAdminAuth(): Auth {
  return defaultFirebaseAdminManager.getAdminAuth();
}

export function getAdminFirestore(): Firestore {
  return defaultFirebaseAdminManager.getAdminFirestore();
}

export function verifyFirebaseIdTokenWithAdmin(idToken: string): Promise<DecodedIdToken> {
  return defaultFirebaseAdminManager.verifyIdToken(idToken);
}

export function probeFirestoreAccess(options?: {
  allowLiveProbe?: boolean;
}): Promise<FirestoreAccessProbeResult> {
  return defaultFirebaseAdminManager.probeFirestoreAccess(options);
}

export function buildAdminHealthReport(options?: {
  allowLiveProbe?: boolean;
}): Promise<PublicAdminHealthReport> {
  return defaultFirebaseAdminManager.buildHealthReport(options);
}
