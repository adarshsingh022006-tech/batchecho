/**
 * BatchEcho Server Verification Engine
 * Mirrors client/src/utils/matchingEngine.js for consistent online/offline behavior.
 */

export const OCR_CONFUSION_GROUPS = [
  ['0', 'O', 'Q', 'D'],
  ['1', 'I', 'L', 'T'],
  ['2', 'Z'],
  ['5', 'S'],
  ['6', 'G'],
  ['8', 'B'],
  ['U', 'V'],
];

const MONTHS = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

export function normalizeDateToMonthYear(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '';

  let m = s.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?$/);
  if (m) return `${m[2].padStart(2, '0')}/${m[1]}`;

  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) return `${m[2].padStart(2, '0')}/${m[3]}`;

  m = s.match(/^(\d{1,2})[-/](\d{2,4})$/);
  if (m) {
    const year = m[2].length === 2 ? `20${m[2]}` : m[2];
    return `${m[1].padStart(2, '0')}/${year}`;
  }

  m = s.match(/^([a-z]{3,9})[\s\-/]*(\d{2,4})$/i);
  if (m && MONTHS[m[1].toLowerCase()]) {
    const year = m[2].length === 2 ? `20${m[2]}` : m[2];
    return `${MONTHS[m[1].toLowerCase()]}/${year}`;
  }

  return s;
}

export function normalizeBatchCode(raw = '') {
  return String(raw)
    .toUpperCase()
    .replace(/[\s\-_./\\]+/g, '')
    .trim();
}

export function normalizeText(raw = '') {
  return String(raw)
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hasUncertainCharacters(raw = '') {
  return /[?*~_]/.test(String(raw));
}

function areConfusableChars(a, b) {
  if (a === b) return true;
  return OCR_CONFUSION_GROUPS.some((group) => group.includes(a) && group.includes(b));
}

export function weightedOcrDistance(a, b) {
  const s = normalizeBatchCode(a);
  const t = normalizeBatchCode(b);
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const chA = s[i - 1];
      const chB = t[j - 1];
      let subCost = 1;
      if (chA === chB) {
        subCost = 0;
      } else if (chA === '?' || chA === '*' || chB === '?' || chB === '*') {
        subCost = 0.25;
      } else if (areConfusableChars(chA, chB)) {
        subCost = 0.4;
      }

      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + subCost);
    }
  }
  return dp[m][n];
}

function matchesWithWildcards(pattern, candidate) {
  const p = normalizeBatchCode(pattern);
  const c = normalizeBatchCode(candidate);
  if (!p || !c || p.length !== c.length) return false;
  for (let i = 0; i < p.length; i++) {
    if (p[i] === '?' || p[i] === '*') continue;
    if (p[i] !== c[i]) return false;
  }
  return true;
}

function tokenOverlapScore(inputStr, targetStr) {
  const a = normalizeText(inputStr);
  const b = normalizeText(targetStr);
  if (!a || !b) return null;
  const tokensA = a.split(' ').filter((w) => w.length >= 3);
  const tokensB = b.split(' ').filter((w) => w.length >= 3);
  if (tokensA.length === 0 || tokensB.length === 0) return null;
  const hits = tokensA.filter((t) => tokensB.some((tb) => tb.includes(t) || t.includes(tb)));
  return hits.length / tokensA.length;
}

export function findDistinguishingCharacters(inputBatch, alertBatch) {
  const a = normalizeBatchCode(inputBatch);
  const b = normalizeBatchCode(alertBatch);
  const maxLen = Math.max(a.length, b.length);
  const diffs = [];
  for (let i = 0; i < maxLen; i++) {
    const chA = a[i] || '(none)';
    const chB = b[i] || '(none)';
    if (chA !== chB) {
      diffs.push({
        position: i + 1,
        entered: chA,
        alertChar: chB,
        isOcrConfusable: areConfusableChars(chA, chB),
      });
    }
  }
  return diffs;
}

