import React from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  Camera,
  Database,
  FileSearch,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export default function LandingPage() {
  const { datasetStatus, handleSync, handleLoadDemoWorkspace, isSyncing, isEffectiveOffline, t } = useApp();

  const onQuickSync = async () => {
    try {
      await handleSync();
    } catch {
      // Handled by syncBanner in Layout
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="rounded-2xl bg-slate-900 text-white p-6 sm:p-10 border border-slate-800">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-950 border border-teal-700 text-teal-300 text-xs font-medium">
            <span>INCURSION 2027 · Track 3 (Health) · Problem FH-2 · Team Chulbule Coders</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            {t('heroTitle')}
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            {t('heroSubtitle')}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!datasetStatus.hasDataset && (
              <button
                type="button"
                onClick={onQuickSync}
                disabled={isSyncing || isEffectiveOffline}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm transition disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Sync May 2025 CDSCO Dataset</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLoadDemoWorkspace}
              disabled={isSyncing || isEffectiveOffline}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-purple-700 hover:bg-purple-600 text-white font-semibold text-sm transition disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>Load 1-Click Demo Data</span>
            </button>
            <Link
              to="/scan"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition"
            >
              <Camera className="w-4 h-4" />
              <span>Scan Medicine Strip</span>
            </Link>
            <Link
              to="/verify"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-semibold text-sm transition"
            >
              <FileSearch className="w-4 h-4" />
              <span>Manual Batch Check</span>
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-slate-700 text-slate-200 hover:bg-slate-800 font-medium text-sm transition"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Core Capabilities Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
            <WifiOff className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-slate-900">Genuine Offline PWA + IndexedDB</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Service Worker caches the entire interface. Synced CDSCO NSQ records live in IndexedDB so batch
            lookups run with zero internet and warn when data is stale.
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
            <Camera className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-slate-900">OCR Packaging Scanner</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Capture strips or vials with Tesseract.js. Uncertain digits are flagged for manual inspection —
            BatchEcho never silently guesses unclear batch characters.
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-slate-900">Three-Tier Verification Engine</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Distinguishes <strong>MATCH</strong>, <strong>NEAR MATCH</strong> (e.g. 0/O, 1/I confusion), and{' '}
            <strong>NOT LISTED</strong> — explicitly stating that unlisted never means safe or approved.
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
            <Archive className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-slate-900">Pharmacy Shelf Monitor</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tag stock to shelf locations (A1, B2, C3). Whenever you reconnect and sync new monthly alerts,
            BatchEcho auto-rechecks every shelf and exports CSV recall reports.
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
            <Volume2 className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-slate-900">English, Hindi & Marathi + Voice</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Multilingual UI and Browser Speech Synthesis announcements alert busy dispensing counters immediately
            for matches and uncertain characters.
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-slate-900">Authentic May 2025 CDSCO Reference</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Seeded with verified May 2025 CDSCO NSQ batches and an Admin PDF.js / CSV / JSON importer for future
            monthly alerts. Synthetic test items are strictly labeled DEMO DATA.
          </p>
        </div>
      </section>
    </div>
  );
}
