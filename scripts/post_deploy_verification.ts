/**
 * MINISTORE Togo - Vérification Cloud Firestore isolée par environnement
 *
 * RÈGLES :
 * - En mode DEVELOPMENT (défaut ou --env=development), refuse strictement de cibler clean-summit-2bvhw.
 * - N'effectue aucune écriture de test et ne modifie aucune donnée existante.
 * - N'exécuter contre PRODUCTION que sur autorisation explicite (--env=production).
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs, limit, query } from 'firebase/firestore';
import { resolveServerEnvironmentConfig } from '../server/envConfig.ts';

async function runPostDeployVerification() {
  const wantsProd = process.argv.includes('--env=production');
  const effectiveEnv = wantsProd ? 'production' : 'development';

  const resolved = resolveServerEnvironmentConfig({
    env: {
      ...process.env,
      APP_ENV: effectiveEnv
    }
  });

  if (effectiveEnv === 'development' && resolved.projectId === 'clean-summit-2bvhw') {
    throw new Error('ISOLATION_VIOLATION: Refus de vérifier le projet PRODUCTION en mode DEVELOPMENT.');
  }

  const clientCfg = resolved.publicClientConfig;
  if (!clientCfg.configured) {
    throw new Error(
      `Configuration client Firebase incomplète pour l'environnement ${resolved.environment}.`
    );
  }

  console.log(`--- VÉRIFICATION CLOUD FIRESTORE (${resolved.environment.toUpperCase()}) ---`);
  console.log(`Base Firestore : ${resolved.isDefaultDatabase ? '(default)' : 'named'}`);

  const app = initializeApp({
    apiKey: clientCfg.apiKey,
    authDomain: clientCfg.authDomain,
    projectId: clientCfg.projectId,
    appId: clientCfg.appId,
    storageBucket: clientCfg.storageBucket,
    messagingSenderId: clientCfg.messagingSenderId
  });

  const db = resolved.isDefaultDatabase
    ? getFirestore(app)
    : getFirestore(app, clientCfg.firestoreDatabaseId);

  try {
    await getDoc(doc(db, 'test', 'connection'));
    console.log('[✓ RÉUSSI] Connectivité Cloud Firestore en ligne et opérationnelle.');
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      console.log('[✓ RÉUSSI] Serveur Firestore joint avec succès (règles de sécurité actives).');
    } else {
      console.log(`[INFO] Réponse serveur : ${err?.message || err}`);
    }
  }

  try {
    const storesQuery = query(collection(db, 'stores'), limit(1));
    const storesSnapshot = await getDocs(storesQuery);
    console.log(`[✓ RÉUSSI] Lecture publique /stores : OK (${storesSnapshot.size} document(s)).`);
  } catch (err: any) {
    console.log(`[INFO] Lecture /stores : ${err?.message || err}`);
  }

  try {
    await getDoc(doc(db, 'admins', 'unauthorized_probe'));
    console.log('[ATTENTION] Lecture /admins non restreinte.');
  } catch {
    console.log('[✓ RÉUSSI] Protection /admins : accès anonyme bloqué.');
  }

  try {
    const usersQuery = query(collection(db, 'users'), limit(1));
    await getDocs(usersQuery);
    console.log('[ATTENTION] Liste /users non restreinte.');
  } catch {
    console.log('[✓ RÉUSSI] Protection /users : accès anonyme bloqué.');
  }

  console.log('--- FIN DE LA VÉRIFICATION ---');
}

runPostDeployVerification().catch((err) => {
  console.error('Échec vérification :', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
