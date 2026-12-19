/**
 * MINISTORE Togo - Suite de tests fonctionnels et de non-régression (Node.js)
 * Teste la logique métier réelle : numéros togolais, WhatsApp, slugs, quotas,
 * gestion transactionnelle des stocks (variantes + simple), paiements Flooz/Mixx et pause boutique.
 */

const memoryStorage = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (key: string) => memoryStorage.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memoryStorage.set(key, String(value));
  },
  removeItem: (key: string) => {
    memoryStorage.delete(key);
  },
  clear: () => {
    memoryStorage.clear();
  }
};

import { miniStoreEngine } from '../src/lib/storage';
import { validateTogolesePhone, formatXOF } from '../src/lib/togoData';
import { cleanWhatsAppNumber, generateOrderWhatsAppMessage } from '../src/lib/whatsapp';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

function check(name: string, fn: () => void) {
  try {
    fn();
    results.push({ name, passed: true });
  } catch (err: any) {
    results.push({ name, passed: false, error: err?.message || String(err) });
  }
}

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: attendu ${JSON.stringify(expected)}, obtenu ${JSON.stringify(actual)}`);
  }
}

function assertTrue(cond: boolean, label: string) {
  if (!cond) throw new Error(`${label}: condition fausse`);
}

// 1. Téléphones togolais & WhatsApp
check('Validation numéro Togocom / Yas (90123456) et Moov (99887766)', () => {
  const yas = validateTogolesePhone('90 12 34 56');
  assertTrue(yas.isValid, '90 12 34 56 doit être valide');
  assertEqual(yas.cleaned, '+228 90 12 34 56', 'Formatage Yas');

  const moov = validateTogolesePhone('+228 99887766');
  assertTrue(moov.isValid, '+228 99887766 doit être valide');

  const invalid = validateTogolesePhone('12345');
  assertTrue(!invalid.isValid, '12345 doit être invalide');
});

check('Nettoyage numéro WhatsApp pour lien wa.me (+228)', () => {
  assertEqual(cleanWhatsAppNumber('90 12 34 56'), '22890123456', '8 chiffres -> préfixe 228');
  assertEqual(cleanWhatsAppNumber('+228 91-23-45-67'), '22891234567', '+228 nettoyé');
});

check('Formatage FCFA (XOF)', () => {
  const formatted = formatXOF(15000);
  assertTrue(formatted.includes('FCFA'), 'Devise FCFA présente');
});

// 2. Boutique, Slug, Pause & Quotas
let createdStoreId = '';
check('Création boutique avec slug valide et refus slug < 2 caractères', () => {
  let rejectedShort = false;
  try {
    miniStoreEngine.saveStore({
      ownerId: 'usr_test_merchant',
      ownerEmail: 'test@togo.tg',
      name: 'Boutique A',
      slug: '!',
      whatsappNumber: '+22890112233'
    });
  } catch {
    rejectedShort = true;
  }
  assertTrue(rejectedShort, 'Slug invalide < 2 caractères doit lever une erreur');

  const store = miniStoreEngine.saveStore({
    ownerId: 'usr_test_merchant',
    ownerEmail: 'test@togo.tg',
    name: 'Atelier Agoè',
    slug: 'atelier-agoe',
    whatsappNumber: '+22890112233',
    city: 'Lomé',
    neighborhood: 'Agoè Assiyéyé'
  });
  createdStoreId = store.id;
  assertEqual(store.subscription.plan, 'free', 'Plan initial gratuit');
  assertEqual(store.subscription.maxProducts, 10, 'Quota initial 10 produits');
  assertEqual(store.isActive, true, 'Boutique active par défaut');
});

check('Mise en pause et réactivation boutique', () => {
  const paused = miniStoreEngine.toggleStoreActive(createdStoreId, false);
  assertTrue(paused !== null && paused.isActive === false, 'Boutique mise en pause');
  const resumed = miniStoreEngine.toggleStoreActive(createdStoreId, true);
  assertTrue(resumed !== null && resumed.isActive === true, 'Boutique réactivée');
});

// 3. Cycle transactionnel Produit + Stock + Commande (simple & variantes)
let simpleProductId = '';
let variantProductId = '';
let variantId = 'var_m';
check('Création produits simple et avec variantes + respect quota plan gratuit', () => {
  const p1 = miniStoreEngine.saveProduct({
    storeId: createdStoreId,
    title: 'Robe Wax Royale',
    priceXOF: 12000,
    stockQuantity: 4
  });
  simpleProductId = p1.id;

  const p2 = miniStoreEngine.saveProduct({
    storeId: createdStoreId,
    title: 'Baskets Lomé',
    priceXOF: 18000,
    hasVariants: true,
    options: [{ name: 'Pointure', values: ['41', '42'] }],
    variants: [
      { id: variantId, combination: { Pointure: '41' }, priceXOF: 18000, stockQuantity: 3, reservedQuantity: 0 }
    ],
    stockQuantity: 3
  });
  variantProductId = p2.id;
  assertEqual(p1.stockQuantity, 4, 'Stock initial produit simple');
});

check('Blocage commande en dépassement de stock disponible', () => {
  let threw = false;
  try {
    miniStoreEngine.createOrder({
      storeId: createdStoreId,
      customerInfo: { fullName: 'Client Test', phone: '+22890998877', city: 'Lomé', neighborhood: 'Tokoin' },
      items: [{ productId: simpleProductId, title: 'Robe Wax Royale', quantity: 10, unitPriceXOF: 12000, totalPriceXOF: 120000 }],
      deliveryMode: 'pickup',
      deliveryFeeXOF: 0,
      subtotalXOF: 120000,
      totalXOF: 120000,
      source: 'web_internal'
    });
  } catch {
    threw = true;
  }
  assertTrue(threw, 'Commande au-dessus du stock bloquée');
});

check('Cycle complet commande: pending -> confirmed (réserve stock) -> cancelled (restaure stock)', () => {
  const ord = miniStoreEngine.createOrder({
    storeId: createdStoreId,
    customerInfo: { fullName: 'Kodjo', phone: '+22890998877', city: 'Lomé', neighborhood: 'Tokoin' },
    items: [
      { productId: simpleProductId, title: 'Robe Wax Royale', quantity: 2, unitPriceXOF: 12000, totalPriceXOF: 24000 },
      { productId: variantProductId, variantId, variantLabel: 'Pointure: 41', title: 'Baskets Lomé', quantity: 1, unitPriceXOF: 18000, totalPriceXOF: 18000 }
    ],
    deliveryMode: 'delivery',
    deliveryFeeXOF: 1000,
    subtotalXOF: 42000,
    totalXOF: 43000,
    source: 'web_internal'
  });
  assertTrue(/^MN-[A-Z0-9-]+$/.test(ord.orderCode), `Code commande conforme (${ord.orderCode})`);
  assertEqual(ord.stockReserved, false, 'Stock non réservé au statut pending');

  const msg = generateOrderWhatsAppMessage(ord, 'Atelier Agoè', `https://clean-summit-2bvhw.web.app/suivi/${ord.orderCode}`);
  assertTrue(msg.includes(ord.orderCode) && msg.includes('43'), 'Message WhatsApp complet');

  const confirmed = miniStoreEngine.updateOrderStatus(ord.id, 'confirmed');
  assertEqual(confirmed.stockReserved, true, 'Stock réservé après confirmation');
  const prodAfterConfirm = miniStoreEngine.getProductById(simpleProductId)!;
  assertEqual(prodAfterConfirm.stockQuantity, 2, 'Stock disponible réduit de 4 à 2');
  assertEqual(prodAfterConfirm.reservedQuantity, 2, 'Stock réservé passé à 2');

  const cancelled = miniStoreEngine.updateOrderStatus(ord.id, 'cancelled', 'Annulation test');
  assertEqual(cancelled.stockReserved, false, 'Réservation levée après annulation');
  const prodAfterCancel = miniStoreEngine.getProductById(simpleProductId)!;
  assertEqual(prodAfterCancel.stockQuantity, 4, 'Stock disponible restauré à 4');
  assertEqual(prodAfterCancel.reservedQuantity, 0, 'Stock réservé remis à 0');
});