function computeJointFieldCorroboration(query, record, batchDistance = 0) {
  const medScore = tokenOverlapScore(query?.medicineName, `${record.medicineName} ${record.genericName || ''}`);
  const mfgScore = tokenOverlapScore(query?.manufacturer, record.manufacturer);
  const normInputExp = normalizeDateToMonthYear(query?.expiryDate);
  const normAlertExp = normalizeDateToMonthYear(record.expiryDate);
  const expiryMatches = normInputExp && normAlertExp ? normInputExp === normAlertExp : null;

  const normLen = Math.max(
    normalizeBatchCode(query?.batchNumber).length,
    normalizeBatchCode(record.batchNumber).length,
    1
  );
  const batchSim = Math.max(0, 1 - batchDistance / normLen);
  const batchPts = Math.round(batchSim * 60);
  const medPts = medScore === null ? 10 : Math.round(medScore * 20);
  const mfgPts = mfgScore === null ? 6 : Math.round(mfgScore * 12);
  const expPts = expiryMatches === null ? 4 : expiryMatches ? 8 : 0;

  return {
    jointScore: Math.min(100, batchPts + medPts + mfgPts + expPts),
    medScore,
    mfgScore,
    expiryMatches,
    normInputExp,
    normAlertExp,
  };
}

export function verifyBatchAgainstAlerts(query, alerts = []) {
  const rawBatch = String(query?.batchNumber || '').trim();
  const normInput = normalizeBatchCode(rawBatch);
  const inputMedicine = String(query?.medicineName || '').trim();
  const inputManufacturer = String(query?.manufacturer || '').trim();
  const inputExpiry = String(query?.expiryDate || '').trim();
  const uncertainInput = Boolean(query?.hasUncertainOcr) || hasUncertainCharacters(rawBatch);

  if (!normInput) {
    return {
      outcome: 'NEAR_MATCH',
      reasonCode: 'MISSING_OR_UNCERTAIN_BATCH',
      message: 'Batch number is empty or illegible. Please inspect the strip/vial and enter clear characters.',
      input: { batchNumber: rawBatch, medicineName: inputMedicine, manufacturer: inputManufacturer, expiryDate: inputExpiry },
      exactMatches: [],
      nearMatches: [],
      distinguishingTips: [],
      safetyNotice: 'NOT LISTED never means safe, genuine, or approved. Always confirm with official CDSCO portals when uncertain.',
    };
  }

  const exactMatches = [];
  const nearMatches = [];

  for (const record of alerts) {
    const normAlert = record.normalizedBatch || normalizeBatchCode(record.batchNumber);
    if (!normAlert) continue;

    if (normAlert === normInput && !uncertainInput) {
      const joint = computeJointFieldCorroboration(query, record, 0);
      const medicineConflicts = joint.medScore !== null && joint.medScore === 0 && normAlert.length <= 4;
      if (medicineConflicts) {
        nearMatches.push({
          record,
          similarityReason: `Batch "${record.batchNumber}" matches, but medicine name differs from "${record.medicineName}". Verify product details carefully.`,
          distance: 0.5,
          distinguishingChars: [],
          ...joint,
        });
      } else {
        exactMatches.push({ record, ...joint });
      }
      continue;
    }

    if (uncertainInput && (matchesWithWildcards(rawBatch, normAlert) || normAlert === normInput)) {
      const joint = computeJointFieldCorroboration(query, record, 0.25);
      nearMatches.push({
        record,
        similarityReason: 'Uncertain OCR characters match an alerted batch pattern. Confirm the unclear digits on the physical pack.',
        distance: 0.25,
        distinguishingChars: findDistinguishingCharacters(rawBatch, record.batchNumber),
        ...joint,
      });
      continue;
    }

    if (normInput.length >= 3 && normAlert.length >= 3) {
      const dist = weightedOcrDistance(normInput, normAlert);
      const maxLen = Math.max(normInput.length, normAlert.length);
      const threshold = maxLen <= 5 ? 1.0 : 1.6;

      const isPrefixOrSuffix =
        normInput.length >= 4 &&
        normAlert.length >= 4 &&
        (normAlert.includes(normInput) || normInput.includes(normAlert));

      if (dist <= threshold || isPrefixOrSuffix) {
        const effDist = isPrefixOrSuffix ? Math.min(dist, 0.9) : dist;
        const joint = computeJointFieldCorroboration(query, record, effDist);
        const diffs = findDistinguishingCharacters(rawBatch, record.batchNumber);
        const hasConfusable = diffs.some((d) => d.isOcrConfusable);
        const similarityReason = isPrefixOrSuffix
          ? `Partial batch code overlap with "${record.batchNumber}". Verify leading and trailing characters.`
          : hasConfusable
          ? `Possible OCR character confusion (e.g. 0/O, 1/I/L, 5/S, 8/B) against "${record.batchNumber}".`
          : `Close batch number to "${record.batchNumber}" (differs at ${diffs.length} character${diffs.length === 1 ? '' : 's'}).`;

        nearMatches.push({
          record,
          similarityReason,
          distance: effDist,
          distinguishingChars: diffs,
          ...joint,
        });
      }
    }
  }

  nearMatches.sort((a, b) => a.distance - b.distance || b.jointScore - a.jointScore);

  if (exactMatches.length > 0) {
    return {
      outcome: 'MATCH',
      reasonCode: 'EXACT_BATCH_MATCH',
      message: `Exact batch match found in CDSCO NSQ Alert dataset (${exactMatches[0].record.batchNumber}). Do not dispense until quarantined and verified.`,
      input: { batchNumber: rawBatch, medicineName: inputMedicine, manufacturer: inputManufacturer, expiryDate: inputExpiry },
      exactMatches,
      nearMatches,
      distinguishingTips: [],
      safetyNotice: 'Quarantine matching stock immediately and cross-verify against the official CDSCO Public NSQ Portal.',
    };
  }

  if (nearMatches.length > 0 || uncertainInput) {
    return {
      outcome: 'NEAR_MATCH',
      reasonCode: nearMatches.length > 0 ? 'SIMILAR_BATCH_FOUND' : 'UNCERTAIN_OCR_DIGITS',
      message:
        nearMatches.length > 0
          ? 'Similar batch code(s) found or uncertain characters present. Verify distinguishing digits and medicine details before proceeding.'
          : 'OCR output contains uncertain characters (? / *). Please verify the physical batch code manually.',
      input: { batchNumber: rawBatch, medicineName: inputMedicine, manufacturer: inputManufacturer, expiryDate: inputExpiry },
      exactMatches: [],
      nearMatches: nearMatches.slice(0, 5),
      distinguishingTips: nearMatches[0]?.distinguishingChars || [],
      safetyNotice: 'Do not assume uncertain digits. Confirm batch number, medicine name, manufacturer, and expiry from the physical packaging.',
    };
  }

  return {
    outcome: 'NOT_LISTED',
    reasonCode: 'NO_LOCAL_MATCH',
    message: 'No matching batch entry exists in the currently synced alert database.',
    input: { batchNumber: rawBatch, medicineName: inputMedicine, manufacturer: inputManufacturer, expiryDate: inputExpiry },
    exactMatches: [],
    nearMatches: [],
    distinguishingTips: [],
    safetyNotice:
      'IMPORTANT: NOT LISTED does NOT mean the medicine is safe, genuine, or CDSCO-approved. It only means this batch was not found in your locally downloaded alert snapshot.',
  };
}

export function validateAlertRecord(record) {
  const missingFields = [];
  if (!record.batchNumber || !String(record.batchNumber).trim()) missingFields.push('batchNumber');
  if (!record.medicineName || !String(record.medicineName).trim()) missingFields.push('medicineName');
  if (!record.manufacturer || !String(record.manufacturer).trim()) missingFields.push('manufacturer');
  if (!record.sourceDocument || !String(record.sourceDocument).trim()) missingFields.push('sourceDocument');

  return {
    isValidForStorage: Boolean(record.batchNumber && record.medicineName),
    validationStatus: missingFields.length === 0 ? 'valid' : 'incomplete',
    missingFields,
  };
}
