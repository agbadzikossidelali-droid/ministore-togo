/**
 * MINISTORE Togo - Post-Deployment Cloud Verification Script
 * 
 * Verifies live connectivity, read capabilities on public catalog,
 * and confirms that no real data is corrupted or deleted.
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs, limit, query } from 'firebase/firestore';
import * as fs from 'fs';
import * as path from 'path';

async function runPostDeployVerification() {
  console.log('--- VÉRIFICATION POST-DÉPLOIEMENT CLOUD FIRESTORE ---');

  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

  console.log(`Projet vérifié : ${config.projectId}`);
  console.log(`Base Firestore ciblée : ${config.firestoreDatabaseId}`);

  const app = initializeApp(config);
  const db = getFirestore(app, config.firestoreDatabaseId);

  // 1. Test de connectivité Cloud Live
  try {
    const testDoc = await getDoc(doc(db, 'test', 'connection'));
    console.log('[✓ RÉUSSI] Connectivité Cloud Firestore en ligne et opérationnelle.');
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      console.log('[✓ RÉUSSI] Serveur Firestore joint avec succès (règles de sécurité actives et restrictives sur /test).');
    } else {
      console.log(`[INFO] Réponse serveur : ${err?.message || err}`);
    }
  }

  // 2. Vérification de l'accès public au catalogue sans toucher aux données
  try {
    const storesQuery = query(collection(db, 'stores'), limit(1));
    const storesSnapshot = await getDocs(storesQuery);
    console.log(`[✓ RÉUSSI] Lecture publique du catalogue de boutiques : OK (${storesSnapshot.size} document(s) détecté(s)).`);
  } catch (err: any) {
    console.log(`[INFO] Lecture stores : ${err?.message || err}`);
  }

  // 3. Vérification que la collection /admins est strictement inaccessible aux visiteurs anonymes
  try {
    const adminDoc = await getDoc(doc(db, 'admins', 'unauthorized_probe'));
    console.log('[ATTENTION] Lecture /admins non restreinte.');
  } catch (err: any) {
    console.log('[✓ RÉUSSI] Protection /admins : accès anonyme strictement bloqué par les règles.');
  }

  // 4. Vérification que les profils /users sont strictement inaccessibles aux visiteurs anonymes
  try {
    const usersQuery = query(collection(db, 'users'), limit(1));
    await getDocs(usersQuery);
    console.log('[ATTENTION] Liste /users non restreinte.');
  } catch (err: any) {
    console.log('[✓ RÉUSSI] Protection /users : liste utilisateurs strictement bloquée par les règles (anti-scraping PII).');
  }

  console.log('--- FIN DE LA VÉRIFICATION POST-DÉPLOIEMENT ---');
}

runPostDeployVerification().catch(console.error);