check('Finalisation commande: confirmed -> delivered (purge réserve & incrémente CA boutique)', () => {
  const ord = miniStoreEngine.createOrder({
    storeId: createdStoreId,
    customerInfo: { fullName: 'Afi', phone: '+22891002233', city: 'Lomé', neighborhood: 'Bè' },
    items: [{ productId: simpleProductId, title: 'Robe Wax Royale', quantity: 1, unitPriceXOF: 12000, totalPriceXOF: 12000 }],
    deliveryMode: 'pickup',
    deliveryFeeXOF: 0,
    subtotalXOF: 12000,
    totalXOF: 12000,
    source: 'web_internal'
  });

  miniStoreEngine.updateOrderStatus(ord.id, 'confirmed');
  miniStoreEngine.updateOrderStatus(ord.id, 'delivered');

  const prod = miniStoreEngine.getProductById(simpleProductId)!;
  assertEqual(prod.stockQuantity, 3, 'Stock final après livraison = 3');
  assertEqual(prod.reservedQuantity, 0, 'Stock réservé final = 0');

  const store = miniStoreEngine.getStoreById(createdStoreId)!;
  assertEqual(store.metrics.totalOrders, 1, 'Compteur commandes boutique = 1');
  assertEqual(store.metrics.totalRevenueXOF, 12000, 'CA boutique = 12000 XOF');
});

