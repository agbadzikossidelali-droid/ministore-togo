/**
 * Suite de vérification de finalisation v1 MINISTORE Togo :
 * 1. Verrouillage des paiements d'abonnements en mode pilote (client + serveur par défaut).
 * 2. Validation stricte des URLs d'images publiques (https:// et /assets/... uniquement).
 * 3. Plafonnement de l'essai gratuit contre une date trialEndDate falsifiée (ex: 2099).
 * 4. Présence des durcissements dans firestore.rules & firestore.dev.rules (storeSlugs, quotas images, HTTPS, trial cap).
 * 5. Validité JSON de firestore.indexes.json et liaison firebase.json / firebase.dev.json.
 * 6. Suppression totale de l'API externe api.qrserver.com dans QRModal.tsx et génération QR locale.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import {
  PILOT_PAYMENTS_DISABLED,
  SUBSCRIPTION_PAYMENTS_ENABLED,
  resolveSubscriptionPaymentsEnabled
} from '../src/config/paymentConfig.ts';
import { isValidPublicImageUrl } from '../src/lib/urlValidation.ts';
import {
  buildDefaultSeoMeta,
  buildProductSeoMeta,
  buildStoreSeoMeta,
  parsePublicStorefrontPath,
  resolveSafeAbsoluteImageUrl,
  sanitizeBaseUrl
} from '../src/lib/seoMetaBuilders.ts';
import {
  buildSitemapXml,
  CANONICAL_PRODUCTION_ORIGIN,
  getCanonicalRedirectPath,
  injectSeoMetaIntoHtml,
  isPrivateNoIndexPath,
  OgMetaCache,
  resolveCanonicalOrigin
} from '../server/openGraphMeta.ts';
import {
  computeMerchantSeoDiagnostic,
  validateSafeSocialUrl
} from '../src/config/seoDiagnostic.ts';
import { resolveEffectiveSubscription } from '../src/lib/subscriptionUtils.ts';
import {
  buildMerchantFaqItems,
  computeMerchantReadiness,
  filterMerchantFaqItems
} from '../src/config/merchantFaq.ts';
import { computeQuickStartSummary } from '../src/config/quickStartSteps.ts';
import {
  buildMerchantTutorials,
  filterMerchantTutorials,
  parseSafeTutorialVideoUrl
} from '../src/config/merchantTutorials.ts';
import { FACEBOOK_LOGIN_ENABLED } from '../src/config/authConfig.ts';
import {
  buildStoreSettingsUpdatePayload,
  formatStoreSaveFirestoreError,
  isUrlLikeStoreSlug,
  sanitizeStoreSlug,
  slugifyStoreName,
  STORE_MUTABLE_SETTINGS_KEYS
} from '../src/lib/storePayload.ts';
import type { Store } from '../src/types/index.ts';

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function main() {
  console.log('\n=== Suite de tests Finalisation v1 MINISTORE Togo ===\n');

  await test('1. Paiements d’abonnements désactivés par défaut en phase pilote', () => {
    assert.equal(PILOT_PAYMENTS_DISABLED, true);
    assert.equal(SUBSCRIPTION_PAYMENTS_ENABLED, false);
  });

  await test('2. Validation URL image publique (HTTPS & /assets OK, http/javascript/data/.. bloqués)', () => {
    assert.equal(isValidPublicImageUrl(''), true);
    assert.equal(isValidPublicImageUrl('/assets/showcase/prod-wax-dress.jpg'), true);
    assert.equal(isValidPublicImageUrl('https://res.cloudinary.com/demo/image/upload/v1/sample.jpg'), true);

    assert.equal(isValidPublicImageUrl('http://insecure.example.com/a.jpg'), false);
    assert.equal(isValidPublicImageUrl('javascript:alert(1)'), false);
    assert.equal(isValidPublicImageUrl('data:image/png;base64,iVBORw0KGgo='), false);
    assert.equal(isValidPublicImageUrl('/assets/../../etc/passwd'), false);
    assert.equal(isValidPublicImageUrl('https://example.com/' + 'a'.repeat(1000)), false);
  });

  await test('3. Plafonnement essai gratuit contre trialEndDate falsifiée (2099)', () => {
    const createdAt = '2026-01-01T00:00:00.000Z';
    const forgedTrialEnd = '2099-12-31T23:59:59.000Z';
    const day15 = Date.parse('2026-01-16T00:00:00.000Z');
    const day35 = Date.parse('2026-02-05T00:00:00.000Z');

    const activeRes = resolveEffectiveSubscription(
      { plan: 'free', status: 'trial', trialEndDate: forgedTrialEnd },
      day15,
      createdAt
    );
    assert.equal(activeRes.isExpired, false);
    assert.ok((activeRes.daysRemaining ?? 999) <= 15, `daysRemaining plafonné attendu <= 15, reçu ${activeRes.daysRemaining}`);

    const expiredRes = resolveEffectiveSubscription(
      { plan: 'free', status: 'trial', trialEndDate: forgedTrialEnd },
      day35,
      createdAt
    );
    assert.equal(expiredRes.isExpired, true);
    assert.equal(expiredRes.plan, 'free');
    assert.equal(expiredRes.status, 'expired');
  });

  await test('4. Garde-fous serveur PILOT_PAYMENTS_DISABLED & allowed_formats présents dans server.ts', () => {
    const serverSrc = fs.readFileSync(path.resolve('server.ts'), 'utf8');
    assert.ok(serverSrc.includes("code: 'PILOT_PAYMENTS_DISABLED'"));
    assert.ok(serverSrc.includes('isSubscriptionPaymentsEnabledServer()'));
    assert.ok(serverSrc.includes('allowed_formats: ALLOWED_PUBLIC_IMAGE_FORMATS'));
    assert.ok(serverSrc.includes('ORDER_IP_RATE_BUCKETS'));
    assert.ok(serverSrc.includes('UPLOAD_UID_RATE_BUCKETS'));
  });

  await test('5. Règles PROD et DEV durcies (storeSlugs, HTTPS images, quotas images, trial borné)', () => {
    for (const file of ['firestore.rules', 'firestore.dev.rules']) {
      const rules = fs.readFileSync(path.resolve(file), 'utf8');
      assert.ok(rules.includes('function isValidPublicImageUrl('), `${file}: isValidPublicImageUrl`);
      assert.ok(rules.includes('function isValidProductImagesList('), `${file}: isValidProductImagesList`);
      assert.ok(rules.includes('function maxImagesForStore('), `${file}: maxImagesForStore`);
      assert.ok(rules.includes('function isBoundedInitialTrialTimestamp('), `${file}: isBoundedInitialTrialTimestamp`);
      assert.ok(rules.includes('match /storeSlugs/{slug}'), `${file}: match /storeSlugs/{slug}`);
    }
    const devRules = fs.readFileSync(path.resolve('firestore.dev.rules'), 'utf8');
    assert.ok(!devRules.includes('agbadzikossidelali@gmail.com'), 'firestore.dev.rules ne doit contenir aucun email admin');
    assert.ok(!devRules.includes('0JjlGBQW4uMYViTzAdoPX4RI1Yi2'), 'firestore.dev.rules ne doit contenir aucun UID prod');
  });

  await test('6. Index composites versionnés et liés dans firebase.json et firebase.dev.json', () => {
    const indexes = JSON.parse(fs.readFileSync(path.resolve('firestore.indexes.json'), 'utf8')) as {
      indexes?: Array<{ collectionGroup: string; fields: Array<{ fieldPath: string }> }>;
    };
    assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 2);
    const groups = indexes.indexes.map((i) => i.collectionGroup);
    assert.ok(groups.includes('stores'));
    assert.ok(groups.includes('subscriptionPayments'));

    const fbProd = JSON.parse(fs.readFileSync(path.resolve('firebase.json'), 'utf8')) as { firestore?: { indexes?: string } };
    const fbDev = JSON.parse(fs.readFileSync(path.resolve('firebase.dev.json'), 'utf8')) as { firestore?: { indexes?: string } };
    assert.equal(fbProd.firestore?.indexes, 'firestore.indexes.json');
    assert.equal(fbDev.firestore?.indexes, 'firestore.indexes.json');
  });

  await test('7. QRModal 100% local sans api.qrserver.com et génération PNG valide', async () => {
    const qrSrc = fs.readFileSync(path.resolve('src/components/QRModal.tsx'), 'utf8');
    assert.ok(!qrSrc.includes('api.qrserver.com'), 'QRModal ne doit plus appeler api.qrserver.com');
    const dataUrl = await QRCode.toDataURL('https://ministore-togo.ai.studio/boutique/test-store', { width: 128 });
    assert.ok(dataUrl.startsWith('data:image/png;base64,'));
  });

  await test('8. Masquage email dans handleFirestoreError en production', () => {
    const fbSrc = fs.readFileSync(path.resolve('src/lib/firebase.ts'), 'utf8');
    assert.ok(fbSrc.includes('function maskEmailForLog('));
    assert.ok(fbSrc.includes("clientFirebaseEnvironment === 'production'"));
  });

  await test('9. Résolution fail-closed ENABLE_SUBSCRIPTION_PAYMENTS (serverFlag > runtime global > build > false)', () => {
    const g = globalThis as { __MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__?: unknown };
    const prev = g.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__;
    try {
      delete g.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__;
      assert.equal(resolveSubscriptionPaymentsEnabled(undefined), false);
      assert.equal(resolveSubscriptionPaymentsEnabled(null), false);
      assert.equal(resolveSubscriptionPaymentsEnabled(false), false);
      assert.equal(resolveSubscriptionPaymentsEnabled(true), true);

      g.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__ = true;
      assert.equal(resolveSubscriptionPaymentsEnabled(undefined), true);
      assert.equal(resolveSubscriptionPaymentsEnabled(false), false);

      g.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__ = false;
      assert.equal(resolveSubscriptionPaymentsEnabled(undefined), false);
      assert.equal(resolveSubscriptionPaymentsEnabled(true), true);
    } finally {
      if (prev === undefined) {
        delete g.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__;
      } else {
        g.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__ = prev;
      }
    }
  });

  await test('10. StoreProvider, serveur et vues synchronisent et bloquent les abonnements payants en mode pilote', () => {
    const serverSrc = fs.readFileSync(path.resolve('server.ts'), 'utf8');
    assert.ok(serverSrc.includes('subscriptionPaymentsEnabled,'));
    assert.ok(serverSrc.includes('pilotPaymentsDisabled: !subscriptionPaymentsEnabled'));
    assert.ok(serverSrc.includes('window.__MINISTORE_SUBSCRIPTION_PAYMENTS_ENABLED__='));
    const adminActionIdx = serverSrc.indexOf("app.post('/api/payments/verify-admin-action'");
    assert.ok(adminActionIdx > -1, 'Route verify-admin-action présente');
    const adminActionSlice = serverSrc.slice(adminActionIdx, adminActionIdx + 450);
    assert.ok(adminActionSlice.includes('verifyFirebaseIdToken'), 'verify-admin-action vérifie JWT avant 403 pilote');
    assert.ok(adminActionSlice.includes('isSubscriptionPaymentsEnabledServer()'), 'verify-admin-action vérifie ENABLE_SUBSCRIPTION_PAYMENTS');
    assert.ok(adminActionSlice.includes("code: 'PILOT_PAYMENTS_DISABLED'"), 'verify-admin-action renvoie PILOT_PAYMENTS_DISABLED');

    const storeSrc = fs.readFileSync(path.resolve('src/context/StoreContext.tsx'), 'utf8');
    assert.ok(storeSrc.includes('subscriptionPaymentsEnabled: boolean;'));
    assert.ok(storeSrc.includes('isPilotPaymentsDisabled: boolean;'));
    assert.ok(storeSrc.includes('setServerSubscriptionPaymentsEnabled(data.subscriptionPaymentsEnabled)'));
    assert.ok(storeSrc.includes('if (isPilotPaymentsDisabled) {\n      setPayments([]);\n      return;\n    }'));
    assert.ok(
      (storeSrc.match(/if \(isPilotPaymentsDisabled\)/g) || []).length >= 4,
      'StoreProvider doit garder listener, submitPaymentProof, approvePayment et rejectPayment'
    );
    assert.ok(storeSrc.includes('const togglePilot ='), 'togglePilot (essai gratuit 30j) reste disponible');

    for (const viewFile of [
      'src/views/HomeView.tsx',
      'src/views/MerchantDashboardView.tsx',
      'src/views/AdminDashboardView.tsx'
    ]) {
      const viewSrc = fs.readFileSync(path.resolve(viewFile), 'utf8');
      assert.ok(viewSrc.includes('isPilotPaymentsDisabled'), `${viewFile} doit consommer isPilotPaymentsDisabled`);
      assert.ok(!/\bPILOT_PAYMENTS_DISABLED\b/.test(viewSrc), `${viewFile} ne doit plus lire PILOT_PAYMENTS_DISABLED statique`);
    }
  });

  await test('11. FAQ interactive commerçant : thèmes, recherche sans accent, mode pilote & checklist', () => {
    const items = buildMerchantFaqItems({
      storeSlug: 'atelier-lome',
      whatsappNumber: '+22890123456',
      publishedProductsCount: 2,
      maxProducts: 10,
      maxImagesPerProduct: 2,
      planLabel: 'FREE',
      isPilotPaymentsDisabled: true
    });
    assert.equal(items.length, 12);
    assert.equal(filterMerchantFaqItems(items, 'boutique', '').length, 4);
    assert.equal(filterMerchantFaqItems(items, 'stock', '').length, 4);
    assert.equal(filterMerchantFaqItems(items, 'whatsapp', '').length, 4);

    // Recherche insensible aux accents
    const bannerMatches = filterMerchantFaqItems(items, 'all', 'banniere');
    assert.ok(bannerMatches.some((i) => i.id === 'store-visuals'));
    const stockMatches = filterMerchantFaqItems(items, 'stock', 'deduction');
    assert.ok(stockMatches.some((i) => i.id === 'stock-auto-sync'));
    const waMatches = filterMerchantFaqItems(items, 'whatsapp', '228');
    assert.ok(waMatches.some((i) => i.id === 'whatsapp-format'));
    assert.equal(filterMerchantFaqItems(items, 'all', 'termeintrouvablexyz').length, 0);

    // Checklist de préparation réelle (0/3 puis 3/3)
    const emptySteps = computeMerchantReadiness(
      { description: '', logoUrl: '', bannerUrl: '', neighborhood: '', whatsappNumber: '123' },
      []
    );
    assert.equal(emptySteps.filter((s) => s.completed).length, 0);

    const readySteps = computeMerchantReadiness(
      {
        description: 'Mode wax artisanale fabriquée à Lomé.',
        logoUrl: '',
        bannerUrl: '',
        neighborhood: 'Tokoin',
        whatsappNumber: '+22890123456'
      },
      [
        { isPublished: true, stockQuantity: 5, hasVariants: false },
        {
          isPublished: true,
          stockQuantity: 0,
          hasVariants: true,
          variants: [{ id: 'v1', combination: { Taille: 'M' }, stockQuantity: 2, reservedQuantity: 0 }]
        }
      ]
    );
    assert.equal(readySteps.filter((s) => s.completed).length, 3);
    assert.ok(readySteps[1].detail.includes('2 en stock'));
  });

  await test('12. Guide de démarrage rapide : progression checklist 0/5 -> 5/5 et prochaine étape', () => {
    const noStore = computeQuickStartSummary({ store: null, products: [] });
    assert.equal(noStore.completedCount, 0);
    assert.equal(noStore.totalCount, 5);
    assert.equal(noStore.percent, 0);
    assert.equal(noStore.nextStepId, 'create_store');
    assert.equal(noStore.recommendedTutorialId, 'storefront-share');
    assert.equal(noStore.allCompleted, false);
    assert.ok(noStore.steps.every((s) => Boolean(s.tutorialId) && Boolean(s.tutorialDuration)));

    const partial = computeQuickStartSummary({
      store: {
        name: 'Atelier Lomé',
        slug: 'atelier-lome',
        description: '',
        logoUrl: '',
        bannerUrl: '',
        neighborhood: 'Tokoin',
        whatsappNumber: '+22890123456'
      },
      products: [{ isPublished: false, stockQuantity: 4, hasVariants: false }]
    });
    assert.equal(partial.completedCount, 2);
    assert.equal(partial.percent, 40);
    assert.equal(partial.nextStepId, 'add_product');
    assert.equal(partial.recommendedTutorialId, 'stock-management');

    const complete = computeQuickStartSummary({
      store: {
        name: 'Atelier Lomé',
        slug: 'atelier-lome',
        description: 'Vêtements et accessoires wax faits main à Lomé.',
        logoUrl: '',
        bannerUrl: '',
        neighborhood: 'Tokoin',
        whatsappNumber: '+22890123456',
        floozNumber: '+22897112233'
      },
      products: [
        {
          isPublished: true,
          stockQuantity: 0,
          hasVariants: true,
          variants: [{ id: 'v1', combination: { Taille: 'L' }, stockQuantity: 3, reservedQuantity: 0 }]
        }
      ],
      hasSharedStore: true
    });
    assert.equal(complete.completedCount, 5);
    assert.equal(complete.percent, 100);
    assert.equal(complete.nextStepId, null);
    assert.equal(complete.recommendedTutorialId, 'flooz-payments');
    assert.equal(complete.allCompleted, true);
  });

  await test('13. Apprendre à utiliser MINISTORE : tutoriels Flooz/stock & liste blanche liens vidéo HTTPS', () => {
    const tutos = buildMerchantTutorials({
      storeName: 'Atelier Lomé',
      storeSlug: 'atelier-lome',
      whatsappNumber: '+22890123456',
      floozNumber: '+22897123456',
      maxProducts: 10,
      maxImagesPerProduct: 2,
      planLabel: 'FREE',
      isPilotPaymentsDisabled: true
    });
    assert.equal(tutos.length, 4);
    assert.equal(tutos[0].id, 'flooz-payments');
    assert.equal(tutos[1].id, 'stock-management');
    assert.equal(filterMerchantTutorials(tutos, 'paiements').length, 1);
    assert.equal(filterMerchantTutorials(tutos, 'stock').length, 1);

    // Liens autorisés (convertis en embed privacy-enhanced)
    const ytWatch = parseSafeTutorialVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.deepEqual(ytWatch, {
      kind: 'iframe',
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
      providerLabel: 'YouTube'
    });
    const ytShort = parseSafeTutorialVideoUrl('https://youtu.be/dQw4w9WgXcQ?t=10');
    assert.equal(ytShort?.src, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
    const vimeo = parseSafeTutorialVideoUrl('https://vimeo.com/123456789');
    assert.equal(vimeo?.src, 'https://player.vimeo.com/video/123456789?dnt=1');
    const cloudMp4 = parseSafeTutorialVideoUrl('https://res.cloudinary.com/demo/video/upload/v1/tuto_flooz.mp4');
    assert.equal(cloudMp4?.kind, 'video');

    // Liens dangereux / non autorisés rejetés
    assert.equal(parseSafeTutorialVideoUrl('http://www.youtube.com/watch?v=dQw4w9WgXcQ'), null);
    assert.equal(parseSafeTutorialVideoUrl('javascript:alert(1)'), null);
    assert.equal(parseSafeTutorialVideoUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(parseSafeTutorialVideoUrl('https://evil.example.com/embed/123'), null);
    assert.equal(parseSafeTutorialVideoUrl('https://www.youtube.com/watch?v=bad'), null);
  });

  await test('14. Open Graph dynamique produits/boutiques : WhatsApp/Facebook, échappement XSS & cache TTL', () => {
    // Parsing strict des routes publiques
    assert.deepEqual(parsePublicStorefrontPath('/boutique/atelier-lome'), {
      kind: 'store',
      slug: 'atelier-lome'
    });
    assert.deepEqual(parsePublicStorefrontPath('/boutique/Atelier-Lome/produit/prod_42?ref=wa'), {
      kind: 'product',
      slug: 'atelier-lome',
      productId: 'prod_42'
    });
    assert.equal(parsePublicStorefrontPath('/boutique/../etc/passwd'), null);
    assert.equal(parsePublicStorefrontPath('/boutique/atelier/produit/bad id!'), null);
    assert.equal(parsePublicStorefrontPath('/suivi/CMD-999'), null);

    // Sanitisation baseUrl contre injection d'en-tête Host
    assert.equal(sanitizeBaseUrl('https://ministore-togo.ai.studio/'), 'https://ministore-togo.ai.studio');
    assert.equal(sanitizeBaseUrl('javascript:alert(1)'), 'https://ministore-togo.ai.studio');

    // Optimisation image Cloudinary pour aperçus WhatsApp / Facebook + rejet URL dangereuses
    const cloudImg = resolveSafeAbsoluteImageUrl(
      'https://res.cloudinary.com/bzvveaf3/image/upload/f_auto,q_auto/v1/ministore/p1.webp',
      'https://ministore-togo.ai.studio'
    );
    assert.ok(cloudImg.includes('/image/upload/c_limit,w_1200,h_630,f_jpg,q_auto/'));
    assert.equal(
      resolveSafeAbsoluteImageUrl('/assets/ministore-logo.png', 'https://ministore-togo.ai.studio'),
      'https://ministore-togo.ai.studio/assets/ministore-logo.png'
    );
    assert.equal(
      resolveSafeAbsoluteImageUrl('javascript:alert(1)', 'https://ministore-togo.ai.studio'),
      'https://ministore-togo.ai.studio/assets/ministore-logo.png'
    );
    assert.equal(
      resolveSafeAbsoluteImageUrl('http://insecure.example.com/a.jpg', 'https://ministore-togo.ai.studio'),
      'https://ministore-togo.ai.studio/assets/ministore-logo.png'
    );

    // Génération meta Produit avec variantes + échappement XSS strict (attributs + JSON-LD)
    const maliciousProduct = {
      id: 'prod_wax_1',
      title: 'Robe Wax "Royale" </script><script>alert(1)</script>',
      description: 'Coton 100% <img src=x onerror=alert(1)> cousu à Lomé.',
      category: 'Mode',
      priceXOF: 18500,
      hasVariants: true,
      variants: [
        { priceXOF: 15000, stockQuantity: 0 },
        { priceXOF: 17500, stockQuantity: 3 }
      ],
      images: [
        { url: 'https://res.cloudinary.com/bzvveaf3/image/upload/f_auto,q_auto/v1/robe.png', isMain: true }
      ]
    };
    const publicStore = {
      name: 'Atelier Kente',
      slug: 'atelier-kente',
      city: 'Lomé',
      neighborhood: 'Tokoin',
      description: 'Créations togolaises faites main.'
    };

    const prodMeta = buildProductSeoMeta(maliciousProduct, publicStore, 'https://ministore-togo.ai.studio');
    assert.equal(prodMeta.ogType, 'product');
    assert.equal(prodMeta.productMeta?.priceCurrency, 'XOF');
    assert.equal(prodMeta.productMeta?.priceAmount, '15000');
    assert.equal(prodMeta.productMeta?.availability, 'in stock');
    assert.equal(
      prodMeta.canonicalUrl,
      'https://ministore-togo.ai.studio/boutique/atelier-kente/produit/prod_wax_1'
    );

    const template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const rendered = injectSeoMetaIntoHtml(template, prodMeta);
    // Pas de balise <script> brute injectée ni de fermeture </script> dans le JSON-LD
    assert.equal(rendered.includes('<script>alert(1)</script>'), false);
    assert.equal(rendered.includes('<img src=x'), false);
    assert.ok(rendered.includes('\\u003c/script\\u003e'));
    // Un seul og:title (pas de doublon après remplacement du bloc SEO)
    const ogTitleMatches = rendered.match(/property="og:title"/g) || [];
    assert.equal(ogTitleMatches.length, 1);
    assert.ok(rendered.includes('property="product:price:amount" content="15000"'));
    assert.ok(rendered.includes('property="product:price:currency" content="XOF"'));
    assert.ok(rendered.includes('property="product:availability" content="in stock"'));

    // Store meta & default meta
    const storeMeta = buildStoreSeoMeta(publicStore, 'https://ministore-togo.ai.studio');
    assert.equal(storeMeta.ogType, 'website');
    assert.equal(storeMeta.canonicalUrl, 'https://ministore-togo.ai.studio/boutique/atelier-kente');
    const defMeta = buildDefaultSeoMeta('https://ministore-togo.ai.studio', '/');
    assert.equal(defMeta.ogImage, 'https://ministore-togo.ai.studio/assets/ministore-logo.png');

    // Cache TTL borné
    const cache = new OgMetaCache(1000, 2);
    cache.set('k1', storeMeta, 100);
    cache.set('k2', prodMeta, 100);
    cache.set('k3', defMeta, 100);
    assert.equal(cache.size, 2);
    assert.equal(cache.get('k1', 200).hit, false);
    assert.equal(cache.get('k2', 200).hit, true);
    assert.equal(cache.get('k2', 1200).hit, false);
    assert.ok(rendered.includes('<noscript><main>'));
    assert.ok(rendered.includes('<h1>Robe Wax &quot;Royale&quot;'));
    assert.ok(rendered.includes('name="robots" content="index, follow"'));
  });

  await test('15. Audit SEO technique & Diagnostic commerçant : origin canonique, 301, sitemap, noindex & réseaux sociaux', () => {
    // 1. Rejet d'un ancien APP_URL Cloud Run (nufia-market-*) en production + protection Host spoofing
    assert.equal(
      resolveCanonicalOrigin({
        environment: 'production',
        configuredAppUrl: 'https://nufia-market-36774460576.europe-west2.run.app',
        forwardedHost: 'ministore-togo.ai.studio'
      }),
      CANONICAL_PRODUCTION_ORIGIN
    );
    assert.equal(
      resolveCanonicalOrigin({
        environment: 'production',
        configuredAppUrl: 'https://nufia-market-36774460576.europe-west2.run.app',
        forwardedHost: 'evil.example.com'
      }),
      CANONICAL_PRODUCTION_ORIGIN
    );
    assert.equal(
      resolveCanonicalOrigin({
        environment: 'production',
        forwardedHost: 'www.ministore-togo.ai.studio'
      }),
      CANONICAL_PRODUCTION_ORIGIN
    );

    // 2. Redirections 301 anti-duplication (slash final & majuscules)
    assert.equal(getCanonicalRedirectPath('/boutique/atelier-lome/'), '/boutique/atelier-lome');
    assert.equal(
      getCanonicalRedirectPath('/boutique/Atelier-Lome/produit/prod_1/'),
      '/boutique/atelier-lome/produit/prod_1'
    );
    assert.equal(getCanonicalRedirectPath('/boutique/atelier-lome'), null);
    assert.equal(getCanonicalRedirectPath('/boutique/atelier-lome/produit/prod_1'), null);

    // 3. Protection noindex des pages privées
    assert.equal(isPrivateNoIndexPath('/suivi/CMD-123'), true);
    assert.equal(isPrivateNoIndexPath('/compte'), true);
    assert.equal(isPrivateNoIndexPath('/api/health'), true);
    assert.equal(isPrivateNoIndexPath('/admin'), true);
    assert.equal(isPrivateNoIndexPath('/boutique/atelier-lome'), false);
    assert.equal(isPrivateNoIndexPath('/'), false);

    // 4. Sitemap XML dédupliqué et échappé
    const xml = buildSitemapXml([
      { loc: 'https://ministore-togo.ai.studio/', changefreq: 'daily', priority: '1.0' },
      { loc: 'https://ministore-togo.ai.studio/', changefreq: 'daily', priority: '1.0' },
      {
        loc: 'https://ministore-togo.ai.studio/boutique/atelier-lome/produit/p1?a=1&b=2',
        lastmod: '2026-12-05T10:00:00Z',
        changefreq: 'weekly',
        priority: '0.7'
      }
    ]);
    assert.equal((xml.match(/<url>/g) || []).length, 2);
    assert.ok(xml.includes('&amp;b=2'));
    assert.ok(xml.includes('<lastmod>2026-12-05</lastmod>'));

    // 5. Validation stricte des URLs réseaux sociaux (HTTPS uniquement)
    assert.equal(
      validateSafeSocialUrl('facebook', 'https://www.facebook.com/atelierlome'),
      'https://www.facebook.com/atelierlome'
    );
    assert.equal(validateSafeSocialUrl('facebook', 'http://www.facebook.com/atelierlome'), null);
    assert.equal(validateSafeSocialUrl('instagram', 'https://evil.example.com/atelier'), null);
    assert.equal(validateSafeSocialUrl('tiktok', 'javascript:alert(1)'), null);
    assert.equal(validateSafeSocialUrl('tiktok', 'https://www.tiktok.com/@atelierlome'), 'https://www.tiktok.com/@atelierlome');

    // 6. Diagnostic SEO commerçant : incomplet vs optimisé
    const weak = computeMerchantSeoDiagnostic({
      store: {
        name: 'Shop',
        slug: 'shop',
        description: '',
        sector: 'vetements',
        whatsappNumber: '123',
        city: 'Lomé',
        neighborhood: '',
        isActive: false
      },
      products: []
    });
    assert.ok(weak.score < 35);
    assert.ok(weak.suggestedDescription.includes('Lomé'));

    const strong = computeMerchantSeoDiagnostic({
      store: {
        name: 'Atelier Kente Lomé',
        slug: 'atelier-kente-lome',
        description:
          'Mode wax et tenues artisanales cousues à Tokoin, Lomé. Livraison rapide partout au Togo et paiement Flooz ou Mixx.',
        sector: 'vetements',
        logoUrl: 'https://res.cloudinary.com/bzvveaf3/image/upload/v1/logo.png',
        bannerUrl: 'https://res.cloudinary.com/bzvveaf3/image/upload/v1/banner.jpg',
        whatsappNumber: '+22890123456',
        city: 'Lomé',
        neighborhood: 'Tokoin',
        floozNumber: '+22897123456',
        isActive: true
      },
      products: [
        {
          id: 'p1',
          title: 'Robe Wax Royale',
          description: 'Coton wax 100% cousu main à Lomé, disponible du S au XL.',
          category: 'Robes',
          isPublished: true,
          priceXOF: 18000,
          stockQuantity: 4,
          hasVariants: false,
          images: [{ id: 'i1', url: 'https://res.cloudinary.com/bzvveaf3/image/upload/v1/robe.jpg', isMain: true }]
        }
      ],
      socialLinks: {
        facebook: 'https://www.facebook.com/atelierkente',
        instagram: 'https://www.instagram.com/atelierkente'
      }
    });
    assert.equal(strong.score, 100);
    assert.equal(strong.gradeLabel, 'Excellent');
  });

  await test('16. Durcissement sauvegarde boutique Firestore : patch partiel strict & erreurs sans fuite PII', () => {
    // 1. Nettoyage strict du slug (majuscules, accents, caractères spéciaux, max 60, tirets finaux, rejet URLs)
    assert.equal(sanitizeStoreSlug('  Atelier_Lomé!! '), 'atelier-lom');
    assert.equal(slugifyStoreName('Atelier Wax Lomé & Kara'), 'atelier-wax-lome-kara');
    assert.equal(sanitizeStoreSlug('---Boutique--Test---'), 'boutique-test');
    assert.equal(isUrlLikeStoreSlug('https://chat.whatsapp.com/GsvcX2r9uBb'), true);
    assert.equal(isUrlLikeStoreSlug('www.facebook.com/maboutique'), true);
    assert.equal(isUrlLikeStoreSlug('httpschatwhatsappcomgsvcx2r9ubb'), true);
    assert.equal(isUrlLikeStoreSlug('atelier-wax-lome'), false);
    assert.equal(FACEBOOK_LOGIN_ENABLED, false);
    const longSlug = sanitizeStoreSlug('a'.repeat(59) + '-extra-chars-beyond-sixty');
    assert.ok(longSlug.length <= 60);
    assert.equal(longSlug.endsWith('-'), false);

    // 2. Patch partiel strict : exclut les champs immuables & clés héritées de localStorage
    const dirtyStore = {
      id: 'store_abc',
      ownerId: 'uid_secret_123',
      ownerEmail: 'merchant@example.com',
      name: '  Lomé\nTogo Shop  ',
      slug: 'LomeTogo',
      description: '  Boutique officielle à Lomé.  ',
      sector: 'secteur_invalide' as Store['sector'],
      logoUrl: 'https://res.cloudinary.com/bzvveaf3/image/upload/v1/logo.png',
      bannerUrl: '',
      whatsappNumber: '+22890123456',
      callNumber: '+22890123456',
      city: 'L', // < 2 caractères -> fallback 'Lomé' conforme à firestore.rules
      neighborhood: 'Tokoin',
      addressDetails: 'Près du CHU',
      floozNumber: '+22897123456',
      mixxNumber: '+22891123456',
      deliverySettings: {
        pickupEnabled: true,
        pickupAddress: '   ',
        homeDeliveryEnabled: true,
        zones: Array.from({ length: 35 }, (_, i) => ({
          id: `z_${i}`,
          name: `Zone ${i}`,
          feeXOF: i === 0 ? -500 : 1200.6,
          estimatedTime: '2h'
        })),
        extraLegacyFlag: true
      } as unknown as Store['deliverySettings'],
      subscription: {
        plan: 'business',
        status: 'active',
        maxProducts: 999,
        monthlyPriceXOF: 3000,
        yearlyPriceXOF: 30000
      },
      metrics: {
        totalOrders: 42,
        totalRevenueXOF: 950000,
        viewsCount: 1200,
        ratingAvg: 4.9,
        reviewCount: 18
      },
      isActive: true,
      createdAt: '2026-01-10T10:00:00.000Z',
      updatedAt: 'invalid-date',
      unknownLegacyKey: 'should-be-stripped'
    } as unknown as Store;

    const patch = buildStoreSettingsUpdatePayload(dirtyStore, '2026-12-06T12:00:00.000Z');
    assert.deepEqual(
      Object.keys(patch).sort(),
      [...STORE_MUTABLE_SETTINGS_KEYS].sort()
    );
    assert.equal('id' in patch, false);
    assert.equal('ownerId' in patch, false);
    assert.equal('ownerEmail' in patch, false);
    assert.equal('subscription' in patch, false);
    assert.equal('metrics' in patch, false);
    assert.equal('createdAt' in patch, false);
    assert.equal('unknownLegacyKey' in patch, false);
    assert.equal(patch.name, 'Lomé Togo Shop');
    assert.equal(patch.slug, 'lometogo');
    assert.equal(patch.sector, 'autres');
    assert.equal(patch.city, 'Lomé');
    assert.equal(patch.deliverySettings.pickupAddress, 'Retrait en boutique');
    assert.equal(patch.deliverySettings.zones.length, 30);
    assert.equal(patch.deliverySettings.zones[0].feeXOF, 0);
    assert.equal(patch.deliverySettings.zones[1].feeXOF, 1201);
    assert.equal('extraLegacyFlag' in (patch.deliverySettings as unknown as Record<string, unknown>), false);

    // 3. Rejet des URLs d'images dangereuses ou trop longues
    assert.throws(
      () => buildStoreSettingsUpdatePayload({ ...dirtyStore, logoUrl: 'javascript:alert(1)' }),
      /URL du logo invalide/
    );
    assert.throws(
      () => buildStoreSettingsUpdatePayload({ ...dirtyStore, bannerUrl: 'http://insecure.example.com/b.jpg' }),
      /URL de la bannière invalide/
    );
    assert.throws(
      () =>
        buildStoreSettingsUpdatePayload({
          ...dirtyStore,
          logoUrl: 'https://res.cloudinary.com/bzvveaf3/' + 'x'.repeat(1000)
        }),
      /URL du logo invalide/
    );

    // 4. Classification d'erreurs Firestore + décodage enveloppe JSON sans exposer PII/authInfo
    const wrappedPermErr = new Error(
      JSON.stringify({
        error: 'Missing or insufficient permissions.',
        operationType: 'update',
        path: 'stores/store_abc',
        authInfo: { userId: 'uid_secret_123', email: 'prive@example.com' }
      })
    );
    const formattedPerm = formatStoreSaveFirestoreError(wrappedPermErr, { isUpdate: true });
    assert.ok(formattedPerm.includes('[permission-denied]'));
    assert.equal(formattedPerm.includes('uid_secret_123'), false);
    assert.equal(formattedPerm.includes('prive@example.com'), false);

    assert.ok(formatStoreSaveFirestoreError({ code: 'not-found', message: 'No document to update' }, { isUpdate: true }).includes('[not-found]'));
    assert.ok(formatStoreSaveFirestoreError({ code: 'already-exists', message: '' }, { isUpdate: false }).includes('[already-exists]'));
    assert.ok(formatStoreSaveFirestoreError({ code: 'resource-exhausted', message: 'Quota exceeded' }, { isUpdate: true }).includes('[quota-exceeded]'));
    assert.ok(formatStoreSaveFirestoreError({ code: 'unauthenticated', message: '' }, { isUpdate: true }).includes('[unauthenticated]'));
    assert.ok(formatStoreSaveFirestoreError({ code: 'unavailable', message: 'client is offline' }, { isUpdate: true }).includes('[unavailable]'));
    assert.ok(formatStoreSaveFirestoreError({ code: 'invalid-argument', message: 'Unsupported field value' }, { isUpdate: true }).includes('[invalid-argument]'));
    assert.ok(formatStoreSaveFirestoreError(new Error('unexpected failure'), { isUpdate: true }).includes('[write-error]'));

    // Préservation des erreurs locales françaises
    const localErr = new Error('URL du logo invalide : utilisez une adresse sécurisée https://.');
    assert.equal(formatStoreSaveFirestoreError(localErr, { isUpdate: true }), localErr.message);

    // Vérifier que firestoreService utilise bien updateDoc et buildStoreSettingsUpdatePayload
    const fsServiceSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/firestoreService.ts'), 'utf8');
    assert.ok(fsServiceSrc.includes('buildStoreSettingsUpdatePayload'));
    assert.ok(fsServiceSrc.includes('await updateDoc(doc(db, \'stores\', store.id), sanitizedPatch)'));

    // Vérifier qu'aucune règle Firestore n'accède à un claim optionnel sans garde `'key' in request.auth.token`
    // (sinon Firestore CEL lève une erreur runtime -> permission-denied pour tous les commerçants sans claim admin)
    for (const rulesFile of ['firestore.rules', 'firestore.dev.rules']) {
      const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), rulesFile), 'utf8');
      assert.ok(
        rulesSrc.includes("'admin' in request.auth.token && request.auth.token.admin == true"),
        `${rulesFile}: request.auth.token.admin doit être protégé par 'admin' in request.auth.token`
      );
      assert.ok(
        rulesSrc.includes("'role' in request.auth.token && request.auth.token.role == 'admin'"),
        `${rulesFile}: request.auth.token.role doit être protégé par 'role' in request.auth.token`
      );
      if (rulesSrc.includes('request.auth.token.email')) {
        assert.ok(
          rulesSrc.includes("'email' in request.auth.token"),
          `${rulesFile}: request.auth.token.email doit être protégé`
        );
      }
      if (rulesSrc.includes('request.auth.token.email_verified')) {
        assert.ok(
          rulesSrc.includes("'email_verified' in request.auth.token"),
          `${rulesFile}: request.auth.token.email_verified doit être protégé`
        );
      }
    }
  });

  console.log(`\nRésultat finalisation v1 : ${passed} réussis, ${failed} échecs.\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
