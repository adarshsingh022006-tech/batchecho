/**
 * Medicine Packaging OCR & GS1/Barcode Parser
 * Extracts Batch Number, Medicine Name, Manufacturer, and Expiry Date.
 * Includes adaptive thresholding & rotation for shiny metallic blister packs,
 * plus GS1 / QR / DataMatrix text extraction when BarcodeDetector spots a 2D code.
 * Never silently guesses uncertain characters.
 */

export function parseMedicineOcrText(rawText = '', words = []) {
  const lines = String(rawText)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let batchNumber = '';
  let batchMatchedLine = '';
  const batchRegexes = [
    /(?:batch\s*no\.?|b\.?\s*no\.?|lot\s*no\.?|b\/n|batch)\s*[:.\-#]?\s*([A-Z0-9][A-Z0-9\-/]{1,18})/i,
    /\b([A-Z]{1,4}[-/]?\d{3,6}[A-Z0-9]?)\b/,
  ];

  for (const line of lines) {
    const m = line.match(batchRegexes[0]);
    if (m && m[1]) {
      batchNumber = m[1].toUpperCase().replace(/[^A-Z0-9\-/?*]/g, '');
      batchMatchedLine = line;
      break;
    }
  }

  if (!batchNumber) {
    for (const line of lines) {
      if (/exp|mfg|date|mrp|rs/i.test(line)) continue;
      const m = line.match(batchRegexes[1]);
      if (m && m[1]) {
        batchNumber = m[1].toUpperCase();
        batchMatchedLine = line;
        break;
      }
    }
  }

  let expiryDate = '';
  const expRegex = /(?:exp(?:iry)?\.?\s*(?:date)?|use\s*before)\s*[:.\-]?\s*(\d{1,2}[/-]\d{2,4}|[A-Z]{3}[-\s]\d{2,4})/i;
  for (const line of lines) {
    const m = line.match(expRegex);
    if (m && m[1]) {
      expiryDate = m[1].trim();
      break;
    }
  }

  let manufacturer = '';
  const mfgRegex = /(?:mfg\.?\s*by|manufactured\s*by|mktd\.?\s*by|m\/s\.?)\s*[:.\-]?\s*(.+)/i;
  for (const line of lines) {
    const m = line.match(mfgRegex);
    if (m && m[1]) {
      manufacturer = m[1].trim();
      break;
    }
  }

  let medicineName = '';
  const medKeywords = /(tablet|capsule|injection|suspension|syrup|ip\b|bp\b|mg\b|ml\b|drops|cream)/i;
  for (const line of lines) {
    if (/batch|b\.no|exp|mfg|mrp|store/i.test(line)) continue;
    if (medKeywords.test(line)) {
      medicineName = line;
      break;
    }
  }
  if (!medicineName && lines.length > 0) {
    medicineName = lines.find((l) => l.length >= 4 && !/batch|exp|mfg/i.test(l)) || '';
  }

  const lowConfidenceWords = (words || [])
    .filter((w) => w.confidence !== undefined && w.confidence < 68 && w.text?.trim())
    .map((w) => ({ text: w.text.trim(), confidence: Math.round(w.confidence) }));

  const batchWords = (words || []).filter(
    (w) => batchNumber && w.text && batchNumber.includes(w.text.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
  );
  const hasLowConfBatch = batchWords.some((w) => w.confidence < 72) || /[?*~]/.test(batchNumber);

  return {
    batchNumber,
    medicineName,
    manufacturer,
    expiryDate,
    batchMatchedLine,
    lowConfidenceWords,
    hasUncertainOcr: hasLowConfBatch || !batchNumber,
  };
}

/**
 * Parses GS1 Application Identifier strings (e.g. (01)GTIN(10)BATCH(17)YYMMDD or raw QR JSON/text)
 * commonly printed on Indian Schedule H2 / Top-300 pharmaceutical 2D barcodes.
 */
export function parseGs1OrQrPayload(raw = '') {
  const str = String(raw || '').trim();
  if (!str) return null;

  // Check GS1 parenthesized format: (01)...(10)BATCH(17)YYMMDD
  const gs1Batch = str.match(/\(10\)([A-Z0-9\-/]{2,20})/i);
  const gs1Exp = str.match(/\(17\)(\d{6})/);
  if (gs1Batch) {
    let expiryDate = '';
    if (gs1Exp) {
      const yy = gs1Exp[1].slice(0, 2);
      const mm = gs1Exp[1].slice(2, 4);
      expiryDate = `${mm}/20${yy}`;
    }
    return {
      batchNumber: gs1Batch[1].toUpperCase(),
      expiryDate,
      rawBarcode: str,
    };
  }

  // Fallback to standard OCR text parser on QR payload
  const parsed = parseMedicineOcrText(str, []);
  if (parsed.batchNumber) {
    return { ...parsed, rawBarcode: str };
  }
  return null;
}

/**
 * Rotates, optionally crops to a strip band, and applies grayscale + adaptive contrast/binarization
 * for metallic blister packs and dot-matrix batch prints.
 */
export function preprocessImageCanvas(
  sourceCanvas,
  { rotationDeg = 0, binaryThreshold = false, cropFocus = false } = {}
) {
  const rad = ((rotationDeg % 360) * Math.PI) / 180;
  const swapDims = rotationDeg === 90 || rotationDeg === 270;
  const rotW = swapDims ? sourceCanvas.height : sourceCanvas.width;
  const rotH = swapDims ? sourceCanvas.width : sourceCanvas.height;

  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = rotW;
  rotCanvas.height = rotH;
  const rCtx = rotCanvas.getContext('2d');
  rCtx.translate(rotW / 2, rotH / 2);
  rCtx.rotate(rad);
  rCtx.drawImage(sourceCanvas, -sourceCanvas.width / 2, -sourceCanvas.height / 2);

  // Crop middle 60% vertical band if cropFocus is enabled (isolates batch strip area)
  const sx = cropFocus ? Math.floor(rotW * 0.08) : 0;
  const sy = cropFocus ? Math.floor(rotH * 0.2) : 0;
  const sw = cropFocus ? Math.floor(rotW * 0.84) : rotW;
  const sh = cropFocus ? Math.floor(rotH * 0.6) : rotH;

  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const ctx = out.getContext('2d');
  ctx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const data = imgData.data;

  // Compute mean luminance for adaptive thresholding
  let sum = 0;
  const grays = new Uint8ClampedArray(sw * sh);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    grays[p] = g;
    sum += g;
  }
  const mean = sum / (sw * sh || 1);
  const contrast = 1.4;
  const intercept = 128 * (1 - contrast);

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    let val = Math.min(255, Math.max(0, grays[p] * contrast + intercept));
    if (binaryThreshold) {
      val = val > mean * 0.88 ? 255 : 0;
    }
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Generates a synthetic medicine packaging canvas image for camera-free OCR testing.
 * Supports optional realistic stress effects: glare, subtle camera blur, and dot-matrix print.
 */
export function createSamplePackagingImage({
  medicineName = 'CALXIA-500 (Calcium Carbonate + Vit D3 Tablets IP)',
  batchNumber = 'GTL1317',
  mfgDate = '12/2024',
  expiryDate = '11/2026',
  manufacturer = 'Mfg. by: M/s. Gidsha Pharmaceuticals, Gujarat',
  stressEffects = false,
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 920;
  canvas.height = 460;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = stressEffects ? '#E2E8F0' : '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (stressEffects) {
    ctx.filter = 'blur(0.9px)';
  }

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 880, 420);

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(20, 20, 880, 76);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillText(medicineName, 44, 68);

  // Dot-matrix look uses spaced monospace characters with slight stipple opacity
  ctx.fillStyle = stressEffects ? '#1E293B' : '#0F172A';
  ctx.font = stressEffects ? 'bold 32px "Courier New", monospace' : 'bold 34px monospace';
  const batchLine = stressEffects
    ? `Batch No.: ${batchNumber.split('').join(' ')}`
    : `Batch No.: ${batchNumber}`;
  ctx.fillText(batchLine, 44, 165);

  ctx.font = stressEffects ? '26px "Courier New", monospace' : '28px monospace';
  ctx.fillText(`Mfg. Date: ${mfgDate}`, 44, 230);
  ctx.fillText(`Exp. Date: ${expiryDate}`, 460, 230);

  ctx.font = '24px Arial, sans-serif';
  ctx.fillStyle = '#1E293B';
  ctx.fillText(manufacturer, 44, 305);

  if (stressEffects) {
    ctx.filter = 'none';
    // Diagonal metallic foil glare reflection streak
    const glare = ctx.createLinearGradient(120, 40, 760, 400);
    glare.addColorStop(0, 'rgba(255,255,255,0)');
    glare.addColorStop(0.45, 'rgba(255,255,255,0.58)');
    glare.addColorStop(0.55, 'rgba(255,255,255,0.68)');
    glare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glare;
    ctx.fillRect(20, 20, 880, 420);
  }

  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(
    stressEffects
      ? 'SYNTHETIC GLARE + BLUR + DOT-MATRIX STRESS LABEL'
      : 'SAMPLE GENERATED LABEL FOR OCR TESTING',
    44,
    395
  );

  return canvas.toDataURL('image/png');
}
