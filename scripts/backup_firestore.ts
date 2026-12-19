import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Firestore, QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { getAdminFirestore, getFirebaseAdminStatus } from '../server/firebaseAdmin.ts';

/**
 * SCRIPT DE SAUVEGARDE FIRESTORE — LECTURE SEULE (COMPATIBLE SPARK)
 *
 * RÈGLES DE SÉCURITÉ :
 * - Strictement lecture seule (aucune écriture/suppression/migration).
 * - Ne s'exécute réellement que si le drapeau explicite `--confirm-backup` est fourni.
 * - Paginé par lots de 200 documents maximum.
 * - Plafonné par `MAX_READS` pour protéger le quota quotidien Spark (50 000 lectures/jour).
 * - Refuse d'écraser un répertoire d'export existant.
 * - Écrit uniquement dans `.backups_checkpoint/` (exclu de Git via `.gitignore`).
 * - Protège les données personnelles (permissions fichier restrictives 0o700/0o600,
 *   option `--redact-pii` pour masquer les champs sensibles si nécessaire, et zéro PII dans stdout).
 */

const DEFAULT_PAGE_SIZE = 200;
const DEFAULT_MAX_READS = 15000;
const SPARK_HARD_READ_CEILING = 40000;

const PII_KEYS = new Set([
  'email',
  'ownerEmail',
  'merchantEmail',
  'phone',
  'phoneNumber',
  'senderPhoneNumber',
  'whatsappNumber',
  'callNumber',
  'address',
  'addressDetails',
  'neighborhood',
  'displayName',
  'fullName',
  'customerName',
  'screenshotProofUrl'
]);

export interface BackupOptions {
  confirmBackup: boolean;
  redactPii: boolean;
  maxReads: number;
  pageSize: number;
  outputBaseDir: string;
}

export interface CollectionExportStats {
  path: string;
  documentsExported: number;
  readsConsumed: number;
  truncatedByMaxReads: boolean;
  error: string | null;
}

function parseCliArgs(argv: string[]): BackupOptions {
  const confirmBackup = argv.includes('--confirm-backup');
  const redactPii = argv.includes('--redact-pii');

  const maxReadsArg = argv.find((a) => a.startsWith('--max-reads='));
  const rawMax = maxReadsArg
    ? Number(maxReadsArg.split('=')[1])
    : Number(process.env.BACKUP_MAX_READS || DEFAULT_MAX_READS);

  if (!Number.isFinite(rawMax) || rawMax <= 0 || rawMax > SPARK_HARD_READ_CEILING) {
    throw new Error(
      `MAX_READS invalide (${rawMax}). Valeur autorisée : entre 1 et ${SPARK_HARD_READ_CEILING}.`
    );
  }

  const pageSizeArg = argv.find((a) => a.startsWith('--page-size='));
  const rawPage = pageSizeArg ? Number(pageSizeArg.split('=')[1]) : DEFAULT_PAGE_SIZE;
  if (!Number.isFinite(rawPage) || rawPage <= 0 || rawPage > 500) {
    throw new Error(`pageSize invalide (${rawPage}). Valeur autorisée : 1..500.`);
  }

  const outputBaseDir = path.resolve(process.cwd(), '.backups_checkpoint');

  return {
    confirmBackup,
    redactPii,
    maxReads: Math.floor(rawMax),
    pageSize: Math.floor(rawPage),
    outputBaseDir
  };
}

function redactSensitiveFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveFields(item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (PII_KEYS.has(k)) {
        const hash = crypto
          .createHash('sha256')
          .update(String(v ?? ''))
          .digest('hex')
          .slice(0, 10);
        out[k] = `[REDACTED:${hash}]`;
      } else {
        out[k] = redactSensitiveFields(v);
      }
    }
    return out;
  }
  return value;
}

function createTimestampedBackupDir(baseDir: string): string {
  const safeBase = path.resolve(process.cwd(), '.backups_checkpoint');
  if (!baseDir.startsWith(safeBase)) {
    throw new Error('Répertoire de sauvegarde refusé : doit rester dans .backups_checkpoint/.');
  }
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true, mode: 0o700 });
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const targetDir = path.join(baseDir, `firestore-backup-${stamp}`);
  if (fs.existsSync(targetDir)) {
    throw new Error(`Refus d’écraser un répertoire d’export existant : ${targetDir}`);
  }
  fs.mkdirSync(targetDir, { recursive: false, mode: 0o700 });
  return targetDir;
}

