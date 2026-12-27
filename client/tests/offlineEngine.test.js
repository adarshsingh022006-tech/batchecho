import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeDateToMonthYear,
  runAccuracyBenchmark,
  verifyBatchAgainstAlerts,
  verifyClosedSetMultiField,
} from '../src/utils/matchingEngine.js';
import { parseGs1OrQrPayload, parseMedicineOcrText } from '../src/utils/ocrParser.js';
import {
  extractStructuredAlertsFromRows,
  groupPdfItemsIntoRows,
  mergeMultiLineTableRows,
  parseCsvAlerts,
} from '../src/utils/pdfParser.js';
import { createTranslator } from '../src/utils/i18n.js';

const SAMPLE_ALERTS = [
  {
    batchNumber: 'GTL1317',
    normalizedBatch: 'GTL1317',
    medicineName: 'Calcium Carbonate 500 mg + Vitamin D3 250 IU Tablets IP (CALXIA-500)',
    manufacturer: 'M/s. Gidsha Pharmaceuticals',
    expiryDate: '11/2026',
    reasonForFailure: 'Dissolution test for Calcium',
    sourceDocument: 'CDSCO Monthly NSQ Drug Alert List – May 2025 (Central Laboratories)',
    isDemoData: false,
  },
  {
    batchNumber: 'N400726',
    normalizedBatch: 'N400726',
    medicineName: 'Dexamethasone Sodium Phosphate Injection IP (Dexona)',
    manufacturer: 'M/s. Zydus Healthcare Limited',
    expiryDate: '11/2025',
    reasonForFailure: 'Particulate matter, Assay of Dexamethasone Phosphate, and Description',
    sourceDocument: 'CDSCO Monthly NSQ Drug Alert List – May 2025 (Central Laboratories)',
    isDemoData: false,
  },
];

test('Client offline engine: exact match, near match (0/O), and unlisted disclaimer', () => {
  const exact = verifyBatchAgainstAlerts({ batchNumber: 'GTL1317' }, SAMPLE_ALERTS);
  assert.equal(exact.outcome, 'MATCH');

  const near = verifyBatchAgainstAlerts({ batchNumber: 'N4OO726' }, SAMPLE_ALERTS);
  assert.equal(near.outcome, 'NEAR_MATCH');
  assert.equal(near.nearMatches[0].record.batchNumber, 'N400726');

  const unlisted = verifyBatchAgainstAlerts({ batchNumber: 'XYZ99988' }, SAMPLE_ALERTS);
  assert.equal(unlisted.outcome, 'NOT_LISTED');
  assert.match(unlisted.safetyNotice, /NOT mean the medicine is safe/i);
});

test('OCR parser extracts structured fields and flags low-confidence batch tokens', () => {
  const raw = `
    CALXIA-500 Tablets IP
    Batch No.: GTL1317
    Mfg. Date: 12/2024
    Exp. Date: 11/2026
    Mfg. by: M/s. Gidsha Pharmaceuticals
  `;
  const parsed = parseMedicineOcrText(raw, [{ text: 'GTL1317', confidence: 55 }]);
  assert.equal(parsed.batchNumber, 'GTL1317');
  assert.equal(parsed.expiryDate, '11/2026');
  assert.match(parsed.manufacturer, /Gidsha/i);
  assert.equal(parsed.hasUncertainOcr, true);
});

test('CSV importer parses batch records and preserves demo/source fields', () => {
  const csv = [
    'batchNumber,medicineName,manufacturer,expiryDate,reasonForFailure,sourceDocument,isDemoData',
    'DEMO-991,DEMO DATA: Test Syrup,DEMO Labs,10/2027,Assay,DEMO DATA CSV,true',
  ].join('\n');
  const rows = parseCsvAlerts(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].batchNumber, 'DEMO-991');
  assert.equal(rows[0].isDemoData, true);
});

test('Multilingual translator renders English, Hindi, and Marathi strings', () => {
  const en = createTranslator('en');
  const hi = createTranslator('hi');
  const mr = createTranslator('mr');
  assert.match(en('outcomeNotListed'), /NOT LISTED/i);
  assert.match(hi('outcomeNotListed'), /स्थानीय अलर्ट/);
  assert.match(mr('outcomeNotListed'), /स्थानिक अलर्ट/);
});

test('GS1 2D barcode parser extracts batch and expiry from (01)...(10)...(17)...', () => {
  const res = parseGs1OrQrPayload('(01)08901234567890(10)GTL1317(17)261130');
  assert.equal(res.batchNumber, 'GTL1317');
  assert.equal(res.expiryDate, '11/2026');
});

test('PDF.js coordinate row grouper reconstructs table rows and extracts NSQ records', () => {
  const items = [
    { str: '1', transform: [1, 0, 0, 1, 20, 700] },
    { str: 'CALXIA-500 Tablets', transform: [1, 0, 0, 1, 80, 701] },
    { str: 'GTL1317', transform: [1, 0, 0, 1, 240, 700] },
    { str: 'M/s. Gidsha Pharmaceuticals', transform: [1, 0, 0, 1, 340, 700] },
    { str: 'Dissolution', transform: [1, 0, 0, 1, 520, 700] },
  ];
  const rows = groupPdfItemsIntoRows(items);
  assert.equal(rows.length, 1);
  const extracted = extractStructuredAlertsFromRows(rows, 'may2025.pdf');
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].batchNumber, 'GTL1317');
  assert.match(extracted[0].manufacturer, /Gidsha/i);
});

test('Multi-line PDF cells and mixed date styles normalize cleanly', () => {
  assert.equal(normalizeDateToMonthYear('Nov-26'), '11/2026');
  assert.equal(normalizeDateToMonthYear('2025-01'), '01/2025');
  assert.equal(normalizeDateToMonthYear('30/05/2026'), '05/2026');

  const visualRows = [
    ['1', 'CALXIA-500 Tablets', 'GTL1317', 'M/s. Gidsha', '12/2024', 'Nov-26', 'Dissolution'],
    ['Calcium Carbonate 500mg', 'Pharmaceuticals Gujarat'],
  ];
  const merged = mergeMultiLineTableRows(visualRows);
  assert.equal(merged.length, 1);
  const recs = extractStructuredAlertsFromRows(merged, 'may2025.pdf');
  assert.equal(recs.length, 1);
  assert.equal(recs[0].expiryDate, '11/2026');
});

test('Closed-set multi-field verification and benchmark report miss/false-alarm rates', () => {
  const closed = verifyClosedSetMultiField(
    { batchNumber: 'GTL13I7', medicineName: 'CALXIA-500', manufacturer: 'Gidsha', expiryDate: 'Nov-26' },
    SAMPLE_ALERTS
  );
  assert.equal(closed.outcome, 'NEAR_MATCH');
  assert.ok(closed.jointScore >= 80);

  const bench = runAccuracyBenchmark([
    ...SAMPLE_ALERTS,
    {
      batchNumber: '111',
      normalizedBatch: '111',
      medicineName: 'Vitamin B Complex Injection (WA-PLEX)',
      manufacturer: 'Weismanna Health Care',
      expiryDate: '05/2026',
    },
  ]);
  const closedRow = bench.summary.find((s) => s.id === 'closed-set');
  assert.equal(closedRow.falseAlarmRatePct, 0);
});
