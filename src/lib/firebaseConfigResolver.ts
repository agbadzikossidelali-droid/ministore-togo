export type ClientAppEnvironment = 'development' | 'production';

export const PROD_FIREBASE_PROJECT_ID = 'clean-summit-2bvhw';
export const PROD_FIRESTORE_DATABASE_ID =
  'ai-studio-ministoretogo-05bd2617-24e2-46c4-9839-b15c3d0a20f2';

export const DEV_FIREBASE_PROJECT_ID = 'ministore-togo-development';
export const DEV_FIRESTORE_DATABASE_ID = '(default)';

export interface ClientFirebaseConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
  authDomain: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

export interface ClientEnvResolutionResult {
  environment: ClientAppEnvironment;
  isConfigured: boolean;
  isDefaultDatabase: boolean;
  config: ClientFirebaseConfig;
}

export function detectClientEnvironment(params: {
  runtimeEnv?: string | null;
  viteAppEnv?: string | null;
  buildEnv?: string | null;
  hostname?: string | null;
}): ClientAppEnvironment {
  const runtimeEnv = (params.runtimeEnv || '').trim().toLowerCase();
  const viteAppEnv = (params.viteAppEnv || '').trim().toLowerCase();
  const buildEnv = (params.buildEnv || '').trim().toLowerCase();
  const hostname = (params.hostname || '').trim().toLowerCase();

  if (hostname.startsWith('ais-dev-')) {
    return 'development';
  }
  if (runtimeEnv === 'development' || viteAppEnv === 'development') {
    return 'development';
  }
  if (runtimeEnv === 'production') {
    return 'production';
  }
  if (buildEnv === 'development') {
    return 'development';
  }
  if (viteAppEnv === 'production' || buildEnv === 'production') {
    return 'production';
  }
  return 'development';
}

export function assertClientIsolation(
  environment: ClientAppEnvironment,
  projectId: string,
  databaseId: string
): void {
  if (environment !== 'development') return;

  if (projectId === PROD_FIREBASE_PROJECT_ID) {
    throw new Error(
      'ISOLATION_VIOLATION: Tentative d’accès au projet Firebase de PRODUCTION depuis DEVELOPMENT.'
    );
  }
  if (databaseId === PROD_FIRESTORE_DATABASE_ID) {
    throw new Error(
      'ISOLATION_VIOLATION: Tentative d’accès à la base Firestore de PRODUCTION depuis DEVELOPMENT.'
    );
  }
  if (projectId && projectId !== DEV_FIREBASE_PROJECT_ID) {
    throw new Error(
      `ISOLATION_VIOLATION: Projet Firebase non autorisé en DEVELOPMENT (${projectId}).`
    );
  }
}

function sanitizeConfigString(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/^["']+/, '')
    .replace(/["']+$/, '')
    .trim();
}

export function resolveClientFirebaseConfig(params: {
  environment: ClientAppEnvironment;
  runtimeConfig?: Partial<ClientFirebaseConfig> | null;
  viteEnv?: Record<string, string | undefined>;
  prodFallbackConfig?: Partial<ClientFirebaseConfig> | null;
}): ClientEnvResolutionResult {
  const { environment, runtimeConfig, viteEnv = {}, prodFallbackConfig } = params;

  if (environment === 'development') {
    const projectId =
      sanitizeConfigString(runtimeConfig?.projectId || viteEnv.VITE_FIREBASE_PROJECT_ID) ||
      DEV_FIREBASE_PROJECT_ID;
    const databaseId =
      sanitizeConfigString(
        runtimeConfig?.firestoreDatabaseId || viteEnv.VITE_FIREBASE_DATABASE_ID
      ) || DEV_FIRESTORE_DATABASE_ID;

    assertClientIsolation('development', projectId, databaseId);

    const apiKey = sanitizeConfigString(runtimeConfig?.apiKey || viteEnv.VITE_FIREBASE_API_KEY);
    const authDomain =
      sanitizeConfigString(runtimeConfig?.authDomain || viteEnv.VITE_FIREBASE_AUTH_DOMAIN) ||
      `${DEV_FIREBASE_PROJECT_ID}.firebaseapp.com`;
    const appId = sanitizeConfigString(runtimeConfig?.appId || viteEnv.VITE_FIREBASE_APP_ID);
    const storageBucket =
      sanitizeConfigString(runtimeConfig?.storageBucket || viteEnv.VITE_FIREBASE_STORAGE_BUCKET) ||
      `${DEV_FIREBASE_PROJECT_ID}.firebasestorage.app`;
    const messagingSenderId = sanitizeConfigString(
      runtimeConfig?.messagingSenderId || viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID
    );

    const isConfigured = Boolean(
      projectId === DEV_FIREBASE_PROJECT_ID &&
        apiKey &&
        !apiKey.startsWith('YOUR_') &&
        authDomain &&
        appId &&
        !appId.startsWith('YOUR_')
    );

    return {
      environment: 'development',
      isConfigured,
      isDefaultDatabase: databaseId === '(default)',
      config: {
        projectId,
        firestoreDatabaseId: databaseId,
        apiKey: isConfigured ? apiKey : 'dev-unconfigured-local-only',
        authDomain,
        appId: isConfigured ? appId : '1:0:web:dev-unconfigured',
        storageBucket,
        messagingSenderId
      }
    };
  }

  // PRODUCTION : utilise runtimeConfig -> VITE_FIREBASE_* -> prodFallbackConfig (firebase-applet-config.json intact)
  const viteHasFull = Boolean(
    viteEnv.VITE_FIREBASE_PROJECT_ID &&
      viteEnv.VITE_FIREBASE_API_KEY &&
      viteEnv.VITE_FIREBASE_APP_ID
  );

  const source: Partial<ClientFirebaseConfig> =
    runtimeConfig?.projectId && runtimeConfig?.apiKey
      ? runtimeConfig
      : viteHasFull
      ? {
          projectId: viteEnv.VITE_FIREBASE_PROJECT_ID,
          firestoreDatabaseId: viteEnv.VITE_FIREBASE_DATABASE_ID || '(default)',
          apiKey: viteEnv.VITE_FIREBASE_API_KEY,
          authDomain: viteEnv.VITE_FIREBASE_AUTH_DOMAIN,
          appId: viteEnv.VITE_FIREBASE_APP_ID,
          storageBucket: viteEnv.VITE_FIREBASE_STORAGE_BUCKET,
          messagingSenderId: viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID
        }
      : prodFallbackConfig || {};

  const projectId = String(source.projectId || '').trim();
  const databaseId = String(source.firestoreDatabaseId || '(default)').trim();
  const apiKey = String(source.apiKey || '').trim();
  const authDomain = String(source.authDomain || '').trim();
  const appId = String(source.appId || '').trim();

  const isConfigured = Boolean(projectId && apiKey && authDomain && appId);

  return {
    environment: 'production',
    isConfigured,
    isDefaultDatabase: databaseId === '(default)',
    config: {
      projectId,
      firestoreDatabaseId: databaseId,
      apiKey,
      authDomain,
      appId,
      storageBucket: source.storageBucket,
      messagingSenderId: source.messagingSenderId
    }
  };
}
