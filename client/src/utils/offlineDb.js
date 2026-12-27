import { openDB } from 'idb';
import { normalizeBatchCode, verifyBatchAgainstAlerts } from './matchingEngine.js';

const DB_NAME = 'batchecho-offline-db';
const DB_VERSION = 1;

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('alerts')) {
        const alertStore = db.createObjectStore('alerts', { keyPath: 'id' });
        alertStore.createIndex('normalizedBatch', 'normalizedBatch', { unique: false });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('shelfBatches')) {
        db.createObjectStore('shelfBatches', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('history')) {
        db.createObjectStore('history', { keyPath: 'id' });
      }
    },
  });
}

export async function getMeta(key, fallback = null) {
  const db = await getDb();
  const row = await db.get('meta', key);
  return row ? row.value : fallback;
}

export async function setMeta(key, value) {
  const db = await getDb();
  await db.put('meta', { key, value });
}

export async function getDatasetStatus() {
  const [datasetMeta, alerts] = await Promise.all([
    getMeta('datasetInfo', null),
    getAllLocalAlerts(),
  ]);
  const thresholdDays = (await getMeta('outdatedThresholdDays', 30)) ?? 30;

  if (!datasetMeta || alerts.length === 0) {
    return {
      hasDataset: false,
      recordCount: 0,
      datasetVersion: null,
      publishedAt: null,
      lastSyncedAt: null,
      sourceSummary: null,
      versions: [],
      isOutdated: true,
      outdatedReason: 'MISSING_DATASET',
      daysSinceSync: null,
      thresholdDays,
    };
  }

  const syncRefDate = datasetMeta.lastSyncedAt || datasetMeta.publishedAt;
  const daysSinceSync = syncRefDate
    ? Math.floor((Date.now() - new Date(syncRefDate).getTime()) / (1000 * 60 * 60 * 24))
    : 0;
  const isOutdated = daysSinceSync > thresholdDays;

  return {
    hasDataset: true,
    recordCount: alerts.length,
    datasetVersion: datasetMeta.datasetVersion,
    publishedAt: datasetMeta.publishedAt,
    lastSyncedAt: datasetMeta.lastSyncedAt,
    sourceSummary: datasetMeta.sourceSummary,
    versions: datasetMeta.versions || [],
    isOutdated,
    outdatedReason: isOutdated ? 'AGE_EXCEEDED' : null,
    daysSinceSync,
    thresholdDays,
  };
}

export async function getAllLocalAlerts() {
  const db = await getDb();
  return db.getAll('alerts');
}

export async function clearLocalDatasetOnly() {
  const db = await getDb();
  await db.clear('alerts');
  await db.delete('meta', 'datasetInfo');
}

export async function getShelfBatches() {
  const db = await getDb();
  const rows = await db.getAll('shelfBatches');
  return rows.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
}

export async function saveShelfBatch(entry) {
  const db = await getDb();
  const alerts = await getAllLocalAlerts();
  const datasetInfo = await getMeta('datasetInfo', null);
  const now = new Date().toISOString();

  let checkStatus = 'UNCHECKED';
  let matchedAlertBatch = '';
  let matchedAlertSource = '';
  let matchedReason = '';

  if (alerts.length > 0) {
    const res = verifyBatchAgainstAlerts(entry, alerts);
    checkStatus = res.outcome;
    const hit = res.exactMatches[0]?.record || res.nearMatches[0]?.record || null;
    matchedAlertBatch = hit?.batchNumber || '';
    matchedAlertSource = hit?.sourceDocument || '';
    matchedReason = hit?.reasonForFailure || '';
  }

  const record = {
    id: entry.id || crypto.randomUUID(),
    shelfLocation: String(entry.shelfLocation || 'Unassigned').trim(),
    batchNumber: String(entry.batchNumber || '').trim(),
    normalizedBatch: normalizeBatchCode(entry.batchNumber),
    medicineName: String(entry.medicineName || '').trim(),
    manufacturer: String(entry.manufacturer || '').trim(),
    expiryDate: String(entry.expiryDate || '').trim(),
    lastCheckStatus: checkStatus,
    matchedAlertBatch,
    matchedAlertSource,
    matchedReason,
    lastCheckedDatasetVersion: datasetInfo?.datasetVersion || 'None',
    lastCheckedAt: alerts.length > 0 ? now : null,
    createdAt: entry.createdAt || now,
    updatedAt: now,
  };

  await db.put('shelfBatches', record);
  return record;
}

export async function deleteShelfBatch(id) {
  const db = await getDb();
  await db.delete('shelfBatches', id);
}

