import 'dotenv/config';
import { connectDatabase, getDbMode, persistFallbackStore, repo, seedMongoIfEmpty } from './config/db.js';
import { MAY_2025_CDSCO_RECORDS } from './data/may2025Seed.js';
import { AlertRecord } from './models/AlertRecord.js';
import { normalizeBatchCode, validateAlertRecord } from './services/matchingEngine.js';

async function runSeed() {
  const mode = await connectDatabase({
    uri: process.env.MONGODB_URI,
    allowFallback: true,
  });

  if (mode === 'mongodb') {
    const res = await seedMongoIfEmpty();
    let upserted = 0;
    for (const rec of MAY_2025_CDSCO_RECORDS) {
      const norm = normalizeBatchCode(rec.batchNumber);
      const exists = await AlertRecord.findOne({ normalizedBatch: norm, medicineName: rec.medicineName }).lean();
      if (!exists) {
        const val = validateAlertRecord(rec);
        await AlertRecord.create({
          ...rec,
          normalizedBatch: norm,
          validationStatus: val.validationStatus,
          missingFields: val.missingFields,
        });
        upserted++;
      }
    }
    const total = await AlertRecord.countDocuments();
    console.log(`[BatchEcho Seed] MongoDB mode: ${res.seeded ? `Inserted ${res.count}` : `Added ${upserted} missing`} (total=${total} records).`);
    process.exit(0);
  } else {
    await repo.resetFallbackForTests();
    await persistFallbackStore();
    const records = await repo.listAlerts();
    console.log(`[BatchEcho Seed] JSON-fallback store initialized with ${records.length} records (mode=${getDbMode()}).`);
    process.exit(0);
  }
}

runSeed().catch((err) => {
  console.error('[BatchEcho Seed] Failed:', err);
  process.exit(1);
});
