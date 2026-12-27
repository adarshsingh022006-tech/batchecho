import { Router } from 'express';
import { z } from 'zod';
import { repo } from '../config/db.js';
import { DEMO_INCREMENTAL_UPDATE_RECORDS } from '../data/may2025Seed.js';
import { normalizeBatchCode, validateAlertRecord } from '../services/matchingEngine.js';

const router = Router();

const importRecordSchema = z.object({
  batchNumber: z.string().trim().min(1, 'batchNumber is required'),
  medicineName: z.string().trim().min(1, 'medicineName is required'),
  genericName: z.string().trim().optional().default(''),
  manufacturer: z.string().trim().optional().default(''),
  mfgDate: z.string().trim().optional().default(''),
  expiryDate: z.string().trim().optional().default(''),
  reasonForFailure: z.string().trim().optional().default(''),
  testingLab: z.string().trim().optional().default(''),
  alertMonth: z.string().trim().optional().default('Custom Import'),
  alertCategory: z.enum(['Central Lab', 'State Lab', 'Spurious', 'DEMO DATA']).optional().default('Central Lab'),
  sourceDocument: z.string().trim().optional().default(''),
  sourceUrl: z.string().trim().optional().default(''),
  sourceReference: z.string().trim().optional().default(''),
  isDemoData: z.boolean().optional().default(false),
});

const importPayloadSchema = z.object({
  records: z.array(importRecordSchema).min(1),
  sourceSummary: z.string().trim().min(3),
  changelog: z.string().trim().optional().default('Admin bulk import'),
  importedBy: z.string().trim().optional().default('admin'),
});

function computeNextVersion(currentVersion = '2025.05.1') {
  const parts = String(currentVersion).split('.');
  const patch = Number.parseInt(parts[2] || '0', 10);
  if (parts.length === 3 && !Number.isNaN(patch)) {
    return `${parts[0]}.${parts[1]}.${patch + 1}`;
  }
  return `2025.05.${Date.now().toString().slice(-4)}`;
}

