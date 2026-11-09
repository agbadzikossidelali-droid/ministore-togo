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
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail
};

// Silence offline transition warnings from Firestore SDK
setLogLevel('silent');

// Initialize Firebase App
export const firebaseApp = initializeApp(firebaseConfig);

// Initialize Cloud Firestore with the configured Database ID
// CRITICAL: The app requires the explicit database ID per Skill guidelines
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

// Initialize Firebase Authentication
export const auth = getAuth(firebaseApp);

// Initialize Firebase Storage
export const storage = getStorage(firebaseApp);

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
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
