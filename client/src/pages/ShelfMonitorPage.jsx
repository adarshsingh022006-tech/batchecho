import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  CloudUpload,
  Download,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { deleteShelfBatch, saveShelfBatch, syncShelfWithServer } from '../utils/offlineDb.js';

export default function ShelfMonitorPage() {
  const {
    shelfBatches,
    handleRecheckShelves,
    handleLoadDemoWorkspace,
    refreshLocalState,
    isEffectiveOffline,
    isSyncing,
    workerProfile,
    t,
  } = useApp();

  const [filter, setFilter] = useState('ALL');
  const [recheckSummary, setRecheckSummary] = useState(null);
  const [backupNotice, setBackupNotice] = useState('');
  const [form, setForm] = useState({
    shelfLocation: 'A1',
    batchNumber: '',
    medicineName: '',
    manufacturer: '',
    expiryDate: '',
  });

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.batchNumber.trim() || !form.medicineName.trim()) return;
    await saveShelfBatch(form);
    await refreshLocalState();
    setForm({ ...form, batchNumber: '', medicineName: '', manufacturer: '', expiryDate: '' });
  };

  const handleDelete = async (id) => {
    await deleteShelfBatch(id);
    await refreshLocalState();
  };

  const onRecheckNow = async () => {
    const res = await handleRecheckShelves();
    setRecheckSummary(res);
  };

  const onCloudSync = async () => {
    setBackupNotice('');
    try {
      const res = await syncShelfWithServer({ simulatedOffline: isEffectiveOffline });
      await refreshLocalState();
      setBackupNotice(
        `Shelf backup synced (${res.uploaded} uploaded, ${res.restored} restored from server, ${res.totalRemote} total on server).`
      );
    } catch (err) {
      setBackupNotice(err.message);
    }
  };

  const handleDownloadCsv = () => {
    const headers = [
      'Shelf Location',
      'Batch Number',
      'Medicine Name',
      'Manufacturer',
      'Expiry Date',
      'Verification Status',
      'Matched Alert Batch',
      'Failure Reason',
      'Source Document',
      'Dataset Version',
      'Last Checked At',
      'Checked By',
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const checkedByLabel = `${workerProfile.workerId} (${workerProfile.role} - ${workerProfile.facilityName})`;
    const rows = shelfBatches.map((b) =>
      [
        b.shelfLocation,
        b.batchNumber,
        b.medicineName,
        b.manufacturer,
        b.expiryDate,
        b.lastCheckStatus,
        b.matchedAlertBatch,
        b.matchedReason,
        b.matchedAlertSource,
        b.lastCheckedDatasetVersion,
        b.lastCheckedAt,
        checkedByLabel,
      ]
        .map(esc)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `batchecho-shelf-recall-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = shelfBatches.filter((b) => {
    if (filter === 'FLAGGED') return b.lastCheckStatus === 'MATCH' || b.lastCheckStatus === 'NEAR_MATCH';
    if (filter === 'ALL') return true;
    return b.lastCheckStatus === filter;
  });

  const affectedShelves = Array.from(
    new Set(
      shelfBatches
        .filter((b) => b.lastCheckStatus === 'MATCH' || b.lastCheckStatus === 'NEAR_MATCH')
        .map((b) => b.shelfLocation)
    )
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('navShelf')}</h1>
          <p className="text-sm text-slate-600">{t('shelfSubtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRecheckNow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('recheckOfflineBtn')}</span>
          </button>
          <button
            type="button"
            onClick={onCloudSync}
            disabled={isEffectiveOffline}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold disabled:opacity-50"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>{t('backupShelfBtn')}</span>
          </button>
          <button
            type="button"
            disabled={shelfBatches.length === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('exportCsvBtn')}</span>
          </button>
        </div>
      </div>

      {affectedShelves.length > 0 && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 flex items-center gap-3 text-sm text-red-900">
          <AlertOctagon className="w-5 h-5 text-red-600 shrink-0" />
          <div>
            <strong>Potentially Affected Shelves:</strong> {affectedShelves.join(', ')}. Inspect and
            quarantine matched stock immediately.
          </div>
        </div>
      )}

      {recheckSummary && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900">
          {recheckSummary.error === 'NO_LOCAL_DATASET'
            ? 'Cannot recheck shelves: no local dataset cached yet. Sync alerts first.'
            : `Rechecked ${recheckSummary.recheckedCount} shelf batch(es). Flagged: ${recheckSummary.flaggedBatches.length} (${recheckSummary.newlyFlagged.length} newly matched).`}
        </div>
      )}

      {backupNotice && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-xs text-teal-900">
          {backupNotice}
        </div>
      )}

      {/* Add Batch to Shelf Form */}
      <form onSubmit={handleAdd} className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Plus className="w-4 h-4 text-teal-600" />
          <span>Add Medicine Batch to Pharmacy Shelf</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            value={form.shelfLocation}
            onChange={(e) => setForm({ ...form, shelfLocation: e.target.value })}
            placeholder="Shelf (e.g. A1)"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-code uppercase"
          />
          <input
            type="text"
            required
            value={form.batchNumber}
            onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
            placeholder="Batch No. *"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-code uppercase"
          />
          <input
            type="text"
            required
            value={form.medicineName}
            onChange={(e) => setForm({ ...form, medicineName: e.target.value })}
            placeholder="Medicine Name *"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="text"
            value={form.manufacturer}
            onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
            placeholder="Manufacturer"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              placeholder="Expiry (MM/YYYY)"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0"
            >
              Add
            </button>
          </div>
        </div>
      </form>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'ALL', label: `All (${shelfBatches.length})` },
          {
            id: 'FLAGGED',
            label: `Flagged (${
              shelfBatches.filter(
                (b) => b.lastCheckStatus === 'MATCH' || b.lastCheckStatus === 'NEAR_MATCH'
              ).length
            })`,
          },
          { id: 'NOT_LISTED', label: 'Not Listed' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              filter === tab.id
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Shelf Inventory Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 space-y-3">
            <Archive className="w-8 h-8 mx-auto text-slate-300" />
            <p>No pharmacy shelf batches saved in this view.</p>
            {shelfBatches.length === 0 && (
              <button
                type="button"
                disabled={isSyncing || isEffectiveOffline}
                onClick={handleLoadDemoWorkspace}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium disabled:opacity-50"
              >
                <span>Load Sample Pharmacy Stock (A1–D1) to Test Recheck</span>
              </button>
            )}
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <th className="py-3 px-4">Shelf</th>
                <th className="py-3 px-4">Batch</th>
                <th className="py-3 px-4">Medicine & Mfg</th>
                <th className="py-3 px-4">Expiry</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Matched Alert Info</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((b) => (
                <tr
                  key={b.id}
                  className={
                    b.lastCheckStatus === 'MATCH'
                      ? 'bg-red-50/70'
                      : b.lastCheckStatus === 'NEAR_MATCH'
                      ? 'bg-amber-50/70'
                      : ''
                  }
                >
                  <td className="py-3 px-4 font-mono-code font-bold text-slate-900">
                    {b.shelfLocation}
                  </td>
                  <td className="py-3 px-4 font-mono-code font-semibold text-slate-900">
                    {b.batchNumber}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{b.medicineName}</div>
                    {b.manufacturer && <div className="text-xs text-slate-500">{b.manufacturer}</div>}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{b.expiryDate || '—'}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                        b.lastCheckStatus === 'MATCH'
                          ? 'bg-red-100 text-red-800'
                          : b.lastCheckStatus === 'NEAR_MATCH'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {b.lastCheckStatus === 'MATCH' && <AlertOctagon className="w-3 h-3" />}
                      {b.lastCheckStatus === 'NEAR_MATCH' && <AlertTriangle className="w-3 h-3" />}
                      {b.lastCheckStatus}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                    {b.matchedAlertBatch ? (
                      <div>
                        <div className="font-semibold text-slate-900">Alert: {b.matchedAlertBatch}</div>
                        <div>{b.matchedReason}</div>
                      </div>
                    ) : (
                      <span>Checked v{b.lastCheckedDatasetVersion}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(b.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      aria-label="Delete shelf batch"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
