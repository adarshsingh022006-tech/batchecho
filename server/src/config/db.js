import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import {
  INITIAL_DATASET_PUBLISHED_AT,
  INITIAL_DATASET_VERSION,
  MAY_2025_CDSCO_RECORDS,
} from '../data/may2025Seed.js';
import { AlertRecord } from '../models/AlertRecord.js';
import { DatasetVersion } from '../models/DatasetVersion.js';
import { PharmacyBatch } from '../models/PharmacyBatch.js';
import { VerificationLog } from '../models/VerificationLog.js';
import { normalizeBatchCode, validateAlertRecord } from '../services/matchingEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FALLBACK_STORE_PATH = process.env.VERCEL
  ? '/tmp/batchecho-store.json'
  : path.resolve(__dirname, '../../data/store.json');

let dbMode = 'uninitialized'; // 'mongodb' | 'json-fallback'
let memoryStore = null;

function createSeedStore() {
  const now = new Date().toISOString();
  const alerts = MAY_2025_CDSCO_RECORDS.map((rec) => {
    const val = validateAlertRecord(rec);
    return {
      _id: crypto.randomUUID(),
      ...rec,
      normalizedBatch: normalizeBatchCode(rec.batchNumber),
      validationStatus: val.validationStatus,
      missingFields: val.missingFields,
      createdAt: INITIAL_DATASET_PUBLISHED_AT,
      updatedAt: now,
    };
  });

  return {
    alerts,
    versions: [
      {
        _id: crypto.randomUUID(),
        version: INITIAL_DATASET_VERSION,
        publishedAt: INITIAL_DATASET_PUBLISHED_AT,
        recordCount: alerts.length,
        addedCount: alerts.length,
        sourceSummary: 'CDSCO Monthly NSQ Alert – May 2025 (Central & State Labs) + 1 labeled DEMO DATA test record',
        changelog: 'Initial May 2025 CDSCO NSQ reference dataset seeded for offline synchronization.',
        importedBy: 'system-seed',
        includesDemoData: true,
        createdAt: now,
      },
    ],
    shelfBatches: [],
    verificationLogs: [],
  };
}

async function ensureFallbackStore() {
  if (memoryStore) return memoryStore;
  try {
    const raw = await fs.readFile(FALLBACK_STORE_PATH, 'utf8');
    memoryStore = JSON.parse(raw);
  } catch {
    memoryStore = createSeedStore();
    await persistFallbackStore();
  }
  return memoryStore;
}

export async function persistFallbackStore() {
  if (!memoryStore) return;
  await fs.mkdir(path.dirname(FALLBACK_STORE_PATH), { recursive: true });
  await fs.writeFile(FALLBACK_STORE_PATH, JSON.stringify(memoryStore, null, 2), 'utf8');
}

export async function connectDatabase({ uri = process.env.MONGODB_URI, allowFallback = true } = {}) {
  if (uri && uri !== 'fallback') {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
      dbMode = 'mongodb';
      await seedMongoIfEmpty();
      console.log(`[BatchEcho DB] Connected to MongoDB: ${uri}`);
      return dbMode;
    } catch (err) {
      if (!allowFallback) throw err;
      console.warn(`[BatchEcho DB] MongoDB unavailable (${err.message}). Using local JSON-backed persistence at ${FALLBACK_STORE_PATH}`);
    }
  }

  dbMode = 'json-fallback';
  await ensureFallbackStore();
  console.log(`[BatchEcho DB] Running in JSON-fallback persistence mode (${FALLBACK_STORE_PATH})`);
  return dbMode;
}

export function getDbMode() {
  return dbMode;
}

export async function seedMongoIfEmpty() {
  const existingCount = await AlertRecord.countDocuments();
  if (existingCount > 0) return { seeded: false, count: existingCount };

  const docs = MAY_2025_CDSCO_RECORDS.map((rec) => {
    const val = validateAlertRecord(rec);
    return {
      ...rec,
      normalizedBatch: normalizeBatchCode(rec.batchNumber),
      validationStatus: val.validationStatus,
      missingFields: val.missingFields,
    };
  });

  await AlertRecord.insertMany(docs);
  await DatasetVersion.updateOne(
    { version: INITIAL_DATASET_VERSION },
    {
      $setOnInsert: {
        version: INITIAL_DATASET_VERSION,
        publishedAt: new Date(INITIAL_DATASET_PUBLISHED_AT),
        recordCount: docs.length,
        addedCount: docs.length,
        sourceSummary: 'CDSCO Monthly NSQ Alert – May 2025 (Central & State Labs) + 1 labeled DEMO DATA test record',
        changelog: 'Initial May 2025 CDSCO NSQ reference dataset seeded.',
        importedBy: 'system-seed',
        includesDemoData: true,
      },
    },
    { upsert: true }
  );
  return { seeded: true, count: docs.length };
}

/**
 * Unified repository abstraction so routes work identically against MongoDB or JSON fallback.
 */
