import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  DEVELOPMENT_FIREBASE_PROJECT_ID,
  DEVELOPMENT_FIRESTORE_DATABASE_ID,
  PRODUCTION_FIREBASE_PROJECT_ID,
  PRODUCTION_FIRESTORE_DATABASE_ID,
  resolveServerEnvironmentConfig,
  sanitizeEnvValue
} from '../server/envConfig.ts';
import {
  createFirebaseAdminManager,
  getFirebaseAdminStatus,
  sanitizeFirebaseAdminError
} from '../server/firebaseAdmin.ts';
import {
  createRequireFirebaseAuth,
  createRequireSuperAdmin,
  evaluateSuperAdminFromDecodedToken
} from '../server/authMiddleware.ts';
import { createAdminHealthRouteHandler } from '../server/healthAdminHandler.ts';

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed++;
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`❌ FAIL: ${name}`);
    console.error('  ->', err instanceof Error ? err.message : String(err));
  }
}

async function runTests() {
  console.log('=== TESTS PHASE 1 A6 (UNITAIRES & MOCKS — ZÉRO DONNÉE FIRESTORE RÉELLE) ===\n');

  // 1. Firebase Admin singleton + base (default) en DEVELOPMENT
  await test('firebaseAdmin initialise un singleton en DEVELOPMENT avec ministore-togo-development et base (default)', () => {
    let initCalls = 0;
    let passedProjectId = '';
    let passedDbArg: string | undefined = 'UNSET';
    const fakeApp = { name: '[DEFAULT]' } as any;
    const apps: any[] = [];

    const manager = createFirebaseAdminManager({
      loadConfig: () => ({
        environment: 'development',
        projectId: DEVELOPMENT_FIREBASE_PROJECT_ID,
        databaseId: DEVELOPMENT_FIRESTORE_DATABASE_ID,
        isDefaultDatabase: true,
        configMatchesExpected: true
      }),
      getApps: () => apps,
      getApp: () => fakeApp,
      applicationDefault: () => ({ getAccessToken: async () => ({ access_token: 'mock', expires_in: 3600 }) }) as any,
      initializeApp: (opts) => {
        initCalls++;
        passedProjectId = String(opts.projectId || '');
        apps.push(fakeApp);
        return fakeApp;
      },
      getAuth: () => ({ verifyIdToken: async () => ({ uid: 'u1' }) }) as any,
      getFirestore: (_app, dbId) => {
        passedDbArg = dbId;
        return {} as any;
      }
    });

    const s1 = manager.getStatus();
    const s2 = manager.getStatus();
    assert.equal(initCalls, 1, 'initializeApp doit être appelé une seule fois');
    assert.equal(s1.initialized, true);
    assert.equal(s2.initialized, true);
    assert.equal(s1.credentialMode, 'adc');
    assert.equal(passedProjectId, DEVELOPMENT_FIREBASE_PROJECT_ID);
    assert.equal(passedDbArg, undefined, 'getFirestore doit être appelé sans argument databaseId pour (default)');
    assert.equal(s1.isDefaultDatabase, true);
    assert.equal(s1.firestoreConfigured, true);
    assert.equal(s1.authReady, true);
  });

  // 2. Firebase Admin init error sanitized (no secret leak)
  await test('firebaseAdmin gère les erreurs ADC sans exposer de détail sensible', async () => {
    const manager = createFirebaseAdminManager({
      loadConfig: () => ({
        environment: 'development',
        projectId: DEVELOPMENT_FIREBASE_PROJECT_ID,
        databaseId: '(default)',
        isDefaultDatabase: true,
        configMatchesExpected: true
      }),
      getApps: () => [],
      applicationDefault: () => {
        throw new Error('Could not load the default credentials from /secret/private-key.json');
      }
    });

    const status = manager.getStatus();
    assert.equal(status.initialized, false);
    assert.equal(status.authReady, false);
    assert.equal(status.initializationErrorCode, 'ADC_UNAVAILABLE');
    assert.ok(!JSON.stringify(status).includes('/secret/private-key.json'));

    const report = await manager.buildHealthReport();
    assert.equal(report.overallStatus, 'degraded');
    assert.equal(report.express.status, 'ok');
    assert.equal(report.firebaseAdmin.initialized, false);
    assert.equal(report.firestoreAccess.status, 'sdk_not_initialized');
  });

  // 3. Distinction SDK initialisé vs accès réel Firestore + masquage des identifiants projet/base
  await test('firebaseAdmin distingue SDK initialisé vs accès Firestore sans exposer projectId/databaseId', async () => {
    const fakeApp = { name: '[DEFAULT]' } as any;

    const managerSkipped = createFirebaseAdminManager({
      loadConfig: () => ({
        environment: 'development',
        projectId: DEVELOPMENT_FIREBASE_PROJECT_ID,
        databaseId: '(default)',
        isDefaultDatabase: true,
        configMatchesExpected: true
      }),
      getApps: () => [fakeApp],
      getApp: () => fakeApp,
      getAuth: () => ({}) as any,
      getFirestore: () => ({}) as any
    });
    const skippedReport = await managerSkipped.buildHealthReport({ allowLiveProbe: false });
    assert.equal(skippedReport.overallStatus, 'initialized_access_unverified');
    assert.equal(skippedReport.environment, 'development');
    assert.equal(skippedReport.firestoreConfig.databaseMode, 'default');
    assert.equal(skippedReport.firestoreAccess.checked, false);
    assert.equal(skippedReport.firestoreAccess.accessible, null);

    const serialized = JSON.stringify(skippedReport);
    assert.ok(!serialized.includes(DEVELOPMENT_FIREBASE_PROJECT_ID), 'Ne doit pas exposer le projectId dev');
    assert.ok(!serialized.includes(PRODUCTION_FIREBASE_PROJECT_ID), 'Ne doit pas exposer le projectId prod');
    assert.ok(!serialized.includes(PRODUCTION_FIRESTORE_DATABASE_ID), 'Ne doit pas exposer le databaseId prod');

    const managerDenied = createFirebaseAdminManager({
      loadConfig: () => ({
        environment: 'development',
        projectId: DEVELOPMENT_FIREBASE_PROJECT_ID,
        databaseId: '(default)',
        isDefaultDatabase: true,
        configMatchesExpected: true
      }),
      getApps: () => [fakeApp],
      getApp: () => fakeApp,
      getAuth: () => ({}) as any,
      getFirestore: () => ({}) as any,
      probeFirestoreDoc: async () => {
        const err: any = new Error('7 PERMISSION_DENIED: Missing or insufficient permissions');
        err.code = 7;
        throw err;
      }
    });
    const deniedReport = await managerDenied.buildHealthReport({ allowLiveProbe: true });
    assert.equal(deniedReport.firestoreAccess.status, 'permission_denied');
    assert.equal(deniedReport.overallStatus, 'degraded');

    const managerOk = createFirebaseAdminManager({
      loadConfig: () => ({
        environment: 'development',
        projectId: DEVELOPMENT_FIREBASE_PROJECT_ID,
        databaseId: '(default)',
        isDefaultDatabase: true,
        configMatchesExpected: true
      }),
      getApps: () => [fakeApp],
      getApp: () => fakeApp,
      getAuth: () => ({}) as any,
      getFirestore: () => ({}) as any,
      probeFirestoreDoc: async () => undefined
    });
    const okReport = await managerOk.buildHealthReport({ allowLiveProbe: true });
    assert.equal(okReport.overallStatus, 'ok');
    assert.equal(okReport.firestoreAccess.accessible, true);
  });

  // 4. Real singleton defaults safely to development
  await test('firebaseAdmin singleton réel cible DEVELOPMENT (ministore-togo-development / default) sans crash', () => {
    const realStatus = getFirebaseAdminStatus();
    assert.equal(realStatus.environment, 'development');
    assert.equal(realStatus.projectId, DEVELOPMENT_FIREBASE_PROJECT_ID);
    assert.equal(realStatus.databaseId, '(default)');
    assert.equal(realStatus.isDefaultDatabase, true);
    assert.equal(realStatus.firestoreConfigured, true);
  });

  // 5. Auth middleware & Super-Admin tests via Express server on ephemeral port
  const testApp = express();
  testApp.use(express.json());

  const mockVerifyIdToken = async (token: string): Promise<DecodedIdToken> => {
    if (token === 'valid-merchant-token') {
      return {
        uid: 'uid_merchant_verified',
        email: 'merchant@example.tg',
        email_verified: true,
        aud: DEVELOPMENT_FIREBASE_PROJECT_ID,
        auth_time: 1,
        exp: 9999999999,
        iat: 1,
        iss: `https://securetoken.google.com/${DEVELOPMENT_FIREBASE_PROJECT_ID}`,
        sub: 'uid_merchant_verified',
        firebase: { identities: {}, sign_in_provider: 'password' }
      };
    }
    if (token === 'verified-admin-email-no-claim') {
      return {
        uid: 'uid_dev_random_user',
        email: 'agbadzikossidelali@gmail.com',
        email_verified: true,
        aud: DEVELOPMENT_FIREBASE_PROJECT_ID,
        auth_time: 1,
        exp: 9999999999,
        iat: 1,
        iss: `https://securetoken.google.com/${DEVELOPMENT_FIREBASE_PROJECT_ID}`,
        sub: 'uid_dev_random_user',
        firebase: { identities: {}, sign_in_provider: 'google.com' }
      };
    }
    if (token === 'valid-admin-claim-token') {
      return {
        uid: 'uid_dev_super_admin',
        email: 'devadmin@example.tg',
        email_verified: true,
        admin: true,
        aud: DEVELOPMENT_FIREBASE_PROJECT_ID,
        auth_time: 1,
        exp: 9999999999,
        iat: 1,
        iss: `https://securetoken.google.com/${DEVELOPMENT_FIREBASE_PROJECT_ID}`,
        sub: 'uid_dev_super_admin',
        firebase: { identities: {}, sign_in_provider: 'google.com' }
      } as DecodedIdToken;
    }
    if (token === 'expired-token') {
      const err: any = new Error('Firebase ID token has expired.');
      err.code = 'auth/id-token-expired';
      throw err;
    }
    if (token === 'server-down-token') {
      const err: any = new Error('ADC unavailable');
      err.adminCode = 'ADC_UNAVAILABLE';
      throw err;
    }
    const err: any = new Error('Decoding Firebase ID token failed.');
    err.code = 'auth/argument-error';
    throw err;
  };

  const requireAuth = createRequireFirebaseAuth({
    verifyIdToken: mockVerifyIdToken,
    allowedSuperAdminUids: ['uid_explicit_dev_allowlist']
  });
  const requireAdmin = createRequireSuperAdmin();

  testApp.post('/test/protected', requireAuth, (req: any, res) => {
    res.json({
      verifiedUid: req.user.uid,
      isSuperAdmin: req.user.isSuperAdmin
    });
  });

  testApp.post('/test/admin-only', requireAuth, requireAdmin, (req: any, res) => {
    res.json({ ok: true, uid: req.user.uid, source: req.user.superAdminSource });
  });

  // Route handler /api/health/admin réel (DEV + PROD simulé)
  const fakeAdminApp = { name: '[DEFAULT]' } as any;
  let devProbeCalls = 0;
  let prodProbeCalls = 0;
  let prodDatabaseRequested: string | undefined = 'UNSET';
  let prodEnvProbeFlag: string | undefined = undefined;

  const devHealthManager = createFirebaseAdminManager({
    loadConfig: () => ({
      environment: 'development',
      projectId: DEVELOPMENT_FIREBASE_PROJECT_ID,
      databaseId: '(default)',
      isDefaultDatabase: true,
      configMatchesExpected: true
    }),
    getApps: () => [fakeAdminApp],
    getApp: () => fakeAdminApp,
    getAuth: () => ({}) as any,
    getFirestore: () => ({}) as any,
    probeFirestoreDoc: async () => {
      devProbeCalls++;
    }
  });

  const prodHealthManager = createFirebaseAdminManager({
    loadConfig: () => ({
      environment: 'production',
      projectId: PRODUCTION_FIREBASE_PROJECT_ID,
      databaseId: PRODUCTION_FIRESTORE_DATABASE_ID,
      isDefaultDatabase: false,
      configMatchesExpected: true
    }),
    getApps: () => [fakeAdminApp],
    getApp: () => fakeAdminApp,
    getAuth: () => ({}) as any,
    getFirestore: (_app, dbId) => {
      prodDatabaseRequested = dbId;
      return {} as any;
    },
    probeFirestoreDoc: async () => {
      prodProbeCalls++;
    }
  });

  const bridgeAuthUser = (req: any, _res: any, next: any) => {
    req.authUser = req.user;
    next();
  };

  let prodEnvExpiresAt: string | undefined = undefined;
  const fixedNowMs = Date.UTC(2026, 10, 30, 12, 0, 0);

  testApp.get(
    '/test/dev/api/health/admin',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    requireAuth,
    bridgeAuthUser,
    createAdminHealthRouteHandler({
      environment: 'development',
      isDefaultDatabase: true,
      configMatchesExpectedTarget: true,
      buildReport: devHealthManager.buildHealthReport
    })
  );

  testApp.get(
    '/test/prod/api/health/admin',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    requireAuth,
    bridgeAuthUser,
    createAdminHealthRouteHandler({
      environment: 'production',
      isDefaultDatabase: false,
      configMatchesExpectedTarget: true,
      buildReport: prodHealthManager.buildHealthReport,
      getEnvFlag: () => prodEnvProbeFlag,
      clearEnvFlag: () => {
        prodEnvProbeFlag = undefined;
      },
      getEnvExpiresAt: () => prodEnvExpiresAt,
      clearEnvExpiresAt: () => {
        prodEnvExpiresAt = undefined;
      },
      nowMs: () => fixedNowMs
    })
  );

  // Route dédiée au test de concurrence (2 appels simultanés pendant une lecture async lente)
  let concurrentProdProbeCalls = 0;
  let concurrentFlag: string | undefined = 'true';
  let concurrentExpiresAt: string | undefined = new Date(fixedNowMs + 5 * 60 * 1000).toISOString();
  const concurrentProdManager = createFirebaseAdminManager({
    loadConfig: () => ({
      environment: 'production',
      projectId: PRODUCTION_FIREBASE_PROJECT_ID,
      databaseId: PRODUCTION_FIRESTORE_DATABASE_ID,
      isDefaultDatabase: false,
      configMatchesExpected: true
    }),
    getApps: () => [fakeAdminApp],
    getApp: () => fakeAdminApp,
    getAuth: () => ({}) as any,
    getFirestore: () => ({}) as any,
    probeFirestoreDoc: async () => {
      concurrentProdProbeCalls++;
      await new Promise((r) => setTimeout(r, 35));
    }
  });

  testApp.get(
    '/test/prod-concurrent/api/health/admin',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    requireAuth,
    bridgeAuthUser,
    createAdminHealthRouteHandler({
      environment: 'production',
      isDefaultDatabase: false,
      configMatchesExpectedTarget: true,
      buildReport: concurrentProdManager.buildHealthReport,
      getEnvFlag: () => concurrentFlag,
      clearEnvFlag: () => {
        concurrentFlag = undefined;
      },
      getEnvExpiresAt: () => concurrentExpiresAt,
      clearEnvExpiresAt: () => {
        concurrentExpiresAt = undefined;
      },
      nowMs: () => fixedNowMs
    })
  );

  const server = await new Promise<ReturnType<typeof testApp.listen>>((resolve) => {
    const s = testApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const baseUrl =
    addr && typeof addr === 'object' ? `http://127.0.0.1:${addr.port}` : 'http://127.0.0.1:0';

  try {
    await test('authMiddleware refuse les requêtes sans token (401)', async () => {
      const res = await fetch(`${baseUrl}/test/protected`, { method: 'POST', body: '{}' });
      const body = (await res.json()) as any;
      assert.equal(res.status, 401);
      assert.equal(body.code, 'AUTH_TOKEN_MISSING');
    });

    await test('authMiddleware refuse un en-tête malformé sans Bearer (401)', async () => {
      const res = await fetch(`${baseUrl}/test/protected`, {
        method: 'POST',
        headers: { Authorization: 'Basic abc123' }
      });
      const body = (await res.json()) as any;
      assert.equal(res.status, 401);
      assert.equal(body.code, 'AUTH_TOKEN_MISSING');
    });

    await test('authMiddleware refuse les tokens invalides (401 AUTH_TOKEN_INVALID)', async () => {
      const res = await fetch(`${baseUrl}/test/protected`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tampered.jwt.token' }
      });
      const body = (await res.json()) as any;
      assert.equal(res.status, 401);
      assert.equal(body.code, 'AUTH_TOKEN_INVALID');
    });

    await test('authMiddleware refuse les tokens expirés (401 AUTH_TOKEN_EXPIRED)', async () => {
      const res = await fetch(`${baseUrl}/test/protected`, {
        method: 'POST',
        headers: { Authorization: 'Bearer expired-token' }
      });
      const body = (await res.json()) as any;
      assert.equal(res.status, 401);
      assert.equal(body.code, 'AUTH_TOKEN_EXPIRED');
    });

    await test('authMiddleware distingue les erreurs serveur SDK (503 AUTH_SERVICE_UNAVAILABLE)', async () => {
      const res = await fetch(`${baseUrl}/test/protected`, {
        method: 'POST',
        headers: { Authorization: 'Bearer server-down-token' }
      });
      const body = (await res.json()) as any;
      assert.equal(res.status, 503);
      assert.equal(body.code, 'AUTH_SERVICE_UNAVAILABLE');
    });

    await test('authMiddleware attache req.user vérifié et ignore uid/role envoyés par le frontend', async () => {
      const res = await fetch(`${baseUrl}/test/protected`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer valid-merchant-token',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ uid: 'spoofed_admin_uid', role: 'admin', isSuperAdmin: true })
      });
      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert.equal(body.verifiedUid, 'uid_merchant_verified');
      assert.equal(body.isSuperAdmin, false);
    });

    await test('requireSuperAdmin refuse une adresse email vérifiée sans Custom Claim (403)', async () => {
      const res = await fetch(`${baseUrl}/test/admin-only`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer verified-admin-email-no-claim',
          'Content-Type': 'application/json'
        }
      });
      const body = (await res.json()) as any;
      assert.equal(res.status, 403);
      assert.equal(body.code, 'FORBIDDEN_SUPER_ADMIN_REQUIRED');
    });

    await test('requireSuperAdmin accepte uniquement un Custom Claim vérifié côté serveur', async () => {
      const res = await fetch(`${baseUrl}/test/admin-only`, {
        method: 'POST',
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      const body = (await res.json()) as any;
      assert.equal(res.status, 200);
      assert.equal(body.uid, 'uid_dev_super_admin');
      assert.equal(body.source, 'custom_claim');
    });

    await test('evaluateSuperAdminFromDecodedToken ne reconnaît jamais un admin via email vérifié seul', () => {
      const emailOnlyToken = {
        uid: '0JjlGBQW4uMYViTzAdoPX4RI1Yi2',
        email: 'agbadzikossidelali@gmail.com',
        email_verified: true
      } as DecodedIdToken;

      const evalResult = evaluateSuperAdminFromDecodedToken(emailOnlyToken, {
        allowedSuperAdminUids: ['uid_dev_distinct_only'],
        allowUidAllowlist: true
      });
      assert.equal(evalResult.isSuperAdmin, false);
      assert.equal(evalResult.source, 'none');
    });

    await test('evaluateSuperAdminFromDecodedToken accepte role=admin et UID DEV explicite sans email', () => {
      const roleClaimToken = {
        uid: 'uid_dev_role_claim',
        role: 'admin',
        email_verified: true
      } as unknown as DecodedIdToken;
      const r1 = evaluateSuperAdminFromDecodedToken(roleClaimToken, {
        allowedSuperAdminUids: [],
        allowUidAllowlist: true
      });
      assert.equal(r1.isSuperAdmin, true);
      assert.equal(r1.source, 'custom_claim');

      const allowlistedToken = {
        uid: 'uid_dev_explicit_only',
        email_verified: false
      } as DecodedIdToken;
      const r2 = evaluateSuperAdminFromDecodedToken(allowlistedToken, {
        allowedSuperAdminUids: ['uid_dev_explicit_only'],
        allowUidAllowlist: true
      });
      assert.equal(r2.isSuperAdmin, true);
      assert.equal(r2.source, 'env_uid_allowlist');
    });

    await test('firebaseAdmin utilise un chemin de sonde non réservé et assainit INVALID_ARGUMENT / quotes env', () => {
      const adminSrc = fs.readFileSync(path.resolve(process.cwd(), 'server/firebaseAdmin.ts'), 'utf8');
      assert.ok(!adminSrc.includes('__ministore_health_probe__'), 'La sonde ne doit pas utiliser une collection réservée __*__');
      assert.ok(adminSrc.includes("collection('health_probe')"));

      const sanitizedArg = sanitizeFirebaseAdminError(
        new Error('INVALID_ARGUMENT: Collection id "__test__" is invalid because it is reserved.')
      );
      assert.equal(sanitizedArg.code, 'CONFIG_INVALID');
      assert.ok(!sanitizedArg.message.includes('__test__'));

      assert.equal(sanitizeEnvValue(' "AIzaSyTestKey" '), 'AIzaSyTestKey');
      const quotedCfg = resolveServerEnvironmentConfig({
        env: {
          APP_ENV: 'development',
          DEV_FIREBASE_API_KEY: '"AIzaSyQuotedDevKey"',
          DEV_FIREBASE_APP_ID: '"1:123:web:abc"',
          DEV_FIREBASE_STORAGE_BUCKET: '"ministore-togo-development.firebasestorage.app"',
          DEV_FIREBASE_MESSAGING_SENDER_ID: '"123"'
        } as NodeJS.ProcessEnv
      });
      assert.equal(quotedCfg.publicClientConfig.apiKey, 'AIzaSyQuotedDevKey');
      assert.equal(quotedCfg.publicClientConfig.appId, '1:123:web:abc');
      assert.equal(quotedCfg.publicClientConfig.messagingSenderId, '123');
      assert.equal(quotedCfg.publicClientConfig.configured, true);
    });

    await test('/api/health/admin bloque anonyme (401), commerçant (403) et email vérifié sans claim (403) avec Cache-Control: no-store', async () => {
      const rAnon = await fetch(`${baseUrl}/test/dev/api/health/admin?probe=1`);
      assert.equal(rAnon.status, 401);
      assert.equal(rAnon.headers.get('cache-control'), 'no-store');

      const rMerchant = await fetch(`${baseUrl}/test/dev/api/health/admin?probe=1`, {
        headers: { Authorization: 'Bearer valid-merchant-token' }
      });
      assert.equal(rMerchant.status, 403);
      assert.equal(rMerchant.headers.get('cache-control'), 'no-store');
      assert.equal(((await rMerchant.json()) as any).code, 'FORBIDDEN_SUPER_ADMIN_REQUIRED');

      const rEmailOnly = await fetch(`${baseUrl}/test/dev/api/health/admin?probe=1`, {
        headers: { Authorization: 'Bearer verified-admin-email-no-claim' }
      });
      assert.equal(rEmailOnly.status, 403);
      assert.equal(rEmailOnly.headers.get('cache-control'), 'no-store');
      assert.equal(((await rEmailOnly.json()) as any).code, 'FORBIDDEN_SUPER_ADMIN_REQUIRED');
      assert.equal(devProbeCalls, 0);
    });

    await test('/api/health/admin DEV : sonde désactivée par défaut, activée uniquement pour Super-Admin avec ?probe=1', async () => {
      const rDefault = await fetch(`${baseUrl}/test/dev/api/health/admin`, {
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      assert.equal(rDefault.status, 200);
      assert.equal(rDefault.headers.get('cache-control'), 'no-store');
      const jDefault = (await rDefault.json()) as any;
      assert.equal(jDefault.firestoreAccess.checked, false);
      assert.equal(devProbeCalls, 0);

      const rProbe = await fetch(`${baseUrl}/test/dev/api/health/admin?probe=1`, {
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      assert.equal(rProbe.status, 200);
      const jProbe = (await rProbe.json()) as any;
      assert.equal(jProbe.overallStatus, 'ok');
      assert.equal(jProbe.firestoreAccess.checked, true);
      assert.equal(jProbe.firestoreAccess.accessible, true);
      assert.equal(devProbeCalls, 1);
    });

    await test('/api/health/admin PROD : fenêtre UTC bornée (<= 15 min), base nommée, 1 lecture max puis auto-désactivation immédiate', async () => {
      // 1. Sans ENABLE_FIRESTORE_HEALTH_PROBE=true, ?probe=1 est ignoré même pour Super-Admin
      prodEnvProbeFlag = undefined;
      prodEnvExpiresAt = new Date(fixedNowMs + 5 * 60 * 1000).toISOString();
      const rNoFlag = await fetch(`${baseUrl}/test/prod/api/health/admin?probe=1`, {
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      assert.equal(rNoFlag.status, 200);
      const jNoFlag = (await rNoFlag.json()) as any;
      assert.equal(jNoFlag.firestoreAccess.checked, false);
      assert.equal(jNoFlag.firestoreConfig.databaseMode, 'named');
      assert.equal(prodProbeCalls, 0);

      // 2. Avec ENABLE_FIRESTORE_HEALTH_PROBE=true mais sans FIRESTORE_HEALTH_PROBE_EXPIRES_AT valide, refusé
      prodEnvProbeFlag = 'true';
      prodEnvExpiresAt = undefined;
      const rNoExpiry = await fetch(`${baseUrl}/test/prod/api/health/admin?probe=1`, {
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      assert.equal(rNoExpiry.status, 200);
      assert.equal(((await rNoExpiry.json()) as any).firestoreAccess.checked, false);
      assert.equal(prodProbeCalls, 0);

      // 3. Fenêtre expirée -> refusé
      prodEnvExpiresAt = new Date(fixedNowMs - 1000).toISOString();
      const rExpired = await fetch(`${baseUrl}/test/prod/api/health/admin?probe=1`, {
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      assert.equal(rExpired.status, 200);
      assert.equal(((await rExpired.json()) as any).firestoreAccess.checked, false);
      assert.equal(prodProbeCalls, 0);

      // 4. Fenêtre > 15 minutes -> refusé
      prodEnvExpiresAt = new Date(fixedNowMs + 20 * 60 * 1000).toISOString();
      const rTooLong = await fetch(`${baseUrl}/test/prod/api/health/admin?probe=1`, {
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      assert.equal(rTooLong.status, 200);
      assert.equal(((await rTooLong.json()) as any).firestoreAccess.checked, false);
      assert.equal(prodProbeCalls, 0);

      // 5. Fenêtre valide (5 min) mais sans ?probe=1 -> aucune lecture exécutée
      prodEnvExpiresAt = new Date(fixedNowMs + 5 * 60 * 1000).toISOString();
      const rNoQuery = await fetch(`${baseUrl}/test/prod/api/health/admin`, {
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      assert.equal(rNoQuery.status, 200);
      const jNoQuery = (await rNoQuery.json()) as any;
      assert.equal(jNoQuery.firestoreAccess.checked, false);
      assert.equal(prodProbeCalls, 0);

      // 6. Super-Admin + ENABLE_FIRESTORE_HEALTH_PROBE=true + fenêtre UTC <= 15m + ?probe=1 => 1 lecture + purge immédiate
      const rFirstProdProbe = await fetch(`${baseUrl}/test/prod/api/health/admin?probe=1`, {
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      assert.equal(rFirstProdProbe.status, 200);
      const jFirst = (await rFirstProdProbe.json()) as any;
      assert.equal(jFirst.overallStatus, 'ok');
      assert.equal(jFirst.firestoreConfig.databaseMode, 'named');
      assert.equal(jFirst.firestoreAccess.checked, true);
      assert.equal(jFirst.firestoreAccess.accessible, true);
      assert.equal(prodDatabaseRequested, PRODUCTION_FIRESTORE_DATABASE_ID);
      assert.equal(prodProbeCalls, 1);
      assert.equal(prodEnvProbeFlag, undefined, 'Le flag env doit être effacé immédiatement après le test');
      assert.equal(prodEnvExpiresAt, undefined, 'La fenêtre UTC doit être effacée immédiatement après le test');

      // 7. Même si le flag et la fenêtre étaient remis en mémoire sur la même instance, la sonde reste verrouillée
      prodEnvProbeFlag = 'true';
      prodEnvExpiresAt = new Date(fixedNowMs + 5 * 60 * 1000).toISOString();
      const rSecondProdProbe = await fetch(`${baseUrl}/test/prod/api/health/admin?probe=1`, {
        headers: { Authorization: 'Bearer valid-admin-claim-token' }
      });
      assert.equal(rSecondProdProbe.status, 200);
      const jSecond = (await rSecondProdProbe.json()) as any;
      assert.equal(jSecond.firestoreAccess.checked, false);
      assert.equal(prodProbeCalls, 1, 'Aucune seconde lecture Firestore ne doit être exécutée');
    });

    await test('/api/health/admin PROD : deux requêtes ?probe=1 concurrentes ne déclenchent qu’une seule lecture Firestore', async () => {
      const [resA, resB] = await Promise.all([
        fetch(`${baseUrl}/test/prod-concurrent/api/health/admin?probe=1`, {
          headers: { Authorization: 'Bearer valid-admin-claim-token' }
        }),
        fetch(`${baseUrl}/test/prod-concurrent/api/health/admin?probe=1`, {
          headers: { Authorization: 'Bearer valid-admin-claim-token' }
        })
      ]);

      assert.equal(resA.status, 200);
      assert.equal(resB.status, 200);
      const bodyA = (await resA.json()) as any;
      const bodyB = (await resB.json()) as any;
      const checkedCount = [bodyA, bodyB].filter((b) => b.firestoreAccess?.checked === true).length;

      assert.equal(concurrentProdProbeCalls, 1, 'Exactement 1 lecture Firestore doit être exécutée sous concurrence');
      assert.equal(checkedCount, 1, 'Une seule des deux requêtes concurrentes doit recevoir checked=true');
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log(`\n=== RÉSUMÉ TESTS PHASE 1 A6 : ${passed} réussis, ${failed} échoués ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Erreur fatale test_phase1_a6:', err);
  process.exit(1);
});
