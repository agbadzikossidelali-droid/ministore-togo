import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  assertNoProductionTargetInDevelopment,
  DEVELOPMENT_FIREBASE_PROJECT_ID,
  DEVELOPMENT_FIRESTORE_DATABASE_ID,
  loadEnvironmentDotenvFiles,
  PRODUCTION_FIREBASE_PROJECT_ID,
  PRODUCTION_FIRESTORE_DATABASE_ID,
  PRODUCTION_SUPER_ADMIN_UID,
  resolveAppEnvironment,
  resolveServerEnvironmentConfig
} from '../server/envConfig.ts';
import { createFirebaseAdminManager } from '../server/firebaseAdmin.ts';
import { evaluateSuperAdminFromDecodedToken } from '../server/authMiddleware.ts';
import {
  detectClientEnvironment,
  resolveClientFirebaseConfig
} from '../src/lib/firebaseConfigResolver.ts';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`✅ PASS: ${name}`);
    })
    .catch((err) => {
      failed++;
      console.error(`❌ FAIL: ${name}`);
      console.error('  ->', err instanceof Error ? err.message : String(err));
    });
}

async function runIsolationSuite() {
  console.log('=== SUITE DE TESTS AUTOMATIQUES — ISOLATION DEVELOPMENT vs PRODUCTION ===\n');

  // 1. Express / Server Environment Resolution & Cloud Run K_SERVICE Guard
  await test('Express : K_SERVICE=ais-dev-* force development et bloque APP_ENV=production', () => {
    const detected = resolveAppEnvironment({
      K_SERVICE: 'ais-dev-mhxkeu3kvg2pgyvaow6hln',
      NODE_ENV: 'production'
    } as NodeJS.ProcessEnv);
    assert.equal(detected, 'development');

    assert.throws(() => {
      resolveAppEnvironment({
        K_SERVICE: 'ais-dev-mhxkeu3kvg2pgyvaow6hln',
        APP_ENV: 'production'
      } as NodeJS.ProcessEnv);
    }, /ISOLATION_VIOLATION/);
  });

  await test('Express : NODE_ENV=production sans APP_ENV=production ni ais-pre-* reste en development', () => {
    const resolved = resolveAppEnvironment({
      NODE_ENV: 'production'
    } as NodeJS.ProcessEnv);
    assert.equal(resolved, 'development');

    assert.equal(
      resolveAppEnvironment({
        K_SERVICE: 'ais-pre-mhxkeu3kvg2pgyvaow6hln',
        NODE_ENV: 'production'
      } as NodeJS.ProcessEnv),
      'production'
    );
  });

  await test('Express : loadEnvironmentDotenvFiles charge .env.development en DEV et l’ignore en PROD', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ministore-env-test-'));
    const backup = {
      K_SERVICE: process.env.K_SERVICE,
      APP_ENV: process.env.APP_ENV,
      DEV_FIREBASE_PROJECT_ID: process.env.DEV_FIREBASE_PROJECT_ID
    };
    try {
      fs.writeFileSync(path.join(tmpDir, '.env.development'), 'DEV_FIREBASE_PROJECT_ID=ministore-togo-development\n');

      delete process.env.K_SERVICE;
      delete process.env.APP_ENV;
      delete process.env.DEV_FIREBASE_PROJECT_ID;
      loadEnvironmentDotenvFiles(tmpDir);
      assert.equal(process.env.DEV_FIREBASE_PROJECT_ID, 'ministore-togo-development');

      delete process.env.DEV_FIREBASE_PROJECT_ID;
      process.env.APP_ENV = 'production';
      loadEnvironmentDotenvFiles(tmpDir);
      assert.equal(process.env.DEV_FIREBASE_PROJECT_ID, undefined);
    } finally {
      if (backup.K_SERVICE === undefined) delete process.env.K_SERVICE;
      else process.env.K_SERVICE = backup.K_SERVICE;
      if (backup.APP_ENV === undefined) delete process.env.APP_ENV;
      else process.env.APP_ENV = backup.APP_ENV;
      if (backup.DEV_FIREBASE_PROJECT_ID === undefined) delete process.env.DEV_FIREBASE_PROJECT_ID;
      else process.env.DEV_FIREBASE_PROJECT_ID = backup.DEV_FIREBASE_PROJECT_ID;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await test('Express : DEVELOPMENT interdit clean-summit-2bvhw et la base PRODUCTION', () => {
    assert.throws(() => {
      resolveServerEnvironmentConfig({
        env: {
          APP_ENV: 'development',
          DEV_FIREBASE_PROJECT_ID: PRODUCTION_FIREBASE_PROJECT_ID,
          DEV_FIREBASE_DATABASE_ID: '(default)'
        } as NodeJS.ProcessEnv
      });
    }, /ISOLATION_VIOLATION/);

    assert.throws(() => {
      resolveServerEnvironmentConfig({
        env: {
          APP_ENV: 'development',
          DEV_FIREBASE_PROJECT_ID: DEVELOPMENT_FIREBASE_PROJECT_ID,
          DEV_FIREBASE_DATABASE_ID: PRODUCTION_FIRESTORE_DATABASE_ID
        } as NodeJS.ProcessEnv
      });
    }, /ISOLATION_VIOLATION/);

    assert.throws(() => {
      assertNoProductionTargetInDevelopment(
        'development',
        PRODUCTION_FIREBASE_PROJECT_ID,
        '(default)'
      );
    }, /ISOLATION_VIOLATION/);
  });

  await test('Express : DEVELOPMENT utilise ministore-togo-development + (default) + préfixe Cloudinary isolé', () => {
    const cfg = resolveServerEnvironmentConfig({
      env: {
        APP_ENV: 'development',
        DEV_FIREBASE_API_KEY: 'dev-api-key',
        DEV_FIREBASE_APP_ID: '1:123:web:dev',
        DEV_SUPER_ADMIN_UID: 'uid_dev_admin_only'
      } as NodeJS.ProcessEnv
    });

    assert.equal(cfg.environment, 'development');
    assert.equal(cfg.projectId, DEVELOPMENT_FIREBASE_PROJECT_ID);
    assert.equal(cfg.databaseId, '(default)');
    assert.equal(cfg.isDefaultDatabase, true);
    assert.equal(cfg.cloudinaryFolderPrefix, 'ministore/dev');
    assert.ok(!cfg.superAdminUidAllowlist.includes(PRODUCTION_SUPER_ADMIN_UID));
    assert.deepEqual(cfg.superAdminUidAllowlist, ['uid_dev_admin_only']);
  });

  await test('Express : DEVELOPMENT sans clés Web ne bascule jamais vers firebase-applet-config.json', () => {
    const cfg = resolveServerEnvironmentConfig({
      env: {
        APP_ENV: 'development'
      } as NodeJS.ProcessEnv
    });
    assert.equal(cfg.environment, 'development');
    assert.equal(cfg.projectId, DEVELOPMENT_FIREBASE_PROJECT_ID);
    assert.equal(cfg.publicClientConfig.configured, false);
    assert.equal(cfg.publicClientConfig.apiKey, '');
  });

  // 2. Firebase Admin SDK isolation & (default) compatibility
  await test('Firebase Admin : refuse de s’initialiser en DEVELOPMENT si la config cible clean-summit-2bvhw', () => {
    const manager = createFirebaseAdminManager({
      loadConfig: () => ({
        environment: 'development',
        projectId: PRODUCTION_FIREBASE_PROJECT_ID,
        databaseId: PRODUCTION_FIRESTORE_DATABASE_ID,
        isDefaultDatabase: false,
        configMatchesExpected: false
      }),
      initializeApp: () => {
        throw new Error('initializeApp ne devrait jamais être appelé');
      }
    });

    const status = manager.getStatus();
    assert.equal(status.initialized, false);
    assert.equal(status.initializationErrorCode, 'ISOLATION_VIOLATION');
  });

  await test('Firebase Admin : getFirestore(app) est appelé sans 2e argument pour la base (default)', () => {
    let dbArgReceived: string | undefined = 'SHOULD_BE_UNDEFINED';
    const fakeApp = { name: '[DEFAULT]' } as any;
    const manager = createFirebaseAdminManager({
      loadConfig: () => ({
        environment: 'development',
        projectId: DEVELOPMENT_FIREBASE_PROJECT_ID,
        databaseId: DEVELOPMENT_FIRESTORE_DATABASE_ID,
        isDefaultDatabase: true,
        configMatchesExpected: true
      }),
      getApps: () => [fakeApp],
      getApp: () => fakeApp,
      getAuth: () => ({}) as any,
      getFirestore: (_app, dbId) => {
        dbArgReceived = dbId;
        return {} as any;
      }
    });

    const status = manager.getStatus();
    assert.equal(status.initialized, true);
    assert.equal(status.isDefaultDatabase, true);
    assert.equal(dbArgReceived, undefined);
  });

  // 3. Navigateur + Cloud Run + Capacitor / Android resolver isolation
  await test('Navigateur / Cloud Run : hostname ais-dev-* force development ; Capacitor localhost prod reste production', () => {
    assert.equal(
      detectClientEnvironment({
        hostname: 'ais-dev-mhxkeu3kvg2pgyvaow6hln-580191401372.europe-west3.run.app',
        runtimeEnv: 'production',
        buildEnv: 'production'
      }),
      'development'
    );

    // En production Cloud Run (ais-pre-*), runtimeEnv='production' injecté par le serveur fait foi
    assert.equal(
      detectClientEnvironment({
        hostname: 'ais-pre-mhxkeu3kvg2pgyvaow6hln-580191401372.europe-west3.run.app',
        runtimeEnv: 'production',
        buildEnv: 'development'
      }),
      'production'
    );

    // Capacitor Android APK de production tourne sous https://localhost
    assert.equal(
      detectClientEnvironment({
        hostname: 'localhost',
        buildEnv: 'production'
      }),
      'production'
    );

    // Capacitor Android APK de développement tourne sous https://localhost avec buildEnv=development
    assert.equal(
      detectClientEnvironment({
        hostname: 'localhost',
        buildEnv: 'development',
        viteAppEnv: 'development'
      }),
      'development'
    );
  });

  await test('Client / Capacitor : en mode DEVELOPMENT, ignore prodFallbackConfig et bloque clean-summit-2bvhw', () => {
    const prodMock = {
      projectId: PRODUCTION_FIREBASE_PROJECT_ID,
      firestoreDatabaseId: PRODUCTION_FIRESTORE_DATABASE_ID,
      apiKey: 'prod-key',
      authDomain: 'clean-summit-2bvhw.firebaseapp.com',
      appId: 'prod-app'
    };

    const resolvedSafe = resolveClientFirebaseConfig({
      environment: 'development',
      runtimeConfig: null,
      viteEnv: {},
      prodFallbackConfig: prodMock
    });
    assert.equal(resolvedSafe.environment, 'development');
    assert.equal(resolvedSafe.config.projectId, DEVELOPMENT_FIREBASE_PROJECT_ID);
    assert.equal(resolvedSafe.config.firestoreDatabaseId, '(default)');
    assert.equal(resolvedSafe.isConfigured, false);

    assert.throws(() => {
      resolveClientFirebaseConfig({
        environment: 'development',
        runtimeConfig: prodMock,
        viteEnv: {},
        prodFallbackConfig: prodMock
      });
    }, /ISOLATION_VIOLATION/);

    assert.throws(() => {
      resolveClientFirebaseConfig({
        environment: 'development',
        runtimeConfig: null,
        viteEnv: {
          VITE_FIREBASE_PROJECT_ID: DEVELOPMENT_FIREBASE_PROJECT_ID,
          VITE_FIREBASE_DATABASE_ID: PRODUCTION_FIRESTORE_DATABASE_ID
        }
      });
    }, /ISOLATION_VIOLATION/);
  });

  // 4. Super-Admin : aucune attribution basée sur email vérifié
  await test('Super-Admin : email vérifié seul ne confère jamais le rôle admin', () => {
    const fakeUserToken = {
      uid: 'some_random_dev_uid',
      email: 'agbadzikossidelali@gmail.com',
      email_verified: true
    } as DecodedIdToken;

    const evalRes = evaluateSuperAdminFromDecodedToken(fakeUserToken, {
      allowedSuperAdminUids: ['explicit_dev_uid_only'],
      allowUidAllowlist: true
    });
    assert.equal(evalRes.isSuperAdmin, false);
    assert.equal(evalRes.source, 'none');
  });

  // 5. Fichiers CLI, règles Firestore dev et script --project obligatoire
  await test('Règles dev & CLI : firestore.dev.rules sans email/UID prod, .firebaserc sans default, --project explicite', () => {
    const devRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.dev.rules'), 'utf8');
    assert.ok(!devRules.includes('agbadzikossidelali@gmail.com'), 'firestore.dev.rules ne doit pas contenir email admin');
    assert.ok(!devRules.includes('email_verified'), 'firestore.dev.rules ne doit pas élever via email_verified');
    assert.ok(!devRules.includes(PRODUCTION_SUPER_ADMIN_UID), 'firestore.dev.rules ne doit pas contenir UID prod');
    assert.ok(devRules.includes('request.auth.token.admin == true'), 'firestore.dev.rules doit vérifier Custom Claim admin');

    const firebaserc = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), '.firebaserc'), 'utf8'));
    assert.equal(firebaserc.projects?.default, undefined, '.firebaserc ne doit avoir aucun projet default implicite');
    assert.equal(firebaserc.projects?.development, DEVELOPMENT_FIREBASE_PROJECT_ID);

    const firebaseDev = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase.dev.json'), 'utf8'));
    assert.equal(firebaseDev.firestore?.database, '(default)');
    assert.equal(firebaseDev.firestore?.rules, 'firestore.dev.rules');

    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
    assert.ok(
      String(pkg.scripts?.['firebase:dev:rules'] || '').includes('--project ministore-togo-development'),
      'Script firebase:dev:rules doit imposer --project ministore-togo-development'
    );
  });

  // 6. Fichiers PRODUCTION intouchés
  await test('Configuration PRODUCTION (firebase-applet-config.json & firebase.json) strictement préservée', () => {
    const prodAppletCfg = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8')
    );
    assert.equal(prodAppletCfg.projectId, PRODUCTION_FIREBASE_PROJECT_ID);
    assert.equal(prodAppletCfg.firestoreDatabaseId, PRODUCTION_FIRESTORE_DATABASE_ID);

    const prodFirebaseJson = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8')
    );
    assert.equal(prodFirebaseJson.firestore?.database, PRODUCTION_FIRESTORE_DATABASE_ID);
  });

  console.log(`\n=== RÉSUMÉ TESTS ISOLATION DEV/PROD : ${passed} réussis, ${failed} échoués ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

runIsolationSuite().catch((err) => {
  console.error('Erreur fatale test_env_isolation:', err);
  process.exit(1);
});
