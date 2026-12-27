import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileSearch, Info, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

const SAMPLE_TEST_CASES = [
  {
    label: 'Official May 2025 Match: GTL1317',
    badge: 'CDSCO May 2025',
    batchNumber: 'GTL1317',
    medicineName: 'CALXIA-500',
    manufacturer: 'Gidsha Pharmaceuticals',
    expiryDate: '11/2026',
    hasUncertainOcr: false,
  },
  {
    label: 'Official May 2025 Match: AA013026',
    badge: 'CDSCO May 2025',
    batchNumber: 'AA013026',
    medicineName: 'Pantoprazole for Injection BP 40 mg',
    manufacturer: 'ANG Lifesciences',
    expiryDate: '05/2025',
    hasUncertainOcr: false,
  },
  {
    label: 'Near Match (0 vs O): AA013O26',
    badge: 'OCR Confusion Test',
    batchNumber: 'AA013O26',
    medicineName: 'Pantoprazole Injection',
    manufacturer: '',
    expiryDate: '',
    hasUncertainOcr: false,
  },
  {
    label: 'Uncertain Digit (?): GTL13?7',
    badge: 'Uncertain OCR Test',
    batchNumber: 'GTL13?7',
    medicineName: 'Calxia-500',
    manufacturer: '',
    expiryDate: '',
    hasUncertainOcr: true,
  },
  {
    label: 'Unlisted Batch: SAFE-99412',
    badge: 'Not Listed Test',
    batchNumber: 'SAFE-99412',
    medicineName: 'Metformin Hydrochloride 500 mg',
    manufacturer: '',
    expiryDate: '09/2027',
    hasUncertainOcr: false,
  },
];

export default function ManualVerifyPage() {
  const navigate = useNavigate();
  const { runVerification, t, datasetStatus } = useApp();

  const [form, setForm] = useState({
    batchNumber: '',
    medicineName: '',
    manufacturer: '',
    expiryDate: '',
    hasUncertainOcr: false,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.batchNumber.trim()) return;
    await runVerification(form, 'manual');
    navigate('/result');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('navManual')}</h1>
        <p className="text-sm text-slate-600">{t('manualSubtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Batch / Lot Number *
          </label>
          <input
            type="text"
            required
            autoFocus
            value={form.batchNumber}
            onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
            placeholder="e.g. GTL1317, T-2916, AA013026 (use ? for illegible digits)"
            className="w-full px-4 py-3 rounded-xl border border-slate-300 font-mono-code text-base uppercase focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Medicine Name (Optional)
            </label>
            <input
              type="text"
              value={form.medicineName}
              onChange={(e) => setForm({ ...form, medicineName: e.target.value })}
              placeholder="e.g. CALXIA-500, Dexona"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Manufacturer (Optional)
            </label>
            <input
              type="text"
              value={form.manufacturer}
              onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
              placeholder="e.g. Zydus Healthcare"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Expiry Date (Optional)
            </label>
            <input
              type="text"
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              placeholder="MM/YYYY e.g. 11/2026"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 pt-4">
            <input
              type="checkbox"
              checked={form.hasUncertainOcr}
              onChange={(e) => setForm({ ...form, hasUncertainOcr: e.target.checked })}
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <span>Flag input as uncertain / smudged print</span>
          </label>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Info className="w-4 h-4 text-slate-400" />
            <span>
              {datasetStatus.hasDataset
                ? `Checking locally against ${datasetStatus.recordCount} cached alerts (v${datasetStatus.datasetVersion})`
                : 'No local dataset synced yet'}
            </span>
          </div>

          <button
            type="submit"
            disabled={!form.batchNumber.trim()}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm disabled:opacity-50 transition"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t('verifyBatchBtn')}</span>
          </button>
        </div>
      </form>

      {/* Quick Test Presets */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FileSearch className="w-4 h-4 text-blue-600" />
          <span>Quick Verification Test Presets</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SAMPLE_TEST_CASES.map((tc) => (
            <button
              key={tc.label}
              type="button"
              onClick={() =>
                setForm({
                  batchNumber: tc.batchNumber,
                  medicineName: tc.medicineName,
                  manufacturer: tc.manufacturer,
                  expiryDate: tc.expiryDate,
                  hasUncertainOcr: tc.hasUncertainOcr,
                })
              }
              className="text-left p-3 rounded-lg border border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 transition"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">{tc.label}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  {tc.badge}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 truncate">{tc.medicineName}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