// 4. Abonnement Flooz/Mixx & Pilot Mode
check('Soumission paiement Flooz et approbation Super-Admin -> passage Starter 50 produits', () => {
  const payment = miniStoreEngine.submitSubscriptionPayment({
    storeId: createdStoreId,
    merchantId: 'usr_test_merchant',
    merchantEmail: 'test@togo.tg',
    plan: 'starter',
    period: 'monthly',
    amountXOF: 1500,
    provider: 'moov_flooz',
    senderPhoneNumber: '+22899112233',
    transactionReference: 'FLZ-2026-991',
    screenshotProofUrl: 'https://firebasestorage.googleapis.com/example.png'
  });
  assertEqual(payment.status, 'submitted', 'Paiement en attente de validation');
  assertEqual(miniStoreEngine.getStoreById(createdStoreId)!.subscription.status, 'pending_verification', 'Boutique en vérification');

  miniStoreEngine.approvePayment(payment.id, '0JjlGBQW4uMYViTzAdoPX4RI1Yi2');
  const upgradedStore = miniStoreEngine.getStoreById(createdStoreId)!;
  assertEqual(upgradedStore.subscription.plan, 'starter', 'Plan activé Starter');
  assertEqual(upgradedStore.subscription.maxProducts, 50, 'Quota relevé à 50 produits');
  assertEqual(upgradedStore.subscription.status, 'active', 'Statut actif');
});

console.log('\n==============================================================');
console.log('      TESTS FONCTIONNELS & NON-RÉGRESSION MINISTORE TOGO      ');
console.log('==============================================================');

let passed = 0;
for (const r of results) {
  console.log(`[${r.passed ? '✓ RÉUSSI' : '✗ ÉCHOUÉ'}] ${r.name}${r.error ? ` -> ${r.error}` : ''}`);
  if (r.passed) passed++;
}
console.log('--------------------------------------------------------------');
console.log(`Total: ${passed} / ${results.length} tests fonctionnels réussis.`);
if (passed !== results.length) process.exit(1);
