import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser
} from 'firebase/auth';
import { auth, googleAuthProvider, facebookAuthProvider, testFirebaseConnection, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, sendPasswordResetEmail } from '../lib/firebase';
import {
  checkAdminRecordInFirestore,
  getUserProfileFromFirestore,
  syncUserProfileToFirestore
} from '../lib/firestoreService';
import { deriveVerifiedAuthSecurityFlags } from '../lib/authSecurity';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  currentUser: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  isAdmin: boolean;
  isMerchant: boolean;
  isFirebaseConnected: boolean;
  connectionStatusText: string;
  authLoading: boolean;
  authProfileError: string | null;
  retryProfileSync: () => Promise<void>;
  // Modal state
  isAuthModalOpen: boolean;
  authModalMode: 'login' | 'register';
  authModalRole: UserRole;
  openAuthModal: (mode?: 'login' | 'register', defaultRole?: UserRole) => void;
  closeAuthModal: () => void;
  // Auth methods
  loginAs: (role: UserRole, customEmail?: string) => void;
  loginWithGoogle: (targetRole?: UserRole) => Promise<UserProfile>;
  loginWithFacebook: (targetRole?: UserRole) => Promise<UserProfile>;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile>;
  registerWithEmail: (email: string, password: string, name?: string, role?: UserRole) => Promise<UserProfile>;
  resetPassword: (email: string) => Promise<void>;
  updateUserProfile: (updates: { displayName: string; phoneNumber?: string }) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AUTH_STORAGE_KEY = 'ministore_auth_user_v1';
const PENDING_ROLE_STORAGE_PREFIX = 'ministore_pending_role_';

function savePendingSignupRole(email: string | null | undefined, role: UserRole) {
  if (!email || typeof sessionStorage === 'undefined') return;
  if (role !== 'merchant' && role !== 'customer') return;
  try {
    sessionStorage.setItem(`${PENDING_ROLE_STORAGE_PREFIX}${email.trim().toLowerCase()}`, role);
  } catch {
    // Ignore storage quota errors
  }
}

function readPendingSignupRole(email: string | null | undefined): 'merchant' | 'customer' | null {
  if (!email || typeof sessionStorage === 'undefined') return null;
  try {
    const val = sessionStorage.getItem(`${PENDING_ROLE_STORAGE_PREFIX}${email.trim().toLowerCase()}`);
    return val === 'merchant' || val === 'customer' ? val : null;
  } catch {
    return null;
  }
}

function clearPendingSignupRole(email: string | null | undefined) {
  if (!email || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(`${PENDING_ROLE_STORAGE_PREFIX}${email.trim().toLowerCase()}`);
  } catch {
    // Ignore storage quota errors
  }
}

async function syncProfileWithRetry(
  profile: UserProfile,
  options: { isUpdate: boolean; isAdmin: boolean }
): Promise<void> {
  try {
    await syncUserProfileToFirestore(profile, options);
  } catch (firstErr) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    try {
      await syncUserProfileToFirestore(profile, options);
    } catch {
      throw firstErr;
    }
  }
}

/**
 * Vérifie les privilèges Super-Admin uniquement via :
 * 1) Custom Claim Firebase signé (`admin === true` ou `role === 'admin'`), ou
 * 2) Document `/admins/{uid}` autorisé côté Firestore.
 * SÉCURITÉ : Une adresse email vérifiée ne confère JAMAIS les droits Super-Admin.
 */
async function resolveServerAdminStatus(fbUser: FirebaseUser | null): Promise<boolean> {
  if (!fbUser) return false;
  try {
    const tokenResult = await fbUser.getIdTokenResult();
    if (tokenResult.claims?.admin === true || tokenResult.claims?.role === 'admin') {
      return true;
    }
  } catch {
    // Ignorer et vérifier le registre /admins/{uid}
  }
  return checkAdminRecordInFirestore(fbUser.uid);
}