export async function syncShelfWithServer({ simulatedOffline = false } = {}) {
  if (simulatedOffline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    throw new Error('Cannot sync shelf backup while offline.');
  }
  const localBatches = await getShelfBatches();
  const res = await fetch(`${API_BASE_URL}/shelf/backup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ batches: localBatches }),
  });
  if (!res.ok) throw new Error(`Shelf backup failed (HTTP ${res.status})`);
  const data = await res.json();

  // Merge any remote batches back into IndexedDB
  const db = await getDb();
  const existingKeys = new Set(
    localBatches.map((b) => `${b.shelfLocation.toUpperCase()}::${b.normalizedBatch}`)
  );
  let restored = 0;
  for (const remote of data.batches || []) {
    const norm = remote.normalizedBatch || normalizeBatchCode(remote.batchNumber);
    const key = `${String(remote.shelfLocation).toUpperCase()}::${norm}`;
    if (!existingKeys.has(key)) {
      await db.put('shelfBatches', {
        ...remote,
        id: remote._id || crypto.randomUUID(),
        normalizedBatch: norm,
      });
      existingKeys.add(key);
      restored++;
    }
  }
  return { uploaded: data.added || 0, restored, totalRemote: data.total || 0 };
}

/**
 * Rechecks every saved pharmacy shelf batch against the currently cached local IndexedDB alerts.
 */
export async function recheckAllShelfBatches() {
  const db = await getDb();
  const [batches, alerts, datasetInfo] = await Promise.all([
    getShelfBatches(),
    getAllLocalAlerts(),
    getMeta('datasetInfo', null),
  ]);

  if (alerts.length === 0) {
    return {
      recheckedCount: 0,
      newlyFlagged: [],
      flaggedBatches: [],
      error: 'NO_LOCAL_DATASET',
    };
  }

  const now = new Date().toISOString();
  const newlyFlagged = [];
  const flaggedBatches = [];

  const tx = db.transaction('shelfBatches', 'readwrite');
  for (const batch of batches) {
    const prevStatus = batch.lastCheckStatus;
    const res = verifyBatchAgainstAlerts(batch, alerts);
    const hit = res.exactMatches[0]?.record || res.nearMatches[0]?.record || null;

    const updated = {
      ...batch,
      lastCheckStatus: res.outcome,
      matchedAlertBatch: hit?.batchNumber || '',
      matchedAlertSource: hit?.sourceDocument || '',
      matchedReason: hit?.reasonForFailure || '',
      lastCheckedDatasetVersion: datasetInfo?.datasetVersion || 'Unknown',
      lastCheckedAt: now,
      updatedAt: now,
    };

    await tx.store.put(updated);

    if (res.outcome === 'MATCH' || res.outcome === 'NEAR_MATCH') {
      flaggedBatches.push(updated);
      if (prevStatus !== 'MATCH' && res.outcome === 'MATCH') {
        newlyFlagged.push(updated);
      }
    }
  }
  await tx.done;

  return {
    recheckedCount: batches.length,
    newlyFlagged,
    flaggedBatches,
  };
}

/**
 * Synchronizes alerts from the backend API into IndexedDB using true monthly delta sync (?sinceVersion=)
 * when a local dataset already exists, and automatically rechecks saved pharmacy shelf batches.
 */
export async function syncAlertsFromServer({ simulatedOffline = false } = {}) {
  if (simulatedOffline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    throw new Error(
      'Device is offline. New CDSCO alerts cannot be downloaded without internet connectivity. Existing local IndexedDB data remains available for offline batch verification.'
    );
  }

  const existingMeta = await getMeta('datasetInfo', null);
  const existingAlerts = await getAllLocalAlerts();
  const canDelta = Boolean(existingMeta?.datasetVersion && existingAlerts.length > 0);
  const syncUrl = canDelta
    ? `${API_BASE_URL}/alerts/sync?sinceVersion=${encodeURIComponent(existingMeta.datasetVersion)}`
    : `${API_BASE_URL}/alerts/sync`;

  let response;
  try {
    response = await fetch(syncUrl, { cache: 'no-store' });
  } catch {
    throw new Error(
      'Unable to reach the BatchEcho sync server. Verify your network connection or start the backend API server.'
    );
  }

  if (!response.ok) {
    throw new Error(`Sync failed with HTTP ${response.status}`);
  }

  const payload = await response.json();
  const db = await getDb();

  const tx = db.transaction('alerts', 'readwrite');
  if (payload.syncMode !== 'delta') {
    await tx.store.clear();
  }
  for (const rec of payload.records || []) {
    await tx.store.put({
      ...rec,
      id: rec._id || rec.id || `${rec.normalizedBatch}_${rec.medicineName}`,
      normalizedBatch: rec.normalizedBatch || normalizeBatchCode(rec.batchNumber),
    });
  }
  await tx.done;

  const totalLocalAfter = (await getAllLocalAlerts()).length;
  const syncedAt = new Date().toISOString();
  await setMeta('datasetInfo', {
    datasetVersion: payload.datasetVersion,
    publishedAt: payload.publishedAt,
    sourceSummary: payload.sourceSummary,
    lastSyncedAt: syncedAt,
    totalRecords: totalLocalAfter,
    versions: payload.versions || [],
  });

  const recheckSummary = await recheckAllShelfBatches();

  return {
    syncMode: payload.syncMode || 'full',
    deliveredCount: payload.deliveredCount ?? (payload.records || []).length,
    deliveredPayloadBytes: payload.deliveredPayloadBytes || 0,
    fullPayloadBytes: payload.fullPayloadBytes || 0,
    datasetVersion: payload.datasetVersion,
    totalRecords: totalLocalAfter,
    syncedAt,
    recheckSummary,
  };
}

export async function getVerificationHistory(limit = 25) {
  const db = await getDb();
  const all = await db.getAll('history');
  return all
    .sort((a, b) => new Date(b.checkedAt) - new Date(a.checkedAt))
    .slice(0, limit);
}

export async function addVerificationHistory(entry) {
  const db = await getDb();
  const record = {
    id: crypto.randomUUID(),
    ...entry,
    checkedAt: entry.checkedAt || new Date().toISOString(),
  };
  await db.put('history', record);
  return record;
}

export async function clearVerificationHistory() {
  const db = await getDb();
  await db.clear('history');
}

/**
 * Populates realistic demo shelf batches and recent verification history after syncing alerts
 * so hackathon judges see a rich, ready-to-test workspace in 1 click.
 */
export async function loadDemoWorkspaceData() {
  const syncSummary = await syncAlertsFromServer({ simulatedOffline: false });
  const db = await getDb();
  await db.clear('shelfBatches');
  await db.clear('history');

  const demoShelves = [
    {
      shelfLocation: 'A1',
      batchNumber: 'GTL1317',
      medicineName: 'Calcium Carbonate 500 mg + Vitamin D3 Tablets IP (CALXIA-500)',
      manufacturer: 'M/s. Gidsha Pharmaceuticals',
      expiryDate: '11/2026',
    },
    {
      shelfLocation: 'A2',
      batchNumber: 'N400726',
      medicineName: 'Dexamethasone Sodium Phosphate Injection IP (Dexona)',
      manufacturer: 'M/s. Zydus Healthcare Limited',
      expiryDate: '11/2025',
    },
    {
      shelfLocation: 'B2',
      batchNumber: 'DEMO-PCM405',
      medicineName: 'DEMO DATA: Paracetamol Paediatric Oral Suspension IP 120 mg/5 ml',
      manufacturer: 'DEMO DATA — Synthetic Formulations Ltd.',
      expiryDate: '02/2027',
    },
    {
      shelfLocation: 'C3',
      batchNumber: 'AA013O26',
      medicineName: 'Pantoprazole for Injection BP 40 mg',
      manufacturer: 'M/s. ANG Lifesciences India Ltd.',
      expiryDate: '05/2025',
    },
    {
      shelfLocation: 'D1',
      batchNumber: 'SAFE99412',
      medicineName: 'Metformin Hydrochloride 500 mg Tablets IP',
      manufacturer: 'Generic Health Labs Pvt. Ltd.',
      expiryDate: '09/2027',
    },
  ];

  for (const item of demoShelves) {
    await saveShelfBatch(item);
  }

  await verifyBatchOffline(
    { batchNumber: 'GTL1317', medicineName: 'CALXIA-500', manufacturer: 'Gidsha', expiryDate: '11/2026' },
    'ocr'
  );
  await verifyBatchOffline(
    { batchNumber: 'AA013O26', medicineName: 'Pantoprazole Injection' },
    'manual'
  );
  await verifyBatchOffline(
    { batchNumber: 'SAFE99412', medicineName: 'Metformin 500 mg' },
    'manual'
  );

  return {
    ...syncSummary,
    demoShelvesAdded: demoShelves.length,
    demoHistoryAdded: 3,
  };
}

/**
 * Performs 100% local IndexedDB batch verification (works in airplane mode).
 */
export async function verifyBatchOffline(query, channel = 'manual') {
  const [alerts, status] = await Promise.all([
    getAllLocalAlerts(),
    getDatasetStatus(),
  ]);

  if (!status.hasDataset || alerts.length === 0) {
    return {
      error: 'MISSING_LOCAL_DATASET',
      message:
        'No alert dataset is saved on this device yet. Connect to the internet once and click "Sync Alerts" before verifying batches offline.',
      datasetStatus: status,
    };
  }

  const result = verifyBatchAgainstAlerts(query, alerts);
  const fullResult = {
    ...result,
    channel,
    datasetVersion: status.datasetVersion,
    datasetPublishedAt: status.publishedAt,
    lastSyncedAt: status.lastSyncedAt,
    isDatasetOutdated: status.isOutdated,
    checkedAt: new Date().toISOString(),
  };

  await addVerificationHistory({
    batchNumber: query.batchNumber,
    medicineName: query.medicineName || result.exactMatches[0]?.record?.medicineName || '',
    outcome: result.outcome,
    matchedBatch: result.exactMatches[0]?.record?.batchNumber || result.nearMatches[0]?.record?.batchNumber || '',
    datasetVersion: status.datasetVersion,
    channel,
    checkedBy: query.checkedBy || '',
  });

  return fullResult;
}
