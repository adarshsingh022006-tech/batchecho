import { Router } from 'express';
import { z } from 'zod';
import { repo } from '../config/db.js';
import { verifyBatchAgainstAlerts } from '../services/matchingEngine.js';

const router = Router();

const shelfBatchSchema = z.object({
  shelfLocation: z.string().trim().min(1, 'Shelf location is required'),
  batchNumber: z.string().trim().min(1, 'Batch number is required'),
  medicineName: z.string().trim().min(1, 'Medicine name is required'),
  manufacturer: z.string().trim().optional().default(''),
  expiryDate: z.string().trim().optional().default(''),
});

router.get('/', async (_req, res, next) => {
  try {
    const batches = await repo.listShelfBatches();
    res.json({ total: batches.length, batches });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = shelfBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid shelf batch payload', details: parsed.error.flatten() });
    }

    const [alerts, latestVersion] = await Promise.all([
      repo.listAlerts(),
      repo.getLatestVersion(),
    ]);

    const verification = verifyBatchAgainstAlerts(parsed.data, alerts);
    const topMatch = verification.exactMatches[0]?.record || verification.nearMatches[0]?.record || null;

    const created = await repo.addShelfBatch({
      ...parsed.data,
      lastCheckStatus: verification.outcome,
      matchedAlertBatch: topMatch?.batchNumber || '',
      matchedAlertSource: topMatch?.sourceDocument || '',
      matchedReason: topMatch?.reasonForFailure || '',
      lastCheckedDatasetVersion: latestVersion?.version || '2025.05.1',
      lastCheckedAt: new Date().toISOString(),
    });

    res.status(201).json({ batch: created, verification });
  } catch (err) {
    next(err);
  }
});

router.post('/backup', async (req, res, next) => {
  try {
    const incoming = Array.isArray(req.body?.batches) ? req.body.batches : [];
    const existing = await repo.listShelfBatches();
    const existingKeys = new Set(
      existing.map((b) => `${String(b.shelfLocation).toUpperCase()}::${String(b.batchNumber).toUpperCase()}`)
    );

    const [alerts, latestVersion] = await Promise.all([
      repo.listAlerts(),
      repo.getLatestVersion(),
    ]);

    let added = 0;
    for (const item of incoming) {
      if (!item.shelfLocation || !item.batchNumber || !item.medicineName) continue;
      const key = `${String(item.shelfLocation).toUpperCase()}::${String(item.batchNumber).toUpperCase()}`;
      if (existingKeys.has(key)) continue;

      const verification = verifyBatchAgainstAlerts(item, alerts);
      const topMatch = verification.exactMatches[0]?.record || verification.nearMatches[0]?.record || null;

      await repo.addShelfBatch({
        shelfLocation: item.shelfLocation,
        batchNumber: item.batchNumber,
        medicineName: item.medicineName,
        manufacturer: item.manufacturer || '',
        expiryDate: item.expiryDate || '',
        lastCheckStatus: verification.outcome,
        matchedAlertBatch: topMatch?.batchNumber || '',
        matchedAlertSource: topMatch?.sourceDocument || '',
        matchedReason: topMatch?.reasonForFailure || '',
        lastCheckedDatasetVersion: latestVersion?.version || '2025.05.1',
        lastCheckedAt: new Date().toISOString(),
      });
      existingKeys.add(key);
      added++;
    }

    const updated = await repo.listShelfBatches();
    res.json({ added, total: updated.length, batches: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await repo.deleteShelfBatch(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Shelf batch not found' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
