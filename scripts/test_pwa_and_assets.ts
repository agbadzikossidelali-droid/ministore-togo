/**
 * MINISTORE Togo - Test automatisé PWA, Assets officiels & Fonctionnalités UI
 */
import fs from 'node:fs';
import path from 'node:path';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];
const ROOT = process.cwd();

function check(name: string, fn: () => void) {
  try {
    fn();
    results.push({ name, passed: true });
  } catch (err: any) {
    results.push({ name, passed: false, error: err?.message || String(err) });
  }
}

function assertTrue(cond: boolean, label: string) {
  if (!cond) throw new Error(`${label}: condition fausse`);
}

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const pngSig = '89504e470d0a1a0a';
  if (buf.subarray(0, 8).toString('hex') !== pngSig) {
    throw new Error(`Signature PNG invalide pour ${filePath}`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20)
  };
}

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

check('Aucune URL unsplash.com restante dans src/, public/ et index.html', () => {
  const targets = [
    ...walkFiles(path.join(ROOT, 'src')),
    ...walkFiles(path.join(ROOT, 'public')),
    path.join(ROOT, 'index.html')
  ];
  for (const file of targets) {
    if (!/\.(ts|tsx|js|jsx|html|json|css|webmanifest)$/i.test(file)) continue;
    const content = fs.readFileSync(file, 'utf8');
    assertTrue(!content.includes('unsplash.com'), `unsplash.com détecté dans ${path.relative(ROOT, file)}`);
  }
});

check('Manifest PWA valide (theme_color #0F5132, background #FDF4DE, icônes 192/512/maskable)', () => {
  const manifestPath = path.join(ROOT, 'public/manifest.webmanifest');
  assertTrue(fs.existsSync(manifestPath), 'public/manifest.webmanifest existe');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assertTrue(manifest.theme_color === '#0F5132', 'theme_color === #0F5132');
  assertTrue(manifest.background_color === '#FDF4DE', 'background_color === #FDF4DE');
  assertTrue(Array.isArray(manifest.icons), 'icons est un tableau');
  assertTrue(
    manifest.icons.some((i: any) => i.src === '/pwa-192x192.png' && i.sizes === '192x192'),
    'Icône PWA 192x192 déclarée'
  );
  assertTrue(
    manifest.icons.some((i: any) => i.src === '/pwa-512x512.png' && i.sizes === '512x512'),
    'Icône PWA 512x512 déclarée'
  );
  assertTrue(
    manifest.icons.some(
      (i: any) => i.src === '/pwa-maskable-512x512.png' && i.sizes === '512x512' && String(i.purpose).includes('maskable')
    ),
    'Icône PWA maskable 512x512 déclarée'
  );
});

check('Logo officiel, favicons et icônes PWA aux dimensions exactes', () => {
  const expectedPngs: [string, number, number][] = [
    ['public/assets/ministore-logo.png', 512, 512],
    ['public/favicon-16x16.png', 16, 16],
    ['public/favicon-32x32.png', 32, 32],
    ['public/apple-touch-icon.png', 180, 180],
    ['public/pwa-192x192.png', 192, 192],
    ['public/pwa-512x512.png', 512, 512],
    ['public/pwa-maskable-512x512.png', 512, 512]
  ];
  for (const [rel, w, h] of expectedPngs) {
    const abs = path.join(ROOT, rel);
    assertTrue(fs.existsSync(abs), `${rel} existe`);
    const dims = readPngDimensions(abs);
    assertTrue(dims.width === w && dims.height === h, `${rel} dimensions ${dims.width}x${dims.height} === ${w}x${h}`);
  }
  const icoPath = path.join(ROOT, 'public/favicon.ico');
  assertTrue(fs.existsSync(icoPath) && fs.statSync(icoPath).size > 100, 'public/favicon.ico existe et non vide');
});

check('11 visuels locaux authentiques présents dans public/assets/showcase/', () => {
  const expectedShowcase = [
    'hero-togo-commerce.jpg',
    'showcase-wax-fashion.jpg',
    'showcase-lome-electronics.jpg',
    'showcase-togo-terroir.jpg',
    'prod-wax-dress.jpg',
    'prod-leather-bag.jpg',
    'prod-woven-basket.jpg',
    'prod-tech-earbuds.jpg',
    'prod-tech-charger.jpg',
    'prod-plateau-honey.jpg',
    'prod-spices-pack.jpg'
  ];
  for (const file of expectedShowcase) {
    const abs = path.join(ROOT, 'public/assets/showcase', file);
    assertTrue(fs.existsSync(abs) && fs.statSync(abs).size > 5000, `${file} existe et > 5 Ko`);
  }
});

check('Ressources Android icônes & fond #FDF4DE alignés', () => {
  const bgVal = fs.readFileSync(path.join(ROOT, 'android/app/src/main/res/values/ic_launcher_background.xml'), 'utf8');
  assertTrue(bgVal.includes('#FDF4DE'), 'ic_launcher_background.xml utilise #FDF4DE');
  const mipmapLauncher = path.join(ROOT, 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png');
  assertTrue(fs.existsSync(mipmapLauncher) && fs.statSync(mipmapLauncher).size > 1000, 'mipmap-xxxhdpi/ic_launcher.png existe');
});

check('Configuration VitePWA NetworkOnly API & Firebase + Cache-Control sw.js', () => {
  const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
  assertTrue(viteCfg.includes('VitePWA('), 'VitePWA configuré');
  assertTrue(viteCfg.includes("handler: 'NetworkOnly'"), 'Stratégie NetworkOnly présente');
  assertTrue(viteCfg.includes('googleapis.com'), 'googleapis exclu du cache');
  assertTrue(viteCfg.includes('firebaseapp.com'), 'firebaseapp exclu du cache');

  const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
  assertTrue(serverTs.includes('sw.js') && serverTs.includes('no-cache'), 'En-têtes no-cache sw.js présents dans server.ts');
});

check('Composants PWA, Compte client (/compte), Aperçu produit & Multi-photos intégrés', () => {
  assertTrue(fs.existsSync(path.join(ROOT, 'src/hooks/usePWAInstall.ts')), 'usePWAInstall.ts existe');
  assertTrue(fs.existsSync(path.join(ROOT, 'src/components/PWAInstallButton.tsx')), 'PWAInstallButton.tsx existe');
  assertTrue(fs.existsSync(path.join(ROOT, 'src/components/OfflineIndicator.tsx')), 'OfflineIndicator.tsx existe');
  assertTrue(fs.existsSync(path.join(ROOT, 'src/views/AccountView.tsx')), 'AccountView.tsx existe');

  const merchantView = fs.readFileSync(path.join(ROOT, 'src/views/MerchantDashboardView.tsx'), 'utf8');
  assertTrue(merchantView.includes('maxImagesPerProduct'), 'Quota maxImagesPerProduct appliqué');
  assertTrue(merchantView.includes('prodImages'), 'Multi-images prodImages géré');

  const productCard = fs.readFileSync(path.join(ROOT, 'src/components/ProductCard.tsx'), 'utf8');
  assertTrue(productCard.includes('isQuickViewOpen'), 'Modale aperçu rapide produit présente');
});

console.log('\n=== MINISTORE TOGO — TESTS PWA & ASSETS ===');
let failed = 0;
for (const r of results) {
  if (r.passed) {
    console.log(`✅ ${r.name}`);
  } else {
    failed++;
    console.error(`❌ ${r.name}: ${r.error}`);
  }
}
console.log(`\nRésultat: ${results.length - failed}/${results.length} réussi(s).`);
if (failed > 0) process.exit(1);
