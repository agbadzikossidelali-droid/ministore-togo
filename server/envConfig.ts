import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

export type AppEnvironment = 'development' | 'production';

export const PRODUCTION_FIREBASE_PROJECT_ID = 'clean-summit-2bvhw';
export const PRODUCTION_FIRESTORE_DATABASE_ID =
  'ai-studio-ministoretogo-05bd2617-24e2-46c4-9839-b15c3d0a20f2';
export const PRODUCTION_SUPER_ADMIN_UID = '0JjlGBQW4uMYViTzAdoPX4RI1Yi2';

export const DEVELOPMENT_FIREBASE_PROJECT_ID = 'ministore-togo-development';
export const DEVELOPMENT_FIRESTORE_DATABASE_ID = '(default)';

export function sanitizeEnvValue(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/^["']+/, '')
    .replace(/["']+$/, '')
    .trim();
}

export function loadEnvironmentDotenvFiles(rootDir: string = process.cwd()): void {
  const baseEnvPath = path.resolve(rootDir, '.env');
  if (fs.existsSync(baseEnvPath)) {
    dotenv.config({ path: baseEnvPath });
  }

  const kService = (process.env.K_SERVICE || '').trim();
  const explicitAppEnv = (process.env.APP_ENV || '').trim().toLowerCase();
  const isProdTarget = kService.startsWith('ais-pre-') || explicitAppEnv === 'production';

  if (!isProdTarget) {
    for (const fileName of ['.env.development', '.env.development.local']) {
      const candidatePath = path.resolve(rootDir, fileName);
      if (fs.existsSync(candidatePath)) {
        dotenv.config({ path: candidatePath });
      }
    }
  }
}

export interface PublicFirebaseClientConfig {
  environment: AppEnvironment;
  configured: boolean;
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
  authDomain: string;
  appId: string;
  storageBucket: string;
  messagingSenderId: string;
}

export interface ResolvedServerEnvironmentConfig {
  environment: AppEnvironment;
  projectId: string;
  databaseId: string;
  isDefaultDatabase: boolean;
  configMatchesExpectedTarget: boolean;
  cloudinaryFolderPrefix: string;
  superAdminUidAllowlist: string[];
  publicClientConfig: PublicFirebaseClientConfig;
}

export function resolveAppEnvironment(env: NodeJS.ProcessEnv = process.env): AppEnvironment {
  const explicit = (env.APP_ENV || '').trim().toLowerCase();
  const kService = (env.K_SERVICE || '').trim();

  if (kService.startsWith('ais-dev-')) {
    if (explicit === 'production') {
      throw new Error(
        'ISOLATION_VIOLATION: Un service Cloud Run ais-dev-* ne peut jamais démarrer avec APP_ENV=production.'
      );
    }
    return 'development';
  }

  if (kService.startsWith('ais-pre-')) {
    if (explicit === 'development') {
      throw new Error(
        'ISOLATION_VIOLATION: Un service Cloud Run ais-pre-* ne peut jamais démarrer avec APP_ENV=development.'
      );
    }
    return 'production';
  }

  if (explicit === 'development') return 'development';
  if (explicit === 'production') return 'production';

  // Fail-safe: sans APP_ENV=production explicite ni K_SERVICE=ais-pre-*,
  // ne jamais basculer silencieusement sur la base de PRODUCTION (même si NODE_ENV=production).
  return 'development';
}

export function assertNoProductionTargetInDevelopment(
  environment: AppEnvironment,
  projectId: string,
  databaseId: string
): void {
  if (environment !== 'development') return;

  if (projectId === PRODUCTION_FIREBASE_PROJECT_ID) {
    throw new Error(
      'ISOLATION_VIOLATION: Accès au projet Firebase de PRODUCTION strictement interdit en mode DEVELOPMENT.'
    );
  }
  if (databaseId === PRODUCTION_FIRESTORE_DATABASE_ID) {
    throw new Error(
      'ISOLATION_VIOLATION: Accès à la base Firestore de PRODUCTION strictement interdit en mode DEVELOPMENT.'
    );
  }
  if (projectId !== DEVELOPMENT_FIREBASE_PROJECT_ID) {
    throw new Error(
      `ISOLATION_VIOLATION: Projet Firebase non autorisé en mode DEVELOPMENT (${projectId}).`
    );
  }
}

function loadProductionConfigFromFile(configPath: string) {
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Partial<PublicFirebaseClientConfig>;
  return {
    projectId: String(raw.projectId || '').trim(),
    firestoreDatabaseId: String(raw.firestoreDatabaseId || '').trim(),
    apiKey: String(raw.apiKey || '').trim(),
    authDomain: String(raw.authDomain || '').trim(),
    appId: String(raw.appId || '').trim(),
    storageBucket: String(raw.storageBucket || '').trim(),
    messagingSenderId: String(raw.messagingSenderId || '').trim()
  };
}

export function resolveServerEnvironmentConfig(options?: {
  env?: NodeJS.ProcessEnv;
  prodConfigPath?: string;
}): ResolvedServerEnvironmentConfig {
  const env = options?.env || process.env;
  const environment = resolveAppEnvironment(env);

  if (environment === 'development') {
    const projectId =
      sanitizeEnvValue(env.DEV_FIREBASE_PROJECT_ID) || DEVELOPMENT_FIREBASE_PROJECT_ID;
    const databaseId =
      sanitizeEnvValue(env.DEV_FIREBASE_DATABASE_ID) || DEVELOPMENT_FIRESTORE_DATABASE_ID;

    assertNoProductionTargetInDevelopment(environment, projectId, databaseId);

    const apiKey = sanitizeEnvValue(env.DEV_FIREBASE_API_KEY);
    const authDomain =
      sanitizeEnvValue(env.DEV_FIREBASE_AUTH_DOMAIN) || `${projectId}.firebaseapp.com`;
    const appId = sanitizeEnvValue(env.DEV_FIREBASE_APP_ID);
    const storageBucket =
      sanitizeEnvValue(env.DEV_FIREBASE_STORAGE_BUCKET) || `${projectId}.firebasestorage.app`;
    const messagingSenderId = sanitizeEnvValue(env.DEV_FIREBASE_MESSAGING_SENDER_ID);

    const devAdminUid = sanitizeEnvValue(env.DEV_SUPER_ADMIN_UID);
    const prefix = (sanitizeEnvValue(env.CLOUDINARY_FOLDER_PREFIX) || 'ministore/dev')
      .replace(/^\/+|\/+$/g, '');

    return {
      environment: 'development',
      projectId,
      databaseId,
      isDefaultDatabase: databaseId === '(default)',
      configMatchesExpectedTarget:
        projectId === DEVELOPMENT_FIREBASE_PROJECT_ID && databaseId === '(default)',
      cloudinaryFolderPrefix: prefix || 'ministore/dev',
      superAdminUidAllowlist: devAdminUid ? [devAdminUid] : [],
      publicClientConfig: {
        environment: 'development',
        configured: Boolean(projectId && apiKey && authDomain && appId),
        projectId,
        firestoreDatabaseId: databaseId,
        apiKey,
        authDomain,
        appId,
        storageBucket,
        messagingSenderId
      }
    };
  }

  // PRODUCTION : conserve firebase-applet-config.json sans modification
  const prodConfigPath =
    options?.prodConfigPath ||
    path.resolve(import.meta.dirname, '..', 'firebase-applet-config.json');
  const fileConfig = loadProductionConfigFromFile(prodConfigPath);

  const projectId = (env.PROD_FIREBASE_PROJECT_ID || fileConfig.projectId).trim();
  const databaseId = (env.PROD_FIREBASE_DATABASE_ID || fileConfig.firestoreDatabaseId).trim();
  const apiKey = (env.PROD_FIREBASE_API_KEY || fileConfig.apiKey).trim();
  const authDomain = (env.PROD_FIREBASE_AUTH_DOMAIN || fileConfig.authDomain).trim();
  const appId = (env.PROD_FIREBASE_APP_ID || fileConfig.appId).trim();
  const storageBucket = (env.PROD_FIREBASE_STORAGE_BUCKET || fileConfig.storageBucket).trim();
  const messagingSenderId = (
    env.PROD_FIREBASE_MESSAGING_SENDER_ID || fileConfig.messagingSenderId
  ).trim();

  if (!projectId || !databaseId) {
    throw new Error('CONFIGURATION_INVALID: Configuration Firebase de production incomplète.');
  }

  const prefix = (env.CLOUDINARY_FOLDER_PREFIX || 'ministore')
    .trim()
    .replace(/^\/+|\/+$/g, '');

  return {
    environment: 'production',
    projectId,
    databaseId,
    isDefaultDatabase: databaseId === '(default)',
    configMatchesExpectedTarget:
      projectId === PRODUCTION_FIREBASE_PROJECT_ID &&
      databaseId === PRODUCTION_FIRESTORE_DATABASE_ID,
    cloudinaryFolderPrefix: prefix || 'ministore',
    superAdminUidAllowlist: [PRODUCTION_SUPER_ADMIN_UID],
    publicClientConfig: {
      environment: 'production',
      configured: Boolean(projectId && databaseId && apiKey && authDomain && appId),
      projectId,
      firestoreDatabaseId: databaseId,
      apiKey,
      authDomain,
      appId,
      storageBucket,
      messagingSenderId
    }
  };
}
