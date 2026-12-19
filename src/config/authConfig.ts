/**
 * Drapeaux de configuration des fournisseurs d'authentification MINISTORE Togo.
 *
 * Connexion Facebook (Meta) : masquée par défaut (fail-closed) pour la v1
 * en attendant la validation finale en mode En ligne (Live) et l'Accès avancé
 * sur Meta for Developers. Pour la réactiver plus tard sans modifier le code :
 * définir `VITE_ENABLE_FACEBOOK_LOGIN=true` puis rebuilder.
 */
const rawViteFlag =
  typeof import.meta !== 'undefined' &&
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_ENABLE_FACEBOOK_LOGIN;

export const FACEBOOK_LOGIN_ENABLED: boolean =
  String(rawViteFlag ?? '').trim().toLowerCase() === 'true';