const DEMO_USERS: Record<UserRole, UserProfile> = {
  merchant: {
    uid: 'merchant_delali',
    email: 'agbadzikossidelali@gmail.com',
    displayName: 'Délali Agbadzi (Commerçante)',
    phoneNumber: '+228 97 96 51 38',
    photoURL: '/assets/ministore-logo.png',
    role: 'merchant',
    ownedStoreIds: ['store_lome_glamour'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  admin: {
    uid: 'admin_sys',
    email: 'agbadzikossidelali@gmail.com',
    displayName: 'Délali Agbadzi (Super-Admin MINISTORE)',
    phoneNumber: '+228 97 96 51 38',
    photoURL: '/assets/ministore-logo.png',
    role: 'admin',
    ownedStoreIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  customer: {
    uid: 'customer_ablavi',
    email: 'ablavi.mensah@gmail.com',
    displayName: 'Ablavi Mensah (Acheteuse)',
    phoneNumber: '+228 90 45 67 89',
    photoURL: '/assets/ministore-logo.png',
    role: 'customer',
    ownedStoreIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [hasServerAdminPrivilege, setHasServerAdminPrivilege] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [isFirebaseConnected, setIsFirebaseConnected] = useState(false);
  const [connectionStatusText, setConnectionStatusText] = useState('Connexion à Firebase...');

  // Modal controls
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [authModalRole, setAuthModalRole] = useState<UserRole>('merchant');
  const authModalRoleRef = useRef<UserRole>(authModalRole);
  authModalRoleRef.current = authModalRole;

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authProfileError, setAuthProfileError] = useState<string | null>(null);

  const openAuthModal = (mode: 'login' | 'register' = 'login', defaultRole: UserRole = 'merchant') => {
    setAuthModalMode(mode);
    setAuthModalRole(defaultRole);
    authModalRoleRef.current = defaultRole;
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
  };

  // 1. Test Firestore Connection on boot
  useEffect(() => {
    let isMounted = true;
    testFirebaseConnection()
      .then((res) => {
        if (isMounted) {
          setIsFirebaseConnected(res.isConnected);
          setConnectionStatusText(res.message);
        }
      })
      .catch(() => {
        if (isMounted) {
          setIsFirebaseConnected(false);
          setConnectionStatusText('Mode local / Cache actif');
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const hydrateUserProfile = async (fbUser: FirebaseUser) => {
    setAuthProfileError(null);
    const isSuperAdmin = await resolveServerAdminStatus(fbUser);
    setHasServerAdminPrivilege(isSuperAdmin);
    const profile = await getUserProfileFromFirestore(fbUser.uid);
    if (profile) {
      if (isSuperAdmin && profile.role !== 'admin') {
        profile.role = 'admin';
        await syncProfileWithRetry(profile, { isUpdate: true, isAdmin: true });
      }
      clearPendingSignupRole(fbUser.email);
      setCurrentUser(profile);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
      return;
    }

    const pendingRole = readPendingSignupRole(fbUser.email);
    const defaultRole: UserRole = isSuperAdmin
      ? 'admin'
      : pendingRole
      ? pendingRole
      : authModalRoleRef.current === 'merchant'
      ? 'merchant'
      : 'customer';

    const newProfile: UserProfile = {
      uid: fbUser.uid,
      email: fbUser.email || '',
      displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Utilisateur MINISTORE',
      phoneNumber: fbUser.phoneNumber || '',
      photoURL: fbUser.photoURL || '',
      role: defaultRole,
      ownedStoreIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await syncProfileWithRetry(newProfile, { isUpdate: false, isAdmin: isSuperAdmin });
    clearPendingSignupRole(fbUser.email);
    setCurrentUser(newProfile);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newProfile));
  };

  const retryProfileSync = async () => {
    const activeFbUser = auth.currentUser || firebaseUser;
    if (!activeFbUser) return;
    setAuthLoading(true);
    try {
      await hydrateUserProfile(activeFbUser);
    } catch (err) {
      console.warn('Nouvel échec synchronisation Firestore utilisateur:', err);
      setAuthProfileError(
        'Impossible de synchroniser votre profil cloud pour le moment. Vérifiez votre connexion internet et réessayez.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  // 2. Listen to real Firebase Auth state changes (keeps session active across page reloads)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);

      if (fbUser) {
        try {
          await hydrateUserProfile(fbUser);
        } catch (err) {
          console.warn('Erreur synchronisation Firestore utilisateur:', err);
          setAuthProfileError(
            'Votre session est active mais le profil n’a pas pu être synchronisé avec Firestore. Cliquez sur « Réessayer ».'
          );
        }
      } else {
        setHasServerAdminPrivilege(false);
        setAuthProfileError(null);
        setCurrentUser(null);
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Sync to localStorage
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  }, [currentUser]);

  // 3. REAL GOOGLE SIGN-IN VIA FIREBASE AUTH
  const loginWithGoogle = async (targetRole?: UserRole): Promise<UserProfile> => {
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const fbUser = credential.user;
      setFirebaseUser(fbUser);

      const isSuperAdmin = await resolveServerAdminStatus(fbUser);
      setHasServerAdminPrivilege(isSuperAdmin);

      let profile: UserProfile | null = null;
      try {
        profile = await getUserProfileFromFirestore(fbUser.uid);
      } catch (e) {
        console.warn('Profile read fallback:', e);
      }

      if (targetRole === 'merchant' || targetRole === 'customer') {
        savePendingSignupRole(fbUser.email, targetRole);
      }

      const pendingRole = readPendingSignupRole(fbUser.email);
      let isExistingProfile = false;
      if (!profile) {
        const assignedRole: UserRole = isSuperAdmin
          ? 'admin'
          : targetRole === 'merchant' || pendingRole === 'merchant'
          ? 'merchant'
          : 'customer';

        profile = {
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Utilisateur Google',
          phoneNumber: fbUser.phoneNumber || '',
          photoURL: fbUser.photoURL || '',
          role: assignedRole,
          ownedStoreIds: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      } else {
        isExistingProfile = true;
        if (isSuperAdmin && profile.role !== 'admin') {
          profile.role = 'admin';
        }
        profile.updatedAt = new Date().toISOString();
      }

      if (!isExistingProfile) {
        try {
          await syncProfileWithRetry(profile, { isUpdate: false, isAdmin: isSuperAdmin });
        } catch (syncErr) {
          setAuthProfileError('Impossible de créer votre profil utilisateur sur le serveur. Veuillez réessayer.');
          throw syncErr;
        }
      } else {
        try {
          await syncProfileWithRetry(profile, { isUpdate: true, isAdmin: isSuperAdmin });
        } catch (err) {
          console.warn('Mise à jour horodatage profil Google différée:', err);
        }
      }

      clearPendingSignupRole(fbUser.email);
      setAuthProfileError(null);
      setCurrentUser(profile);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
      return profile;
    } catch (error: any) {
      console.warn('Erreur loginWithGoogle:', error?.code, error?.message);
      throw error;
    }
  };

  // 4. REAL FACEBOOK SIGN-IN VIA FIREBASE AUTH
  const loginWithFacebook = async (targetRole?: UserRole): Promise<UserProfile> => {
    try {
      const credential = await signInWithPopup(auth, facebookAuthProvider);
      const fbUser = credential.user;
      setFirebaseUser(fbUser);

      const isSuperAdmin = await resolveServerAdminStatus(fbUser);
      setHasServerAdminPrivilege(isSuperAdmin);

      let profile: UserProfile | null = null;
      try {
        profile = await getUserProfileFromFirestore(fbUser.uid);
      } catch (e) {
        console.warn('Profile read fallback:', e);
      }

      if (targetRole === 'merchant' || targetRole === 'customer') {
        savePendingSignupRole(fbUser.email, targetRole);
      }

      const pendingRole = readPendingSignupRole(fbUser.email);
      let isExistingProfile = false;
      if (!profile) {
        const assignedRole: UserRole = isSuperAdmin
          ? 'admin'
          : targetRole === 'merchant' || pendingRole === 'merchant'
          ? 'merchant'
          : 'customer';

        profile = {
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Utilisateur Facebook',
          phoneNumber: fbUser.phoneNumber || '',
          photoURL: fbUser.photoURL || '',
          role: assignedRole,
          ownedStoreIds: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      } else {
        isExistingProfile = true;
        if (isSuperAdmin && profile.role !== 'admin') {
          profile.role = 'admin';
        }
        profile.updatedAt = new Date().toISOString();
      }

      if (!isExistingProfile) {
        try {
          await syncProfileWithRetry(profile, { isUpdate: false, isAdmin: isSuperAdmin });
        } catch (syncErr) {
          setAuthProfileError('Impossible de créer votre profil utilisateur sur le serveur. Veuillez réessayer.');
          throw syncErr;
        }
      } else {
        try {
          await syncProfileWithRetry(profile, { isUpdate: true, isAdmin: isSuperAdmin });
        } catch (err) {
          console.warn('Mise à jour horodatage profil Facebook différée:', err);
        }
      }

      clearPendingSignupRole(fbUser.email);
      setAuthProfileError(null);
      setCurrentUser(profile);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
      return profile;
    } catch (error: any) {
      console.warn('Erreur loginWithFacebook:', error?.code, error?.message);
      throw error;
    }
  };

  // 5. REAL EMAIL & PASSWORD SIGN-IN (Firebase Authentication)
  const loginWithEmail = async (email: string, password: string): Promise<UserProfile> => {
    try {
      const cleanEmail = email.trim();
      const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const fbUser = credential.user;
      setFirebaseUser(fbUser);

      const isSuperAdmin = await resolveServerAdminStatus(fbUser);
      setHasServerAdminPrivilege(isSuperAdmin);

      let profile = await getUserProfileFromFirestore(fbUser.uid);
      if (!profile) {
        const pendingRole = readPendingSignupRole(fbUser.email || cleanEmail);
        const recoveredRole: UserRole = isSuperAdmin
          ? 'admin'
          : pendingRole
          ? pendingRole
          : authModalRoleRef.current === 'merchant'
          ? 'merchant'
          : 'customer';
        profile = {
          uid: fbUser.uid,
          email: fbUser.email || cleanEmail,
          displayName: fbUser.displayName || cleanEmail.split('@')[0],
          phoneNumber: fbUser.phoneNumber || '',
          photoURL: fbUser.photoURL || '',
          role: recoveredRole,
          ownedStoreIds: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await syncProfileWithRetry(profile, { isUpdate: false, isAdmin: isSuperAdmin });
      } else if (isSuperAdmin && profile.role !== 'admin') {
        profile.role = 'admin';
        await syncProfileWithRetry(profile, { isUpdate: true, isAdmin: true });
      }

      clearPendingSignupRole(fbUser.email || cleanEmail);
      setAuthProfileError(null);
      setCurrentUser(profile);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
      return profile;
    } catch (err: any) {
      console.warn('Erreur Firebase signInWithEmailAndPassword:', err?.code, err?.message);
      throw err;
    }
  };

  // 6. REAL EMAIL & PASSWORD REGISTRATION (Firebase Authentication)
  const registerWithEmail = async (
    email: string,
    password: string,
    name?: string,
    role: UserRole = 'customer'
  ): Promise<UserProfile> => {
    const cleanEmail = email.trim();
    const safeRole: UserRole = role === 'merchant' ? 'merchant' : 'customer';
    savePendingSignupRole(cleanEmail, safeRole);
    try {
      const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const fbUser = credential.user;
      setFirebaseUser(fbUser);

      if (name) {
        await updateProfile(fbUser, { displayName: name.trim() });
      }

      const isSuperAdmin = await resolveServerAdminStatus(fbUser);
      setHasServerAdminPrivilege(isSuperAdmin);
      const assignedRole: UserRole = isSuperAdmin ? 'admin' : safeRole;

      const profile: UserProfile = {
        uid: fbUser.uid,
        email: fbUser.email || cleanEmail,
        displayName: name?.trim() || cleanEmail.split('@')[0],
        phoneNumber: fbUser.phoneNumber || '',
        photoURL: fbUser.photoURL || '',
        role: assignedRole,
        ownedStoreIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await syncProfileWithRetry(profile, { isUpdate: false, isAdmin: isSuperAdmin });
      clearPendingSignupRole(cleanEmail);
      setAuthProfileError(null);
      setCurrentUser(profile);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
      return profile;
    } catch (err: any) {
      console.warn('Erreur Firebase createUserWithEmailAndPassword:', err?.code, err?.message);
      throw err;
    }
  };

  // Protected preview switch for verified admins only
  const loginAs = (role: UserRole) => {
    const currentIsAdmin = Boolean(firebaseUser && hasServerAdminPrivilege);

    if (!currentIsAdmin) {
      console.warn('Action non autorisée : seuls les administrateurs vérifiés peuvent basculer de vue.');
      return;
    }

    const user = DEMO_USERS[role];
    setCurrentUser(user);
  };

  // 7. Reset Password
  const resetPassword = async (email: string): Promise<void> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err: any) {
      console.warn('Erreur Firebase sendPasswordResetEmail:', err?.code, err?.message);
      throw err;
    }
  };

  // 8. Update User Profile (displayName & phoneNumber)
  const updateUserProfile = async (updates: {
    displayName: string;
    phoneNumber?: string;
  }): Promise<UserProfile> => {
    if (!firebaseUser || !currentUser) {
      throw new Error('Connexion requise pour modifier votre profil.');
    }
    const cleanName = updates.displayName.trim().slice(0, 100);
    if (!cleanName) {
      throw new Error('Le nom complet est requis.');
    }
    const cleanPhone = (updates.phoneNumber || '').trim().slice(0, 30);

    if (cleanName !== (firebaseUser.displayName || '')) {
      try {
        await updateProfile(firebaseUser, { displayName: cleanName });
      } catch (err) {
        console.warn('Mise à jour displayName Auth partielle:', err);
      }
    }

    const updatedProfile: UserProfile = {
      ...currentUser,
      displayName: cleanName,
      phoneNumber: cleanPhone,
      updatedAt: new Date().toISOString()
    };

    await syncUserProfileToFirestore(updatedProfile, {
      isUpdate: true,
      isAdmin: hasServerAdminPrivilege
    });

    setCurrentUser(updatedProfile);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedProfile));
    return updatedProfile;
  };

  // 9. Logout
  const logout = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (err) {
      console.warn('Erreur Firebase signOut:', err);
    }
    setFirebaseUser(null);
    setHasServerAdminPrivilege(false);
    setAuthProfileError(null);
    setCurrentUser(null);
    localStorage.removeItem(AUTH_STORAGE_KEY);
  };

  const { verifiedCurrentUser, isAdmin, isMerchant } = deriveVerifiedAuthSecurityFlags({
    hasFirebaseUser: Boolean(firebaseUser),
    firebaseUid: firebaseUser?.uid,
    hasServerAdminPrivilege,
    authLoading,
    profile: currentUser
  });

  return (
    <AuthContext.Provider
      value={{
        currentUser: verifiedCurrentUser,
        firebaseUser,
        isAdmin,
        isMerchant,
        isFirebaseConnected,
        connectionStatusText,
        authLoading,
        authProfileError,
        retryProfileSync,
        isAuthModalOpen,
        authModalMode,
        authModalRole,
        openAuthModal,
        closeAuthModal,
        loginAs,
        loginWithGoogle,
        loginWithFacebook,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        updateUserProfile,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