// GET /api/alerts/sync?sinceVersion=... — True monthly delta + full offline sync endpoint
router.get('/sync', async (req, res, next) => {
  try {
    const sinceVersion = String(req.query.sinceVersion || '').trim();
    const [alerts, latestVersion, versions] = await Promise.all([
      repo.listAlerts(),
      repo.getLatestVersion(),
      repo.listVersions(),
    ]);

    const currentVer = latestVersion?.version || '2025.05.1';
    const fullBytes = Buffer.byteLength(JSON.stringify(alerts), 'utf8');

    let syncMode = 'full';
    let recordsToSend = alerts;

    if (sinceVersion && versions.some((v) => v.version === sinceVersion)) {
      if (sinceVersion === currentVer) {
        syncMode = 'delta';
        recordsToSend = [];
      } else {
        const sinceMeta = versions.find((v) => v.version === sinceVersion);
        const sinceTime = new Date(sinceMeta.publishedAt || sinceMeta.createdAt).getTime();
        const versionOrder = [...versions]
          .sort((a, b) => new Date(a.publishedAt) - new Date(b.publishedAt))
          .map((v) => v.version);
        const sinceIdx = versionOrder.indexOf(sinceVersion);
        const newerVersions = new Set(sinceIdx >= 0 ? versionOrder.slice(sinceIdx + 1) : []);

        const deltaRecords = alerts.filter((rec) => {
          if (newerVersions.has(rec.datasetVersion)) return true;
          return new Date(rec.createdAt).getTime() > sinceTime;
        });

        syncMode = 'delta';
        recordsToSend = deltaRecords;
      }
    }

    const payloadBytes = Buffer.byteLength(JSON.stringify(recordsToSend), 'utf8');

    res.json({
      syncMode,
      sinceVersion: sinceVersion || null,
      datasetVersion: currentVer,
      publishedAt: latestVersion?.publishedAt || new Date().toISOString(),
      sourceSummary: latestVersion?.sourceSummary || 'CDSCO May 2025 NSQ Reference Dataset',
      syncedAt: new Date().toISOString(),
      totalRecords: alerts.length,
      deliveredCount: recordsToSend.length,
      fullPayloadBytes: fullBytes,
      deliveredPayloadBytes: payloadBytes,
      officialRecords: alerts.filter((a) => !a.isDemoData).length,
      demoRecords: alerts.filter((a) => a.isDemoData).length,
      versions,
      records: recordsToSend,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/alerts/versions — Dataset version history
router.get('/versions', async (_req, res, next) => {
  try {
    const versions = await repo.listVersions();
    res.json({ versions });
  } catch (err) {
    next(err);
  }
});

// GET /api/alerts — Searchable list of alerts
router.get('/', async (req, res, next) => {
  try {
    const { search, category, validationStatus, demoOnly } = req.query;
    const records = await repo.listAlerts({ search, category, validationStatus, demoOnly });
    res.json({
      total: records.length,
      records,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/alerts/import — Import verified CDSCO records (JSON / CSV / PDF extracted)
router.post('/import', async (req, res, next) => {
  try {
    const parsed = importPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed for import payload',
        details: parsed.error.flatten(),
      });
    }

    const latestVersion = await repo.getLatestVersion();
    const nextVersion = computeNextVersion(latestVersion?.version);
    const existing = await repo.listAlerts();
    const existingKeys = new Set(existing.map((e) => `${e.normalizedBatch}::${e.medicineName.toLowerCase()}`));

    const toInsert = [];
    let skippedDuplicates = 0;
    let incompleteCount = 0;

    for (const rec of parsed.data.records) {
      const key = `${normalizeBatchCode(rec.batchNumber)}::${rec.medicineName.toLowerCase()}`;
      if (existingKeys.has(key)) {
        skippedDuplicates++;
        continue;
      }
      const val = validateAlertRecord(rec);
      if (val.validationStatus === 'incomplete') incompleteCount++;
      toInsert.push({
        ...rec,
        datasetVersion: nextVersion,
      });
      existingKeys.add(key);
    }

    if (toInsert.length === 0) {
      return res.status(200).json({
        message: 'No new unique records found to import (all entries already exist in database).',
        addedCount: 0,
        skippedDuplicates,
        datasetVersion: latestVersion?.version || '2025.05.1',
      });
    }

    const inserted = await repo.insertAlerts(toInsert);
    const totalNow = existing.length + inserted.length;
    const includesDemoData = inserted.some((r) => r.isDemoData);

    const versionEntry = await repo.createVersion({
      version: nextVersion,
      publishedAt: new Date().toISOString(),
      recordCount: totalNow,
      addedCount: inserted.length,
      sourceSummary: parsed.data.sourceSummary,
      changelog: parsed.data.changelog,
      importedBy: parsed.data.importedBy,
      includesDemoData,
    });

    res.status(201).json({
      message: `Imported ${inserted.length} alert record(s) under dataset v${nextVersion}.`,
      datasetVersion: nextVersion,
      versionEntry,
      addedCount: inserted.length,
      skippedDuplicates,
      incompleteCount,
      records: inserted,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/alerts/simulate-update — Publishes a clearly labeled DEMO DATA incremental update
router.post('/simulate-update', async (_req, res, next) => {
  try {
    const latestVersion = await repo.getLatestVersion();
    const existing = await repo.listAlerts();
    const existingBatches = new Set(existing.map((a) => a.normalizedBatch));

    const freshDemo = DEMO_INCREMENTAL_UPDATE_RECORDS.filter(
      (r) => !existingBatches.has(normalizeBatchCode(r.batchNumber))
    );

    if (freshDemo.length === 0) {
      return res.json({
        message: 'Demo incremental update (DEMO-PCM405) is already published in this dataset.',
        alreadyPublished: true,
        datasetVersion: latestVersion?.version,
      });
    }

    const nextVersion = computeNextVersion(latestVersion?.version);
    const inserted = await repo.insertAlerts(
      freshDemo.map((r) => ({ ...r, datasetVersion: nextVersion }))
    );

    const versionEntry = await repo.createVersion({
      version: nextVersion,
      publishedAt: new Date().toISOString(),
      recordCount: existing.length + inserted.length,
      addedCount: inserted.length,
      sourceSummary: 'DEMO DATA — Simulated Monthly Delta Update (Batch DEMO-PCM405)',
      changelog: 'Published synthetic DEMO DATA record to test delta sync and automatic shelf recheck.',
      importedBy: 'demo-simulator',
      includesDemoData: true,
    });

    res.status(201).json({
      message: `Published DEMO DATA delta v${nextVersion} (${inserted.length} record). Sync client to receive delta update.`,
      datasetVersion: nextVersion,
      versionEntry,
      records: inserted,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/alerts/:id
router.put('/:id', async (req, res, next) => {
  try {
    const updated = await repo.updateAlert(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Alert record not found' });
    res.json({ record: updated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/alerts/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await repo.deleteAlert(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Alert record not found' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
