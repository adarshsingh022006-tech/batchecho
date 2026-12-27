import React, { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, GitCompare, Info, Play, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  compareVerificationStrategies,
  runAccuracyBenchmark,
} from '../utils/matchingEngine.js';

export default function BenchmarkPage() {
  const { alerts, datasetStatus, t } = useApp();

  const [compInput, setCompInput] = useState({
    batchNumber: '111',
    medicineName: 'Amoxicillin Capsule',
    manufacturer: 'Sun Pharma',
    expiryDate: '04/2027',
  });

  const benchmark = useMemo(() => {
    if (!alerts || alerts.length === 0) return null;
    return runAccuracyBenchmark(alerts);
  }, [alerts]);

  const comparison = useMemo(() => {
    if (!alerts || alerts.length === 0) return null;
    return compareVerificationStrategies(compInput, alerts);
  }, [alerts, compInput]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('navBenchmark')}</h1>
        <p className="text-sm text-slate-600">
          Evaluates how often each verification method misses a listed batch (Miss Rate / False Negative) at a
          stated False-Alarm Rate, and compares Read-then-Fuzzy vs Closed-Set Multi-Field verification.
        </p>
      </div>

      {!datasetStatus.hasDataset ? (
        <div className="rounded-xl bg-amber-50 border border-amber-300 p-5 text-sm text-amber-900 flex items-center gap-2.5">
          <Info className="w-5 h-5 text-amber-700 shrink-0" />
          <span>Sync the CDSCO alert dataset first to run live Miss-Rate & Closed-Set benchmarks.</span>
        </div>
      ) : (
        <>
          {/* Miss Rate vs False-Alarm Rate Comparison Table */}
          <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <BarChart3 className="w-5 h-5 text-teal-600" />
                <span>Verification Error-Rate Report ({benchmark.testCases.length} Ground-Truth Cases)</span>
              </div>
              <span className="text-xs font-mono-code text-slate-500">
                Dataset v{datasetStatus.datasetVersion}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-3 px-4">Verification Method</th>
                    <th className="py-3 px-4">Miss Rate (FN %)</th>
                    <th className="py-3 px-4">False-Alarm Rate (FP %)</th>
                    <th className="py-3 px-4">Catch Rate (Recall)</th>
                    <th className="py-3 px-4">TP / FN / FP / TN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {benchmark.summary.map((row) => (
                    <tr key={row.id} className={row.id === 'closed-set' ? 'bg-teal-50/40' : ''}>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{row.name}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-mono-code font-bold ${
                            row.missRatePct === 0 ? 'text-teal-700' : 'text-red-700'
                          }`}
                        >
                          {row.missRatePct}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-mono-code font-bold ${
                            row.falseAlarmRatePct === 0 ? 'text-teal-700' : 'text-amber-700'
                          }`}
                        >
                          {row.falseAlarmRatePct}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono-code font-semibold text-slate-800">
                        {row.recallPct}%
                      </td>
                      <td className="py-3.5 px-4 font-mono-code text-xs text-slate-600">
                        {row.tp} / {row.fn} / {row.fp} / {row.tn}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Per-case Matrix */}
            <div className="p-5 border-t border-slate-200 bg-slate-50/60 space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                Per-Case Trace (Clean, OCR Confusion, Mixed Dates, Short Ambiguous Batch Conflicts)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {benchmark.testCases.map((tc, idx) => {
                  const exactRes = benchmark.summary[0].perCase[idx];
                  const fuzzyRes = benchmark.summary[1].perCase[idx];
                  const closedRes = benchmark.summary[2].perCase[idx];
                  return (
                    <div
                      key={tc.id}
                      className="rounded-lg bg-white border border-slate-200 p-2.5 text-xs space-y-1"
                    >
                      <div className="font-semibold text-slate-900">{tc.label}</div>
                      <div className="flex flex-wrap gap-2 text-[11px] font-mono-code">
                        <span className={exactRes.correct ? 'text-teal-700' : 'text-red-600'}>
                          Exact: {exactRes.outcome}
                        </span>
                        <span className={fuzzyRes.correct ? 'text-teal-700' : 'text-amber-700'}>
                          Fuzzy: {fuzzyRes.outcome}
                        </span>
                        <span className={closedRes.correct ? 'text-teal-700 font-bold' : 'text-red-600'}>
                          Closed: {closedRes.outcome}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Interactive Read-then-Fuzzy vs Closed-Set Multi-Field Comparator */}
          <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <GitCompare className="w-5 h-5 text-blue-600" />
              <span>Interactive Strategy Comparison: Read-then-Fuzzy vs Closed-Set Multi-Field</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={compInput.batchNumber}
                onChange={(e) => setCompInput({ ...compInput, batchNumber: e.target.value })}
                placeholder="Batch No."
                className="px-3 py-2 rounded-lg border border-slate-300 font-mono-code text-sm uppercase"
              />
              <input
                type="text"
                value={compInput.medicineName}
                onChange={(e) => setCompInput({ ...compInput, medicineName: e.target.value })}
                placeholder="Product Name"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                value={compInput.manufacturer}
                onChange={(e) => setCompInput({ ...compInput, manufacturer: e.target.value })}
                placeholder="Manufacturer"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                value={compInput.expiryDate}
                onChange={(e) => setCompInput({ ...compInput, expiryDate: e.target.value })}
                placeholder="Expiry (e.g. Nov-26 or 11/2026)"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() =>
                  setCompInput({
                    batchNumber: '111',
                    medicineName: 'Amoxicillin Capsule',
                    manufacturer: 'Sun Pharma',
                    expiryDate: '04/2027',
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium"
              >
                <Play className="w-3 h-3" /> Short Batch Conflict (111 + Amox)
              </button>
              <button
                type="button"
                onClick={() =>
                  setCompInput({
                    batchNumber: 'GTL13I7',
                    medicineName: 'CALXIA-500',
                    manufacturer: 'Gidsha Pharmaceuticals',
                    expiryDate: 'Nov-26',
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium"
              >
                <Play className="w-3 h-3" /> OCR Error + Mixed Date (GTL13I7 + Nov-26)
              </button>
            </div>

            {comparison && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="text-xs font-bold uppercase text-slate-500">
                    1. Read-then-Fuzzy Lookup
                  </div>
                  <div className="text-lg font-bold text-slate-900">
                    {comparison.readThenFuzzy.outcome}
                  </div>
                  <p className="text-xs text-slate-600">{comparison.readThenFuzzy.message}</p>
                </div>

                <div className="rounded-xl border border-teal-300 bg-teal-50/40 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-teal-800">
                      2. Closed-Set + Multi-Field Joint
                    </span>
                    <span className="text-xs font-mono-code font-bold text-teal-900">
                      Score: {comparison.closedSetMultiField.jointScore}/100
                    </span>
                  </div>
                  <div className="text-lg font-bold text-slate-900">
                    {comparison.closedSetMultiField.outcome}
                  </div>
                  <p className="text-xs text-slate-700">{comparison.closedSetMultiField.reason}</p>

                  {comparison.closedSetMultiField.topCandidate && (
                    <div className="pt-2 border-t border-teal-200 flex flex-wrap gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200">
                        {comparison.closedSetMultiField.topCandidate.medScore > 0 ? (
                          <CheckCircle2 className="w-3 h-3 text-teal-600" />
                        ) : (
                          <XCircle className="w-3 h-3 text-red-500" />
                        )}
                        Product
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200">
                        {comparison.closedSetMultiField.topCandidate.mfgScore > 0 ? (
                          <CheckCircle2 className="w-3 h-3 text-teal-600" />
                        ) : (
                          <XCircle className="w-3 h-3 text-red-500" />
                        )}
                        Manufacturer
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200">
                        {comparison.closedSetMultiField.topCandidate.expiryMatches ? (
                          <CheckCircle2 className="w-3 h-3 text-teal-600" />
                        ) : (
                          <XCircle className="w-3 h-3 text-red-500" />
                        )}
                        Expiry ({comparison.closedSetMultiField.topCandidate.normAlertExp || 'N/A'})
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
