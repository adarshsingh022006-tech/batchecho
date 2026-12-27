import * as pdfjsLib from 'pdfjs-dist';
import { normalizeDateToMonthYear } from './matchingEngine.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

const STANDALONE_BATCH_RX = /^(?:batch\s*(?:no\.?)?[:.\s]*)?([A-Z]{1,5}[-/]?\d{2,7}[A-Z0-9\-/]*|\d{3,7})$/i;
const MIXED_DATE_RX = /\b(\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s\-/]*\d{2,4})\b/i;
const DOSAGE_WORD_RX = /\b(tablet|tablets|capsule|injection|suspension|syrup|mg|ml|mcg|iu|ip|bp)\b/i;

/**
 * Reconstructs visual lines from PDF.js text items using Y-coordinate clustering
 * and X-coordinate column sorting.
 */
export function groupPdfItemsIntoRows(items = [], yTolerance = 4.5) {
  const positioned = items
    .filter((it) => it.str && it.str.trim() && Array.isArray(it.transform))
    .map((it) => ({
      text: it.str.trim(),
      x: it.transform[4],
      y: it.transform[5],
    }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const rows = [];
  for (const item of positioned) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(lastRow.y - item.y) <= yTolerance) {
      lastRow.cells.push(item);
    } else {
      rows.push({ y: item.y, cells: [item] });
    }
  }

  return rows.map((r) => {
    const sorted = r.cells.sort((a, b) => a.x - b.x);
    const mergedCells = [];
    for (const cell of sorted) {
      const prev = mergedCells[mergedCells.length - 1];
      if (prev && cell.x - prev.endX < 14) {
        prev.text += ` ${cell.text}`;
        prev.endX = cell.x + cell.text.length * 4;
      } else {
        mergedCells.push({
          text: cell.text,
          x: cell.x,
          endX: cell.x + cell.text.length * 4,
        });
      }
    }
    return mergedCells.map((c) => c.text.trim()).filter(Boolean);
  });
}

/**
 * Merges multi-line wrapped continuation rows into their parent table row.
 * If a visual line lacks a leading serial number AND lacks a standalone batch code,
 * its wrapped text belongs to the previous record.
 */
export function mergeMultiLineTableRows(visualRows = []) {
  const merged = [];
  for (const cells of visualRows) {
    if (!cells || cells.length === 0) continue;
    const joined = cells.join(' ');
    if (/s\.?\s*no|name of drug|batch no|reason for failure/i.test(joined)) continue;

    const startsWithSerial = /^\d{1,3}\.?$/.test(cells[0].trim());
    const hasBatchCell = cells.some(
      (c) =>
        STANDALONE_BATCH_RX.test(c.trim()) &&
        !MIXED_DATE_RX.test(c.trim()) &&
        !DOSAGE_WORD_RX.test(c) &&
        !/^\d{1,2}$/.test(c.trim())
    );

    if ((startsWithSerial || hasBatchCell || merged.length === 0) && cells.length >= 2) {
      merged.push([...cells]);
    } else if (merged.length > 0) {
      const parent = merged[merged.length - 1];
      // Append wrapped continuation fragments into the parent row
      for (let i = 0; i < cells.length; i++) {
        if (parent[i]) {
          parent[i] = `${parent[i]} ${cells[i]}`;
        } else {
          parent.push(cells[i]);
        }
      }
    }
  }
  return merged;
}

export async function parseCdscoPdfFile(file, onStatus) {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pageTextLines = [];
  const rawVisualRows = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const rows = groupPdfItemsIntoRows(content.items || []);
    for (const cells of rows) {
      rawVisualRows.push(cells);
      pageTextLines.push(cells.join('  |  '));
    }
  }

  let fullText = pageTextLines.join('\n');
  let usedOcrFallback = false;

  // Scanned image-only PDF fallback: render up to 3 pages to canvas and run offline Tesseract OCR
  if (fullText.trim().length < 25 && typeof document !== 'undefined') {
    usedOcrFallback = true;
    onStatus?.('Scanned PDF detected (no text layer). Running offline OCR fallback...');
    const Tesseract = (await import('tesseract.js')).default;
    const worker = await Tesseract.createWorker('eng', 1, {
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract/',
      langPath: '/tesseract',
    });

    const ocrTexts = [];
    const maxPages = Math.min(pdf.numPages, 3);
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      onStatus?.(`Running OCR on scanned PDF page ${pageNum}/${maxPages}...`);
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.8 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      const { data } = await worker.recognize(canvas);
      if (data?.text) ocrTexts.push(data.text);
    }
    await worker.terminate();

    fullText = ocrTexts.join('\n');
    const ocrCandidateRecords = extractStructuredAlertsFromText(fullText, file.name);
    return {
      pageCount: pdf.numPages,
      rawText: fullText,
      candidateRecords: ocrCandidateRecords,
      usedOcrFallback,
    };
  }

  const mergedRows = mergeMultiLineTableRows(rawVisualRows);
  const candidateRecords = extractStructuredAlertsFromRows(mergedRows, file.name);

  return {
    pageCount: pdf.numPages,
    rawText: fullText,
    candidateRecords,
    usedOcrFallback,
  };
}

