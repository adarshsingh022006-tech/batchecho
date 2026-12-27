import React, { useMemo, useState } from 'react';
import { Database, ExternalLink, Search, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export default function AlertDatabasePage() {
  const { alerts, datasetStatus, t } = useApp();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [sourceScope, setSourceScope] = useState('ALL'); // ALL | OFFICIAL | DEMO

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return alerts.filter((a) => {
      if (category !== 'ALL' && a.alertCategory !== category) return false;
      if (sourceScope === 'OFFICIAL' && a.isDemoData) return false;
      if (sourceScope === 'DEMO' && !a.isDemoData) return false;
      if (!q) return true;
      return `${a.batchNumber} ${a.medicineName} ${a.manufacturer} ${a.testingLab} ${a.reasonForFailure}`
        .toLowerCase()
        .includes(q);
    });
  }, [alerts, search, category, sourceScope]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('navAlerts')}</h1>
          <p className="text-sm text-slate-600">
            Browse all {alerts.length} locally cached CDSCO NSQ records offline (Dataset{' '}
            {datasetStatus.hasDataset ? `v${datasetStatus.datasetVersion}` : 'not synced'}).
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search batch number, medicine, manufacturer, or testing lab..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="ALL">All Categories</option>
          <option value="Central Lab">Central Lab</option>
          <option value="State Lab">State Lab</option>
          <option value="Spurious">Spurious</option>
          <option value="DEMO DATA">DEMO DATA</option>
        </select>

        <select
          value={sourceScope}
          onChange={(e) => setSourceScope(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="ALL">Official + Demo</option>
          <option value="OFFICIAL">Official CDSCO Only</option>
          <option value="DEMO">DEMO DATA Only</option>
        </select>
      </div>

      {/* Records List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500 space-y-2">
          <Database className="w-8 h-8 mx-auto text-slate-300" />
          <p>
            {alerts.length === 0
              ? 'No alert records cached locally yet. Click "Sync Alerts" in the top bar while online.'
              : 'No matching records for your current search filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((rec) => (
            <div
              key={rec.id || rec._id}
              className="rounded-xl bg-white border border-slate-200 p-5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono-code font-bold text-xs">
                    {rec.batchNumber}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-xs font-semibold">
                    {rec.alertCategory}
                  </span>
                  {rec.isDemoData && (
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-xs font-bold">
                      DEMO DATA
                    </span>
                  )}
                  {rec.validationStatus === 'incomplete' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-semibold">
                      <ShieldAlert className="w-3 h-3" /> Incomplete
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-500">
                  {rec.alertMonth} · v{rec.datasetVersion}
                </span>
              </div>

              <h3 className="font-semibold text-slate-900">{rec.medicineName}</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-600">
                <div>
                  <strong className="text-slate-800">Manufacturer:</strong>{' '}
                  {rec.manufacturer || 'Not specified'}
                </div>
                <div>
                  <strong className="text-slate-800">Mfg / Expiry:</strong> {rec.mfgDate || 'N/A'} /{' '}
                  {rec.expiryDate || 'N/A'}
                </div>
                <div>
                  <strong className="text-slate-800">NSQ Failure:</strong>{' '}
                  <span className="text-red-700 font-medium">
                    {rec.reasonForFailure || 'See source document'}
                  </span>
                </div>
                <div>
                  <strong className="text-slate-800">Testing Lab:</strong>{' '}
                  {rec.testingLab || 'Not specified'}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>Source: {rec.sourceDocument}</span>
                {rec.sourceUrl && (
                  <a
                    href={rec.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                  >
                    <span>Verify on CDSCO</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