async function readPaginatedCollection(params: {
  db: Firestore;
  collectionPath: string;
  pageSize: number;
  remainingReads: () => number;
  consumeReads: (count: number) => void;
  redactPii: boolean;
}): Promise<{
  docs: Array<{ id: string; data: Record<string, unknown> }>;
  readsConsumed: number;
  truncatedByMaxReads: boolean;
}> {
  const docs: Array<{ id: string; data: Record<string, unknown> }> = [];
  let readsConsumed = 0;
  let lastDoc: QueryDocumentSnapshot | null = null;
  let truncatedByMaxReads = false;

  while (true) {
    const remaining = params.remainingReads();
    if (remaining <= 0) {
      truncatedByMaxReads = true;
      break;
    }

    const batchLimit = Math.min(params.pageSize, remaining);
    let query = params.db
      .collection(params.collectionPath)
      .orderBy('__name__')
      .limit(batchLimit);

    if (lastDoc) {
      query = query.startAfter(lastDoc);
    }

    const snapshot = await query.get();
    const pageReads = Math.max(1, snapshot.size);
    readsConsumed += pageReads;
    params.consumeReads(pageReads);

    if (snapshot.empty) {
      break;
    }

    for (const docSnap of snapshot.docs) {
      const rawData = docSnap.data() as Record<string, unknown>;
      const safeData = (
        params.redactPii ? redactSensitiveFields(rawData) : rawData
      ) as Record<string, unknown>;
      docs.push({ id: docSnap.id, data: safeData });
    }

    lastDoc = snapshot.docs[snapshot.docs.length - 1];
    if (snapshot.size < batchLimit) {
      break;
    }
  }

  return { docs, readsConsumed, truncatedByMaxReads };
}

function writeProtectedJsonFile(filePath: string, payload: unknown): void {
  if (fs.existsSync(filePath)) {
    throw new Error(`Refus d’écrasement du fichier existant : ${filePath}`);
  }
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
    flag: 'wx'
  });
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2));

  console.log('=== MINISTORE TOGO — BACKUP FIRESTORE (LECTURE SEULE) ===');
  console.log(`Mode : ${options.confirmBackup ? 'EXECUTION LECTURE SEULE' : 'SIMULATION DRY-RUN (aucune lecture Firestore)'}`);
  console.log(`Plafond MAX_READS : ${options.maxReads} | Taille de page : ${options.pageSize} | PII rédigées : ${options.redactPii}`);

  if (!options.confirmBackup) {
    console.log(
      'Aucune opération Firestore exécutée. Ajoutez --confirm-backup uniquement après validation explicite.'
    );
    return;
  }

  const adminStatus = getFirebaseAdminStatus();
  if (!adminStatus.initialized) {
    throw new Error(
      `Firebase Admin non initialisé (${adminStatus.initializationErrorCode || 'UNKNOWN'}) : ${adminStatus.initializationErrorMessage}`
    );
  }

  const db = getAdminFirestore();
  const backupDir = createTimestampedBackupDir(options.outputBaseDir);

  let totalReads = 0;
  const remainingReads = () => Math.max(0, options.maxReads - totalReads);
  const consumeReads = (n: number) => {
    totalReads += n;
  };

  const stats: CollectionExportStats[] = [];
  const rootCollections = ['users', 'admins', 'stores', 'orderTracking', 'subscriptionPayments'];
  const storeIds: string[] = [];
  let hasAnyError = false;

  for (const colName of rootCollections) {
    try {
      const res = await readPaginatedCollection({
        db,
        collectionPath: colName,
        pageSize: options.pageSize,
        remainingReads,
        consumeReads,
        redactPii: options.redactPii
      });
      if (colName === 'stores') {
        for (const d of res.docs) storeIds.push(d.id);
      }
      writeProtectedJsonFile(path.join(backupDir, `${colName}.json`), res.docs);
      stats.push({
        path: colName,
        documentsExported: res.docs.length,
        readsConsumed: res.readsConsumed,
        truncatedByMaxReads: res.truncatedByMaxReads,
        error: null
      });
    } catch (err) {
      hasAnyError = true;
      stats.push({
        path: colName,
        documentsExported: 0,
        readsConsumed: 0,
        truncatedByMaxReads: false,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }

  const subCollections = ['private', 'products', 'orders', 'reviews'];
  for (const storeId of storeIds) {
    const storeBackupDir = path.join(backupDir, 'stores_subcollections', storeId);
    fs.mkdirSync(storeBackupDir, { recursive: true, mode: 0o700 });

    for (const subCol of subCollections) {
      const colPath = `stores/${storeId}/${subCol}`;
      try {
        const res = await readPaginatedCollection({
          db,
          collectionPath: colPath,
          pageSize: options.pageSize,
          remainingReads,
          consumeReads,
          redactPii: options.redactPii
        });
        writeProtectedJsonFile(path.join(storeBackupDir, `${subCol}.json`), res.docs);
        stats.push({
          path: colPath,
          documentsExported: res.docs.length,
          readsConsumed: res.readsConsumed,
          truncatedByMaxReads: res.truncatedByMaxReads,
          error: null
        });
      } catch (err) {
        hasAnyError = true;
        stats.push({
          path: colPath,
          documentsExported: 0,
          readsConsumed: 0,
          truncatedByMaxReads: false,
          error: err instanceof Error ? err.message : String(err)
        });
      }
    }
  }

  const manifest = {
    createdAt: new Date().toISOString(),
    projectId: adminStatus.projectId,
    databaseId: adminStatus.databaseId,
    redactPii: options.redactPii,
    maxReadsLimit: options.maxReads,
    totalReadsConsumed: totalReads,
    truncated: stats.some((s) => s.truncatedByMaxReads),
    hasErrors: hasAnyError,
    collections: stats
  };

  writeProtectedJsonFile(path.join(backupDir, 'manifest.json'), manifest);
  console.log(`Export terminé dans ${path.relative(process.cwd(), backupDir)} (lectures totales : ${totalReads}).`);

  if (hasAnyError || manifest.truncated) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Échec backup_firestore:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
