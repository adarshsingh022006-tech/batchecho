import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  Archive,
  Camera,
  Clock,
  Database,
  FileSearch,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export default function DashboardPage() {
  const {
    t,
    datasetStatus,
    shelfBatches,
    history,
    isEffectiveOffline,
    isSyncing,
    handleSync,
    handleLoadDemoWorkspace,
  } = useApp();

  const flaggedBatches = shelfBatches.filter(
    (b) => b.lastCheckStatus === 'MATCH' || b.lastCheckStatus === 'NEAR_MATCH'
  );

  const onSync = async () => {
    try {
      await handleSync();
    } catch {
      // Handled by global banner
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('navDashboard')}</h1>
          <p className="text-sm text-slate-600">{t('dashboardSubtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleLoadDemoWorkspace}
            disabled={isSyncing || isEffectiveOffline}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-semibold transition disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>Load Demo Data</span>
          </button>
          <Link
            to="/scan"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition"
          >
            <Camera className="w-4 h-4" />
            <span>{t('quickScan')}</span>
          </Link>
          <Link
            to="/verify"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition"
          >
            <FileSearch className="w-4 h-4" />
            <span>{t('quickManual')}</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t('totalAlerts')}
            </span>
            <Database className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{datasetStatus.recordCount}</div>
          <div className="mt-1 text-xs text-slate-500">
            {datasetStatus.hasDataset
              ? `Version ${datasetStatus.datasetVersion}`
              : 'Sync online to cache locally'}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t('savedBatches')}
            </span>
            <Archive className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{shelfBatches.length}</div>
          <div className="mt-1 text-xs text-slate-500">
            {flaggedBatches.length > 0 ? (
              <span className="text-red-600 font-semibold">
                {flaggedBatches.length} flagged for shelf review
              </span>
            ) : (
              'Monitored across pharmacy shelves'
            )}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t('lastSync')}
            </span>
            <Clock className="w-4 h-4 text-slate-600" />
          </div>
          <div className="mt-2 text-lg font-bold text-slate-900">
            {datasetStatus.lastSyncedAt
              ? new Date(datasetStatus.lastSyncedAt).toLocaleString()
              : t('neverSynced')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {datasetStatus.publishedAt
              ? `Published: ${new Date(datasetStatus.publishedAt).toLocaleDateString()}`
              : 'Waiting for first sync'}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Connectivity
            </span>
            {isEffectiveOffline ? (
              <WifiOff className="w-4 h-4 text-amber-600" />
            ) : (
              <Wifi className="w-4 h-4 text-teal-600" />
            )}
          </div>
          <div className="mt-2 text-lg font-bold text-slate-900">
            {isEffectiveOffline ? t('offline') : t('online')}
          </div>
          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? t('syncing') : t('syncNow')}</span>
          </button>
        </div>
      </div>

      {/* Potentially Affected Shelves Highlight */}
      {flaggedBatches.length > 0 && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-red-900 font-semibold">
              <AlertOctagon className="w-5 h-5 text-red-600" />
              <span>Potentially Affected Pharmacy Shelf Locations ({flaggedBatches.length})</span>
            </div>
            <Link to="/shelf" className="text-xs font-semibold text-red-800 underline">
              Open Shelf Monitor
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {flaggedBatches.slice(0, 4).map((b) => (
              <div
                key={b.id}
                className="rounded-lg bg-white border border-red-200 p-3 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-red-700">
                    Shelf {b.shelfLocation} · {b.lastCheckStatus}
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{b.medicineName}</div>
                  <div className="text-xs font-mono-code text-slate-600">Batch: {b.batchNumber}</div>
                </div>
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Verification History */}
      <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">{t('recentChecks')}</h2>
          <Link to="/alerts" className="text-xs font-semibold text-blue-700 hover:underline">
            Browse Cached Alerts
          </Link>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No verifications recorded on this device yet. Scan a medicine strip or enter a batch number manually.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code font-semibold text-sm text-slate-900">
                      {item.batchNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        item.outcome === 'MATCH'
                          ? 'bg-red-100 text-red-800'
                          : item.outcome === 'NEAR_MATCH'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.outcome}
                    </span>
                    <span className="text-[11px] text-slate-400 uppercase">{item.channel}</span>
                  </div>
                  {item.medicineName && (
                    <div className="text-xs text-slate-600 mt-0.5">{item.medicineName}</div>
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  {new Date(item.checkedAt).toLocaleString()} · v{item.datasetVersion}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
