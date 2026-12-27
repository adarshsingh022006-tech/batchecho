import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  GitCompare,
  Info,
  Printer,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { compareVerificationStrategies } from '../utils/matchingEngine.js';
import { saveShelfBatch } from '../utils/offlineDb.js';

export default function VerificationResultPage() {
  const navigate = useNavigate();
  const {
    alerts,
    lastResult,
    t,
    speakCurrentResult,
    stopSpeaking,
    runVerification,
    refreshLocalState,
    workerProfile,
  } = useApp();

  const [shelfLocation, setShelfLocation] = useState('A1');
  const [savedNotice, setSavedNotice] = useState('');

  const strategyComparison = useMemo(() => {
    if (!lastResult || lastResult.error || !alerts.length) return null;
    return compareVerificationStrategies(lastResult.input, alerts);
  }, [alerts, lastResult]);

  if (!lastResult) {
    return (
      <div className="max-w-2xl rounded-xl bg-white border border-slate-200 p-8 text-center space-y-4">
        <Info className="w-10 h-10 text-slate-400 mx-auto" />
        <h2 className="text-lg font-semibold text-slate-900">No Active Verification Result</h2>
        <p className="text-sm text-slate-600">
          Scan a medicine strip or enter a batch number manually to inspect its CDSCO NSQ verification status.
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/scan" className="px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-semibold">
            Scan Medicine
          </Link>
          <Link to="/verify" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">
            Manual Check
          </Link>
        </div>
      </div>
    );
  }

  if (lastResult.error === 'MISSING_LOCAL_DATASET') {
    return (
      <div className="max-w-2xl rounded-xl bg-amber-50 border border-amber-300 p-6 space-y-3">
        <div className="flex items-center gap-2 text-amber-900 font-bold text-lg">
          <AlertTriangle className="w-6 h-6 text-amber-700" />
          <span>{t('missingDatasetTitle')}</span>
        </div>
        <p className="text-sm text-amber-800">{lastResult.message}</p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-700 text-white text-sm font-semibold"
        >
          Go to Dashboard & Sync Alerts
        </Link>
      </div>
    );
  }

  const outcome = lastResult.outcome;
  const primaryRecord = lastResult.exactMatches?.[0]?.record;

  const nextStepsByOutcome = {
    MATCH: [
      t('nextStepMatch1'),
      t('nextStepMatch2'),
      t('nextStepMatch3'),
      t('nextStepMatch4'),
    ],
    NEAR_MATCH: [
      t('nextStepNear1'),
      t('nextStepNear2'),
      t('nextStepNear3'),
    ],
    NOT_LISTED: [
      t('nextStepNotListed1'),
      t('nextStepNotListed2'),
      t('nextStepNotListed3'),
    ],
  };

  const handlePrintQuarantineTag = () => {
    const rec = primaryRecord || {};
    const win = window.open('', '_blank', 'width=520,height=640');
    if (!win) return;
    const esc = (s) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    win.document.write(`
      <!doctype html>
      <html>
      <head><title>Quarantine Tag - ${esc(lastResult.input?.batchNumber)}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
        .tag { border: 4px solid #dc2626; border-radius: 10px; padding: 20px; }
        .hdr { background: #dc2626; color: #fff; padding: 10px 14px; font-weight: 800; font-size: 18px; margin: -20px -20px 16px -20px; }
        .row { margin: 8px 0; font-size: 14px; }
        .mono { font-family: monospace; font-size: 18px; font-weight: 800; }
        .foot { margin-top: 16px; padding-top: 10px; border-top: 1px dashed #94a3b8; font-size: 12px; color: #475569; }
      </style></head>
      <body>
        <div class="tag">
          <div class="hdr">DO NOT DISPENSE — QUARANTINE STOCK</div>
          <div class="row"><strong>Batch No.:</strong> <span class="mono">${esc(lastResult.input?.batchNumber)}</span></div>
          <div class="row"><strong>Medicine:</strong> ${esc(rec.medicineName || lastResult.input?.medicineName || 'N/A')}</div>
          <div class="row"><strong>Manufacturer:</strong> ${esc(rec.manufacturer || 'N/A')}</div>
          <div class="row"><strong>NSQ Reason:</strong> ${esc(rec.reasonForFailure || 'See CDSCO Alert')}</div>
          <div class="row"><strong>Shelf Location:</strong> ${esc(shelfLocation)}</div>
          <div class="row"><strong>Source:</strong> ${esc(rec.sourceDocument || 'CDSCO NSQ Ledger')}</div>
          <div class="foot">
            Flagged by: ${esc(workerProfile.workerId)} (${esc(workerProfile.role)} — ${esc(workerProfile.facilityName)})<br/>
            Checked: ${esc(new Date(lastResult.checkedAt).toLocaleString())} · Dataset v${esc(lastResult.datasetVersion)}
          </div>
        </div>
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  const handleSaveToShelf = async (e) => {
    e.preventDefault();
    const rec = primaryRecord || lastResult.nearMatches?.[0]?.record;
    await saveShelfBatch({
      shelfLocation,
      batchNumber: lastResult.input?.batchNumber || '',
      medicineName: lastResult.input?.medicineName || rec?.medicineName || 'Unspecified Medicine',
      manufacturer: lastResult.input?.manufacturer || rec?.manufacturer || '',
      expiryDate: lastResult.input?.expiryDate || rec?.expiryDate || '',
    });
    await refreshLocalState();
    setSavedNotice(`Saved batch ${lastResult.input?.batchNumber} to Shelf ${shelfLocation}.`);
  };

  const handleConfirmCandidate = async (candidateBatch, candidateMed) => {
    await runVerification(
      {
        batchNumber: candidateBatch,
        medicineName: candidateMed || lastResult.input?.medicineName || '',
        manufacturer: lastResult.input?.manufacturer || '',
        expiryDate: lastResult.input?.expiryDate || '',
        hasUncertainOcr: false,
      },
      'manual'
    );
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {outcome === 'MATCH' && (
            <button
              type="button"
              onClick={handlePrintQuarantineTag}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              <Printer className="w-4 h-4" />
              <span>{t('printQuarantineTag')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => speakCurrentResult(lastResult)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <Volume2 className="w-4 h-4" />
            <span>{t('speakResult')}</span>
          </button>
          <button
            type="button"
            onClick={stopSpeaking}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold"
          >
            <VolumeX className="w-4 h-4" />
            <span>{t('stopVoice')}</span>
          </button>
        </div>
      </div>

      {/* Outcome Banner */}
      {outcome === 'MATCH' && (
        <div className="rounded-2xl border-2 border-red-500 bg-red-50 p-6 space-y-3">
          <div className="flex items-start gap-3">
            <AlertOctagon className="w-8 h-8 text-red-600 shrink-0" />
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-red-700">
                Verification Outcome: MATCH
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-red-950">{t('outcomeMatch')}</h1>
              <p className="text-sm text-red-900">{lastResult.message}</p>
            </div>
          </div>
          <div className="rounded-lg bg-white/80 border border-red-200 px-4 py-2.5 text-xs text-red-900 font-medium">
            {lastResult.safetyNotice}
          </div>
        </div>
      )}

      {outcome === 'NEAR_MATCH' && (
        <div className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-6 space-y-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-8 h-8 text-amber-600 shrink-0" />
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Verification Outcome: NEAR MATCH / UNCERTAIN
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-amber-950">{t('outcomeNearMatch')}</h1>
              <p className="text-sm text-amber-900">{lastResult.message}</p>
            </div>
          </div>
          <div className="rounded-lg bg-white/80 border border-amber-200 px-4 py-2.5 text-xs text-amber-900 font-medium">
            {lastResult.safetyNotice}
          </div>
        </div>
      )}

      {outcome === 'NOT_LISTED' && (
        <div className="rounded-2xl border-2 border-slate-400 bg-slate-100 p-6 space-y-3">
          <div className="flex items-start gap-3">
            <Info className="w-8 h-8 text-slate-700 shrink-0" />
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Verification Outcome: NOT LISTED
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{t('outcomeNotListed')}</h1>
              <p className="text-sm text-slate-700">{lastResult.message}</p>
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-300 px-4 py-3 text-xs font-semibold text-slate-900">
            {t('notListedDisclaimer')}
          </div>
        </div>
      )}

      {/* Clear Next Steps for Pharmacists & ASHAs */}
      <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-2.5">
        <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
          <ClipboardCheck className="w-4 h-4 text-teal-600" />
          <span>{t('nextStepsTitle')}</span>
        </div>
        <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-5">
          {(nextStepsByOutcome[outcome] || []).map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ul>
      </section>

      {/* Closed-Set Multi-Field Corroboration Card */}
      {strategyComparison && (
        <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
              <GitCompare className="w-4 h-4 text-blue-600" />
              <span>Multi-Field Closed-Set Corroboration (Batch + Product + Manufacturer + Expiry)</span>
            </div>
            <Link to="/benchmark" className="text-xs font-semibold text-blue-700 hover:underline">
              Open Miss-Rate Benchmark
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-semibold">
              Closed-Set Outcome: {strategyComparison.closedSetMultiField.outcome}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 font-mono-code font-semibold">
              Joint Score: {strategyComparison.closedSetMultiField.jointScore}/100
            </span>
            {strategyComparison.closedSetMultiField.topCandidate && (
              <>
                <span className="inline-flex items-center gap-1 text-slate-700">
                  {strategyComparison.closedSetMultiField.topCandidate.medScore > 0 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  Product
                </span>
                <span className="inline-flex items-center gap-1 text-slate-700">
                  {strategyComparison.closedSetMultiField.topCandidate.mfgScore > 0 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  Manufacturer
                </span>
                <span className="inline-flex items-center gap-1 text-slate-700">
                  {strategyComparison.closedSetMultiField.topCandidate.expiryMatches ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  Expiry
                </span>
              </>
            )}
          </div>
          <p className="text-xs text-slate-600">{strategyComparison.closedSetMultiField.reason}</p>
        </section>
      )}

      {/* Checked Input Summary */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
        <div>
          <div className="text-xs text-slate-500">Checked Batch</div>
          <div className="font-mono-code font-bold text-slate-900 mt-0.5">
            {lastResult.input?.batchNumber}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Medicine</div>
          <div className="font-medium text-slate-900 mt-0.5">
            {lastResult.input?.medicineName || 'Not provided'}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Dataset Snapshot</div>
          <div className="font-mono-code text-slate-900 mt-0.5">v{lastResult.datasetVersion}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Checked At</div>
          <div className="text-slate-800 mt-0.5">
            {new Date(lastResult.checkedAt).toLocaleTimeString()}
          </div>
        </div>
      </div>

      {/* Exact Match Record Details */}
      {lastResult.exactMatches?.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold text-slate-900">Matched Official / Alert Record Details</h2>
          {lastResult.exactMatches.map(({ record }, idx) => (
            <div key={idx} className="rounded-xl bg-white border border-red-200 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-900 font-mono-code font-bold text-sm">
                    Batch: {record.batchNumber}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                    {record.alertCategory}
                  </span>
                  {record.isDemoData && (
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-xs font-bold">
                      DEMO DATA
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-500">{record.alertMonth}</span>
              </div>

              <div className="text-base font-bold text-slate-900">{record.medicineName}</div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
                <div>
                  <span className="font-semibold text-slate-900">Manufacturer:</span>{' '}
                  {record.manufacturer || 'Not specified'}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Mfg / Expiry:</span>{' '}
                  {record.mfgDate || 'N/A'} / {record.expiryDate || 'N/A'}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">NSQ Failure Reason:</span>{' '}
                  <span className="text-red-700 font-semibold">{record.reasonForFailure}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-900">Testing Lab:</span> {record.testingLab}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  <strong>Source:</strong> {record.sourceDocument}
                </span>
                {record.sourceUrl && (
                  <a
                    href={record.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                  >
                    <span>CDSCO Public Portal</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Near Match Candidates with Character Diff */}
      {lastResult.nearMatches?.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold text-slate-900">
            Similar Alert Batches — Verify Distinguishing Characters
          </h2>
          {lastResult.nearMatches.map((nm, idx) => (
            <div key={idx} className="rounded-xl bg-white border border-amber-300 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-mono-code font-bold text-sm">
                    Alert Batch: {nm.record.batchNumber}
                  </span>
                  {nm.record.isDemoData && (
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-xs font-bold">
                      DEMO DATA
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleConfirmCandidate(nm.record.batchNumber, nm.record.medicineName)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                >
                  Confirm & Check as {nm.record.batchNumber}
                </button>
              </div>

              <div className="text-sm font-semibold text-slate-900">{nm.record.medicineName}</div>
              <p className="text-xs text-amber-900">{nm.similarityReason}</p>

              {nm.distinguishingChars?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {nm.distinguishingChars.map((d, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-xs font-mono-code"
                    >
                      Pos {d.position}: entered <strong>{d.entered}</strong> vs alert{' '}
                      <strong>{d.alertChar}</strong>
                      {d.isOcrConfusable ? ' (OCR-confusable)' : ''}
                    </span>
                  ))}
                </div>
              )}

              <div className="text-xs text-slate-600">
                <strong>Manufacturer:</strong> {nm.record.manufacturer} · <strong>Expiry:</strong>{' '}
                {nm.record.expiryDate || 'N/A'} · <strong>Source:</strong> {nm.record.sourceDocument}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Save to Pharmacy Shelf */}
      <form
        onSubmit={handleSaveToShelf}
        className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
            <Archive className="w-4 h-4 text-teal-600" />
            <span>{t('saveToShelf')}</span>
          </div>
          <p className="text-xs text-slate-600">
            Track this batch in your pharmacy inventory so future CDSCO delta syncs automatically recheck it.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            required
            value={shelfLocation}
            onChange={(e) => setShelfLocation(e.target.value)}
            placeholder="Shelf e.g. A1"
            className="w-28 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-code uppercase"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            Save Batch
          </button>
        </div>
      </form>

      {savedNotice && (
        <div className="rounded-xl bg-teal-50 border border-teal-300 p-3.5 text-sm text-teal-900 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700" />
            {savedNotice}
          </span>
          <Link to="/shelf" className="text-xs font-bold underline">
            View Shelf Monitor
          </Link>
        </div>
      )}
    </div>
  );
}
