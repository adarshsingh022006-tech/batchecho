import 'dotenv/config';
import { connectDatabase, getDbMode, persistFallbackStore, repo, seedMongoIfEmpty } from './config/db.js';

async function runSeed() {
  const mode = await connectDatabase({
    uri: process.env.MONGODB_URI,
    allowFallback: true,
  });

  if (mode === 'mongodb') {
    const res = await seedMongoIfEmpty();
    console.log(`[BatchEcho Seed] MongoDB mode: ${res.seeded ? `Inserted ${res.count} May 2025 records.` : `Already seeded (${res.count} records).`}`);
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
