import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  FacebookAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, setLogLevel } from 'firebase/firestore';
import {
  detectClientEnvironment,
  resolveClientFirebaseConfig,
  type ClientFirebaseConfig
} from './firebaseConfigResolver';

declare const __MINISTORE_BUILD_ENV__: string | undefined;
declare const __MINISTORE_PROD_CONFIG__: Partial<ClientFirebaseConfig> | null | undefined;

declare global {
  interface Window {
    __MINISTORE_ENV__?: string;
    __MINISTORE_FIREBASE_CONFIG__?: Partial<ClientFirebaseConfig> | null;
  }
}

export {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail
};

// Silence offline transition warnings from Firestore SDK
setLogLevel('silent');

const viteEnv =
  typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env
    ? (import.meta as { env: Record<string, string | undefined> }).env
    : {};

const detectedEnv = detectClientEnvironment({
  runtimeEnv: typeof window !== 'undefined' ? window.__MINISTORE_ENV__ : null,
  viteAppEnv: viteEnv.VITE_APP_ENV,
  buildEnv: typeof __MINISTORE_BUILD_ENV__ !== 'undefined' ? __MINISTORE_BUILD_ENV__ : null,
  hostname: typeof window !== 'undefined' ? window.location.hostname : null
});

const prodFallback =
  detectedEnv === 'production' && typeof __MINISTORE_PROD_CONFIG__ !== 'undefined'
    ? __MINISTORE_PROD_CONFIG__
    : null;

const resolvedFirebase = resolveClientFirebaseConfig({
  environment: detectedEnv,
  runtimeConfig: typeof window !== 'undefined' ? window.__MINISTORE_FIREBASE_CONFIG__ : null,
  viteEnv,
  prodFallbackConfig: prodFallback
});

export const clientFirebaseEnvironment = resolvedFirebase.environment;
export const isFirebaseConfiguredForEnv = resolvedFirebase.isConfigured;

// Initialize Firebase App strictly against active environment
export const firebaseApp = initializeApp(resolvedFirebase.config);

// Base (default) en DEVELOPMENT => getFirestore(app) sans second argument ; base nommée en PRODUCTION
export const db = resolvedFirebase.isDefaultDatabase
  ? getFirestore(firebaseApp)
  : getFirestore(firebaseApp, resolvedFirebase.config.firestoreDatabaseId);

// Initialize Firebase Authentication
export const auth = getAuth(firebaseApp);

// Google Auth Provider configured for popups
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({
  prompt: 'select_account'
});

// Facebook Auth Provider configured for popups
// CRITICAL: Never expose Facebook App Secret in client-side code.
// Facebook App ID and App Secret are configured securely in Firebase Console.
export const facebookAuthProvider = new FacebookAuthProvider();
facebookAuthProvider.addScope('email');
facebookAuthProvider.addScope('public_profile');
facebookAuthProvider.setCustomParameters({
  display: 'popup'
});

/**
 * Standard Error Operations conforming to Firebase Skill guidelines
 */
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function maskEmailForLog(email?: string | null): string | null | undefined {
  if (!email) return email;
  const atIdx = email.indexOf('@');
  if (atIdx <= 1) return '***';
  return `${email[0]}***${email.slice(atIdx)}`;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: clientFirebaseEnvironment === 'production'
        ? maskEmailForLog(auth.currentUser?.email)
        : auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: clientFirebaseEnvironment === 'production'
            ? maskEmailForLog(provider.email)
            : provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Validate Connection to Firestore on boot
 */
export async function testFirebaseConnection(): Promise<{ isConnected: boolean; message: string }> {
  if (!isFirebaseConfiguredForEnv) {
    return {
      isConnected: false,
      message: `Mode local (${clientFirebaseEnvironment}) : configuration Firebase requise`
    };
  }

  try {
    const timeoutPromise = new Promise<{ isConnected: boolean; message: string }>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout de test de connexion')), 3500)
    );
    const checkPromise = getDocFromServer(doc(db, 'test', 'connection')).then(() => ({
      isConnected: true,
      message: 'Connecté au Cloud Firestore'
    }));

    return await Promise.race([checkPromise, timeoutPromise]);
  } catch (error) {
    if (error instanceof Error && (error.message.includes('offline') || error.message.includes('Timeout'))) {
      console.warn('Mode hors-ligne / Cache local actif:', error.message);
      return { isConnected: false, message: 'Mode local / Cache actif' };
    }
    // A permission-denied or doc not found error indicates the server is reached and responding
    return { isConnected: true, message: 'Connecté au Cloud Firestore (Règles actives)' };
  }
}
