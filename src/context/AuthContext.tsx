import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser
} from 'firebase/auth';
import { auth, googleAuthProvider, facebookAuthProvider, testFirebaseConnection, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, sendPasswordResetEmail } from '../lib/firebase';
import {
  getUserProfileFromFirestore,
  syncUserProfileToFirestore
} from '../lib/firestoreService';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  currentUser: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  isAdmin: boolean;
  isMerchant: boolean;
  isFirebaseConnected: boolean;
  connectionStatusText: string;
  authLoading: boolean;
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
  logout: () => Promise<void>;
}

const AUTH_STORAGE_KEY = 'ministore_auth_user_v1';
export const SUPER_ADMIN_EMAIL = 'agbadzikossidelali@gmail.com';

const DEMO_USERS: Record<UserRole, UserProfile> = {
  merchant: {
    uid: 'merchant_delali',
    email: 'agbadzikossidelali@gmail.com',
    displayName: 'Délali Agbadzi (Commerçante)',
    phoneNumber: '+228 97 96 51 38',
    photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80',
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
    photoURL: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80',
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
    photoURL: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&q=80',
    role: 'customer',
    ownedStoreIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isFirebaseConnected, setIsFirebaseConnected] = useState(false);
  const [connectionStatusText, setConnectionStatusText] = useState('Connexion à Firebase...');

  // Modal controls
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [authModalRole, setAuthModalRole] = useState<UserRole>('merchant');

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const openAuthModal = (mode: 'login' | 'register' = 'login', defaultRole: UserRole = 'merchant') => {
    setAuthModalMode(mode);
    setAuthModalRole(defaultRole);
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

  // 2. Listen to real Firebase Auth state changes (keeps session active across page reloads)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);

      if (fbUser) {
        try {
          // Check if profile exists in Firestore
          const profile = await getUserProfileFromFirestore(fbUser.uid);
          if (profile) {
            setCurrentUser(profile);
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
          } else {
            // New user registration profile in Firestore: customer by default unless merchant explicitly chosen
            const isSuperAdmin = fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
            const defaultRole: UserRole = isSuperAdmin
              ? 'admin'
              : authModalRole === 'merchant'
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
            await syncUserProfileToFirestore(newProfile);
            setCurrentUser(newProfile);
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newProfile));
          }
        } catch (err) {
          console.warn('Erreur synchronisation Firestore utilisateur:', err);
        }
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, [authModalRole]);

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

      const isSuperAdmin = fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

      // Retrieve existing or create fresh Firestore profile
      let profile: UserProfile | null = null;
      try {
        profile = await getUserProfileFromFirestore(fbUser.uid);
      } catch (e) {
        console.warn('Profile read fallback:', e);
      }

      if (!profile) {
        // Customer by default unless merchant was explicitly selected
        const assignedRole: UserRole = isSuperAdmin
          ? 'admin'
          : targetRole === 'merchant'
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
        // Preserve existing user role - enforce admin only if super admin
        if (isSuperAdmin && profile.role !== 'admin') {
          profile.role = 'admin';
        }
        profile.updatedAt = new Date().toISOString();
      }

      // Persist to Firestore
      try {
        await syncUserProfileToFirestore(profile);
      } catch (err) {
        console.warn('Sync Firestore en arrière-plan:', err);
      }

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

      const isSuperAdmin = fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

      // Retrieve existing or create fresh Firestore profile
      let profile: UserProfile | null = null;
      try {
        profile = await getUserProfileFromFirestore(fbUser.uid);
      } catch (e) {
        console.warn('Profile read fallback:', e);
      }

      if (!profile) {
        // Customer by default unless merchant was explicitly selected
        const assignedRole: UserRole = isSuperAdmin
          ? 'admin'
          : targetRole === 'merchant'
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
        // Preserve existing user role - enforce admin only if super admin
        if (isSuperAdmin && profile.role !== 'admin') {
          profile.role = 'admin';
        }
        profile.updatedAt = new Date().toISOString();
      }

      // Persist to Firestore
      try {
        await syncUserProfileToFirestore(profile);
      } catch (err) {
        console.warn('Sync Firestore en arrière-plan:', err);
      }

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
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const fbUser = credential.user;
      setFirebaseUser(fbUser);

      const isSuperAdmin = fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

      let profile = await getUserProfileFromFirestore(fbUser.uid);
      if (!profile) {
        profile = {
          uid: fbUser.uid,
          email: fbUser.email || email.trim(),
          displayName: fbUser.displayName || email.split('@')[0],
          phoneNumber: fbUser.phoneNumber || '',
          photoURL: fbUser.photoURL || '',
          role: isSuperAdmin ? 'admin' : 'customer',
          ownedStoreIds: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await syncUserProfileToFirestore(profile);
      } else if (isSuperAdmin && profile.role !== 'admin') {
        profile.role = 'admin';
        await syncUserProfileToFirestore(profile);
      }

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
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const fbUser = credential.user;
      setFirebaseUser(fbUser);

      if (name) {
        await updateProfile(fbUser, { displayName: name.trim() });
      }

      const isSuperAdmin = fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
      // Only grant merchant if explicitly chosen, never grant admin from client registration
      const assignedRole: UserRole = isSuperAdmin
        ? 'admin'
        : role === 'merchant'
        ? 'merchant'
        : 'customer';

      const profile: UserProfile = {
        uid: fbUser.uid,
        email: fbUser.email || email.trim(),
        displayName: name?.trim() || email.split('@')[0],
        phoneNumber: fbUser.phoneNumber || '',
        photoURL: fbUser.photoURL || '',
        role: assignedRole,
        ownedStoreIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await syncUserProfileToFirestore(profile);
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
    // Only genuine admins can preview other roles
    const currentIsAdmin =
      currentUser?.role === 'admin' ||
      currentUser?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() ||
      firebaseUser?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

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

  // 8. Logout
  const logout = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (err) {
      console.warn('Erreur Firebase signOut:', err);
    }
    setFirebaseUser(null);
    setCurrentUser(null);
    localStorage.removeItem(AUTH_STORAGE_KEY);
  };

  const isAdmin =
    currentUser?.role === 'admin' ||
    currentUser?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() ||
    firebaseUser?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  const isMerchant = currentUser?.role === 'merchant' || isAdmin;

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        firebaseUser,
        isAdmin,
        isMerchant,
        isFirebaseConnected,
        connectionStatusText,
        authLoading,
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
