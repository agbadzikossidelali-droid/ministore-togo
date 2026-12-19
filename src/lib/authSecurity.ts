import type { UserProfile } from '../types';

export interface AuthStateDerivationInput {
  hasFirebaseUser: boolean;
  firebaseUid?: string | null;
  hasServerAdminPrivilege: boolean;
  authLoading: boolean;
  profile: UserProfile | null;
}

export interface DerivedAuthSecurityFlags {
  verifiedCurrentUser: UserProfile | null;
  isAdmin: boolean;
  isMerchant: boolean;
  canListAllStores: boolean;
}

/**
 * Dérivation stricte des droits d'accès côté client :
 * - Tant que `firebaseUser` est null (ex: visiteur avec localStorage falsifié),
 *   `verifiedCurrentUser`, `isAdmin`, `isMerchant` et `canListAllStores` valent `null` / `false`.
 * - Pendant `authLoading`, `canListAllStores` reste `false` pour éviter toute requête
 *   `stores` non filtrée avant la confirmation Firebase Auth.
 * - `isAdmin` exige impérativement `hasServerAdminPrivilege` (Custom Claim ou `/admins/{uid}`),
 *   jamais l'adresse email vérifiée ou un rôle falsifié dans `localStorage`.
 */
export function deriveVerifiedAuthSecurityFlags(
  input: AuthStateDerivationInput
): DerivedAuthSecurityFlags {
  const verifiedCurrentUser = input.hasFirebaseUser ? input.profile : null;

  const isAdmin = Boolean(
    input.hasFirebaseUser &&
      input.hasServerAdminPrivilege &&
      (!verifiedCurrentUser || verifiedCurrentUser.role === 'admin')
  );

  const isMerchant = Boolean(
    input.hasFirebaseUser && (verifiedCurrentUser?.role === 'merchant' || isAdmin)
  );

  const canListAllStores = Boolean(!input.authLoading && input.hasFirebaseUser && isAdmin);

  return {
    verifiedCurrentUser,
    isAdmin,
    isMerchant,
    canListAllStores
  };
}

export function canViewerAccessStorePrivateMetrics(params: {
  hasFirebaseUser: boolean;
  firebaseUid?: string | null;
  isAdmin: boolean;
  storeOwnerId: string;
}): boolean {
  return Boolean(
    params.isAdmin ||
      (params.hasFirebaseUser && params.firebaseUid && params.storeOwnerId === params.firebaseUid)
  );
}