export const repo = {
  async listAlerts(filter = {}) {
    if (dbMode === 'mongodb') {
      const q = {};
      if (filter.search) {
        const rx = new RegExp(filter.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        q.$or = [{ batchNumber: rx }, { medicineName: rx }, { manufacturer: rx }, { testingLab: rx }];
      }
      if (filter.category && filter.category !== 'ALL') q.alertCategory = filter.category;
      if (filter.validationStatus && filter.validationStatus !== 'ALL') q.validationStatus = filter.validationStatus;
      if (filter.demoOnly === 'true') q.isDemoData = true;
      if (filter.demoOnly === 'false') q.isDemoData = false;
      return AlertRecord.find(q).sort({ createdAt: -1 }).lean();
    }
    const store = await ensureFallbackStore();
    return store.alerts.filter((item) => {
      if (filter.category && filter.category !== 'ALL' && item.alertCategory !== filter.category) return false;
      if (filter.validationStatus && filter.validationStatus !== 'ALL' && item.validationStatus !== filter.validationStatus) return false;
      if (filter.demoOnly === 'true' && !item.isDemoData) return false;
      if (filter.demoOnly === 'false' && item.isDemoData) return false;
      if (filter.search) {
        const needle = filter.search.toLowerCase();
        const hay = `${item.batchNumber} ${item.medicineName} ${item.manufacturer} ${item.testingLab}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  },

  async insertAlerts(records) {
    const prepared = records.map((rec) => {
      const val = validateAlertRecord(rec);
      return {
        ...rec,
        normalizedBatch: normalizeBatchCode(rec.batchNumber),
        validationStatus: val.validationStatus,
        missingFields: val.missingFields,
      };
    });

    if (dbMode === 'mongodb') {
      const inserted = await AlertRecord.insertMany(prepared);
      return inserted.map((d) => d.toObject());
    }

    const store = await ensureFallbackStore();
    const now = new Date().toISOString();
    const created = prepared.map((rec) => ({
      _id: crypto.randomUUID(),
      ...rec,
      createdAt: now,
      updatedAt: now,
    }));
    store.alerts.unshift(...created);
    await persistFallbackStore();
    return created;
  },

  async updateAlert(id, patch) {
    const normalizedBatch = patch.batchNumber !== undefined ? normalizeBatchCode(patch.batchNumber) : undefined;
    if (dbMode === 'mongodb') {
      const existing = await AlertRecord.findById(id).lean();
      if (!existing) return null;
      const merged = { ...existing, ...patch };
      if (normalizedBatch !== undefined) merged.normalizedBatch = normalizedBatch;
      const val = validateAlertRecord(merged);
      return AlertRecord.findByIdAndUpdate(
        id,
        {
          ...patch,
          ...(normalizedBatch !== undefined ? { normalizedBatch } : {}),
          validationStatus: val.validationStatus,
          missingFields: val.missingFields,
        },
        { new: true }
      ).lean();
    }

    const store = await ensureFallbackStore();
    const idx = store.alerts.findIndex((a) => a._id === id);
    if (idx === -1) return null;
    const merged = {
      ...store.alerts[idx],
      ...patch,
      ...(normalizedBatch !== undefined ? { normalizedBatch } : {}),
      updatedAt: new Date().toISOString(),
    };
    const val = validateAlertRecord(merged);
    merged.validationStatus = val.validationStatus;
    merged.missingFields = val.missingFields;
    store.alerts[idx] = merged;
    await persistFallbackStore();
    return merged;
  },

  async deleteAlert(id) {
    if (dbMode === 'mongodb') {
      const res = await AlertRecord.findByIdAndDelete(id).lean();
      return Boolean(res);
    }
    const store = await ensureFallbackStore();
    const prev = store.alerts.length;
    store.alerts = store.alerts.filter((a) => a._id !== id);
    if (store.alerts.length === prev) return false;
    await persistFallbackStore();
    return true;
  },

  async listVersions() {
    if (dbMode === 'mongodb') {
      return DatasetVersion.find().sort({ publishedAt: -1, createdAt: -1 }).lean();
    }
    const store = await ensureFallbackStore();
    return [...store.versions].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
  },

  async getLatestVersion() {
    const versions = await this.listVersions();
    return versions[0] || null;
  },

  async createVersion(versionDoc) {
    if (dbMode === 'mongodb') {
      const doc = await DatasetVersion.create(versionDoc);
      return doc.toObject();
    }
    const store = await ensureFallbackStore();
    const created = {
      _id: crypto.randomUUID(),
      ...versionDoc,
      publishedAt: versionDoc.publishedAt || new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    store.versions.unshift(created);
    await persistFallbackStore();
    return created;
  },

  async listShelfBatches() {
    if (dbMode === 'mongodb') {
      return PharmacyBatch.find().sort({ updatedAt: -1 }).lean();
    }
    const store = await ensureFallbackStore();
    return store.shelfBatches;
  },

  async addShelfBatch(doc) {
    const payload = {
      ...doc,
      normalizedBatch: normalizeBatchCode(doc.batchNumber),
    };
    if (dbMode === 'mongodb') {
      const created = await PharmacyBatch.create(payload);
      return created.toObject();
    }
    const store = await ensureFallbackStore();
    const created = {
      _id: crypto.randomUUID(),
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.shelfBatches.unshift(created);
    await persistFallbackStore();
    return created;
  },

  async deleteShelfBatch(id) {
    if (dbMode === 'mongodb') {
      const res = await PharmacyBatch.findByIdAndDelete(id).lean();
      return Boolean(res);
    }
    const store = await ensureFallbackStore();
    const prev = store.shelfBatches.length;
    store.shelfBatches = store.shelfBatches.filter((b) => b._id !== id);
    if (store.shelfBatches.length === prev) return false;
    await persistFallbackStore();
    return true;
  },

  async logVerification(entry) {
    if (dbMode === 'mongodb') {
      await VerificationLog.create(entry);
      return;
    }
    const store = await ensureFallbackStore();
    store.verificationLogs.unshift({
      _id: crypto.randomUUID(),
      ...entry,
      createdAt: new Date().toISOString(),
    });
    store.verificationLogs = store.verificationLogs.slice(0, 200);
    await persistFallbackStore();
  },

  async resetFallbackForTests() {
    memoryStore = createSeedStore();
    await persistFallbackStore();
  },
};
