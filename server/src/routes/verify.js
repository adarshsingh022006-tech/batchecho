import { Router } from 'express';
import { z } from 'zod';
import { repo } from '../config/db.js';
import { verifyBatchAgainstAlerts } from '../services/matchingEngine.js';

const router = Router();

const verifySchema = z.object({
  batchNumber: z.string().trim().min(1, 'Batch number is required'),
  medicineName: z.string().trim().optional().default(''),
  manufacturer: z.string().trim().optional().default(''),
  expiryDate: z.string().trim().optional().default(''),
  hasUncertainOcr: z.boolean().optional().default(false),
  channel: z.enum(['manual', 'ocr', 'shelf-recheck']).optional().default('manual'),
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid verification request',
        details: parsed.error.flatten(),
      });
    }

    const [alerts, latestVersion] = await Promise.all([
      repo.listAlerts(),
      repo.getLatestVersion(),
    ]);

    const result = verifyBatchAgainstAlerts(parsed.data, alerts);

    await repo.logVerification({
      inputBatch: parsed.data.batchNumber,
      inputMedicine: parsed.data.medicineName,
      outcome: result.outcome,
      matchedBatch: result.exactMatches[0]?.record?.batchNumber || result.nearMatches[0]?.record?.batchNumber || '',
      datasetVersion: latestVersion?.version || '2025.05.1',
      channel: parsed.data.channel,
    });

    res.json({
      ...result,
      datasetVersion: latestVersion?.version || '2025.05.1',
      datasetPublishedAt: latestVersion?.publishedAt || null,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