export function extractStructuredAlertsFromRows(rows = [], sourceFileName = 'Uploaded CDSCO PDF') {
  const records = [];

  for (const cells of rows) {
    if (!cells || cells.length < 3) continue;
    const joined = cells.join(' ');
    if (/s\.?\s*no|name of drug|batch no|reason for failure/i.test(joined)) continue;

    const batchIdx = cells.findIndex(
      (c) =>
        STANDALONE_BATCH_RX.test(c.trim()) &&
        !MIXED_DATE_RX.test(c.trim()) &&
        !DOSAGE_WORD_RX.test(c) &&
        !/^\d{1,2}$/.test(c.trim())
    );
    if (batchIdx === -1) continue;

    const batchMatch = cells[batchIdx].trim().match(STANDALONE_BATCH_RX);
    const batchNumber = (batchMatch?.[1] || cells[batchIdx]).trim();
    const remaining = cells.filter((_, idx) => idx !== batchIdx);

    const dates = remaining
      .filter((c) => MIXED_DATE_RX.test(c.trim()))
      .map((d) => normalizeDateToMonthYear(d.trim()));
    const nonDates = remaining.filter((c) => !MIXED_DATE_RX.test(c.trim()));

    const mfgCell =
      nonDates.find((c) => /m\/s|ltd|pharma|labs|inc|llp|healthcare|biologicals/i.test(c)) || '';
    const labCell =
      nonDates.find((c) => /cdl|rdtl|cdtl|laboratory|kolkata|chandigarh|mumbai|guwahati|telangana/i.test(c)) ||
      '';
    const medCell =
      nonDates.find((c) => c !== mfgCell && c !== labCell && c.length >= 4 && !/^\d{1,3}\.?$/.test(c)) ||
      '';
    const reasonCell =
      nonDates.find((c) => c !== mfgCell && c !== labCell && c !== medCell && c.length >= 4) || '';

    records.push({
      batchNumber,
      medicineName: medCell || 'Unspecified Medicine (Review Required)',
      manufacturer: mfgCell,
      mfgDate: dates[0] || '',
      expiryDate: dates[1] || '',
      reasonForFailure: reasonCell,
      testingLab: labCell || 'Extracted via PDF.js',
      alertMonth: 'Imported PDF',
      alertCategory: /spurious/i.test(joined) ? 'Spurious' : 'Central Lab',
      sourceDocument: sourceFileName,
      isDemoData: false,
    });
  }

  return records;
}

export function extractStructuredAlertsFromText(rawText, sourceFileName = 'Uploaded CDSCO PDF') {
  const rows = String(rawText)
    .split(/\r?\n/)
    .map((l) => l.split(/\s{2,}|\t|\|/).map((p) => p.trim()).filter(Boolean))
    .filter((r) => r.length >= 1);
  return extractStructuredAlertsFromRows(mergeMultiLineTableRows(rows), sourceFileName);
}

export function parseCsvAlerts(csvText, sourceName = 'Imported CSV') {
  const lines = String(csvText)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitRow = (row) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  const records = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitRow(lines[i]);
    const getCol = (...names) => {
      for (const n of names) {
        const idx = headers.findIndex((h) => h.includes(n));
        if (idx !== -1 && cols[idx] !== undefined) return cols[idx];
      }
      return '';
    };

    const batchNumber = getCol('batch');
    const medicineName = getCol('medicine', 'product', 'drug');
    if (!batchNumber && !medicineName) continue;

    records.push({
      batchNumber: batchNumber || '',
      medicineName: medicineName || '',
      genericName: getCol('generic'),
      manufacturer: getCol('manufacturer', 'mfg_by', 'company'),
      mfgDate: normalizeDateToMonthYear(getCol('mfg_date', 'mfg')),
      expiryDate: normalizeDateToMonthYear(getCol('expiry', 'exp')),
      reasonForFailure: getCol('reason', 'failure', 'nsq'),
      testingLab: getCol('lab', 'testing'),
      alertMonth: getCol('month') || 'Imported CSV',
      alertCategory: getCol('category') || 'Central Lab',
      sourceDocument: getCol('source') || sourceName,
      isDemoData: getCol('demo').toLowerCase() === 'true',
    });
  }

  return records;
}
