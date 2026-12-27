import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { connectDatabase, repo } from '../src/config/db.js';
import { MAY_2025_CDSCO_RECORDS } from '../src/data/may2025Seed.js';
import { verifyBatchAgainstAlerts } from '../src/services/matchingEngine.js';

let server;
let baseUrl;

test.before(async () => {
  await connectDatabase({ uri: 'fallback', allowFallback: true });
  await repo.resetFallbackForTests();
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await repo.resetFallbackForTests();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Matching Engine: exact batch match normalizes hyphens and case', () => {
  const res = verifyBatchAgainstAlerts({ batchNumber: 't2916' }, MAY_2025_CDSCO_RECORDS);
  assert.equal(res.outcome, 'MATCH');
  assert.equal(res.exactMatches[0].record.batchNumber, 'T-2916');
  assert.equal(res.exactMatches[0].record.isDemoData, false);
});

test('Matching Engine: flags OCR confusion pairs (0/O, 1/I) as NEAR_MATCH', () => {
  const res = verifyBatchAgainstAlerts({ batchNumber: 'GTL13I7' }, MAY_2025_CDSCO_RECORDS);
  assert.equal(res.outcome, 'NEAR_MATCH');
  assert.ok(res.nearMatches.some((m) => m.record.batchNumber === 'GTL1317'));
});

test('Matching Engine: never auto-assumes uncertain OCR digits (? / *)', () => {
  const res = verifyBatchAgainstAlerts(
    { batchNumber: 'GTL13?7', hasUncertainOcr: true },
    MAY_2025_CDSCO_RECORDS
  );
  assert.equal(res.outcome, 'NEAR_MATCH');
  assert.ok(res.nearMatches.some((m) => m.record.batchNumber === 'GTL1317'));
});

test('Matching Engine: NOT_LISTED explicitly disclaims safety', () => {
  const res = verifyBatchAgainstAlerts({ batchNumber: 'SAFE998877' }, MAY_2025_CDSCO_RECORDS);
  assert.equal(res.outcome, 'NOT_LISTED');
  assert.match(res.safetyNotice, /NOT mean the medicine is safe/i);
});

test('GET /api/alerts/sync supports full sync and delta sync via sinceVersion', async () => {
  const fullRes = await fetch(`${baseUrl}/api/alerts/sync`);
  assert.equal(fullRes.status, 200);
  const fullData = await fullRes.json();
  assert.equal(fullData.syncMode, 'full');
  assert.equal(fullData.datasetVersion, '2025.05.1');
  assert.ok(fullData.totalRecords >= 10);
  assert.ok(fullData.records.some((r) => r.batchNumber === 'GTL1317' && r.isDemoData === false));

  // Same version should return 0-record delta
  const sameRes = await fetch(`${baseUrl}/api/alerts/sync?sinceVersion=2025.05.1`);
  const sameData = await sameRes.json();
  assert.equal(sameData.syncMode, 'delta');
  assert.equal(sameData.deliveredCount, 0);
});

test('POST /api/alerts/import validates incomplete fields and bumps dataset version', async () => {
  const res = await fetch(`${baseUrl}/api/alerts/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sourceSummary: 'TEST IMPORT — Unit Test Validation Batch',
      records: [
        {
          batchNumber: 'TEST-INC-01',
          medicineName: 'Test Incomplete Vial',
          manufacturer: '',
          sourceDocument: '',
          isDemoData: true,
          alertCategory: 'DEMO DATA',
        },
      ],
    }),
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.datasetVersion, '2025.05.2');
  assert.equal(data.incompleteCount, 1);
  assert.equal(data.records[0].validationStatus, 'incomplete');
  assert.ok(data.records[0].missingFields.includes('manufacturer'));
  assert.ok(data.records[0].missingFields.includes('sourceDocument'));

  // Delta sync since 2025.05.1 should deliver only the newly imported record(s)
  const deltaRes = await fetch(`${baseUrl}/api/alerts/sync?sinceVersion=2025.05.1`);
  const deltaData = await deltaRes.json();
  assert.equal(deltaData.syncMode, 'delta');
  assert.equal(deltaData.deliveredCount, 1);
  assert.equal(deltaData.records[0].batchNumber, 'TEST-INC-01');
});

test('POST /api/alerts/simulate-update adds DEMO-PCM405 and /api/verify matches it', async () => {
  const simRes = await fetch(`${baseUrl}/api/alerts/simulate-update`, { method: 'POST' });
  assert.equal(simRes.status, 201);
  const simData = await simRes.json();
  assert.equal(simData.records[0].batchNumber, 'DEMO-PCM405');
  assert.equal(simData.records[0].isDemoData, true);

  const verRes = await fetch(`${baseUrl}/api/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ batchNumber: 'DEMO-PCM405' }),
  });
  assert.equal(verRes.status, 200);
  const verData = await verRes.json();
  assert.equal(verData.outcome, 'MATCH');
});

test('POST /api/shelf/backup saves shelf batches and returns status checks', async () => {
  const res = await fetch(`${baseUrl}/api/shelf/backup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      batches: [
        {
          shelfLocation: 'B2',
          batchNumber: 'GTL1317',
          medicineName: 'CALXIA-500',
        },
      ],
    }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.added, 1);
  assert.equal(data.batches[0].lastCheckStatus, 'MATCH');
});
