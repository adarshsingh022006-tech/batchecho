import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Archive,
  BarChart3,
  Camera,
  CheckCircle2,
  Database,
  FileSearch,
  Home,
  Menu,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export default function Layout() {
  const {
    t,
    lang,
    setLanguage,
    isEffectiveOffline,
    simulatedOffline,
    setSimulatedOffline,
    datasetStatus,
    isSyncing,
    handleSync,
    syncBanner,
    setSyncBanner,
    shelfBatches,
    workerProfile,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const flaggedShelfCount = shelfBatches.filter(
    (b) => b.lastCheckStatus === 'MATCH' || b.lastCheckStatus === 'NEAR_MATCH'
  ).length;

  const navItems = [
    { to: '/', label: t('navLanding'), icon: Home, end: true },
    { to: '/dashboard', label: t('navDashboard'), icon: Activity },
    { to: '/scan', label: t('navScan'), icon: Camera },
    { to: '/verify', label: t('navManual'), icon: FileSearch },
    { to: '/result', label: t('navResult'), icon: ShieldCheck },
    {
      to: '/shelf',
      label: t('navShelf'),
      icon: Archive,
      badge: flaggedShelfCount > 0 ? flaggedShelfCount : null,
    },
    { to: '/alerts', label: t('navAlerts'), icon: Database },
    { to: '/benchmark', label: t('navBenchmark'), icon: BarChart3 },
    { to: '/admin', label: t('navAdmin'), icon: ShieldAlert },
    { to: '/settings', label: t('navSettings'), icon: Settings },
  ];

  const onSyncClick = async () => {
    try {
      await handleSync();
    } catch {
      // Error surfaced cleanly via syncBanner
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Status & Sync Bar */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <NavLink to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="font-semibold text-base leading-tight tracking-tight">BatchEcho</div>
                <div className="text-[11px] text-slate-400 hidden sm:block">
                  CDSCO Offline Recall Guard · FH-2
                </div>
              </div>
            </NavLink>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Network Status Indicator */}
            <button
              type="button"
              onClick={() => setSimulatedOffline((v) => !v)}
              title="Click to toggle simulated Airplane / Offline Mode for testing"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border transition ${
                isEffectiveOffline
                  ? 'bg-amber-950/60 text-amber-300 border-amber-700'
                  : 'bg-teal-950/60 text-teal-300 border-teal-700'
              }`}
            >
              {isEffectiveOffline ? (
                <WifiOff className="w-3.5 h-3.5" />
              ) : (
                <Wifi className="w-3.5 h-3.5" />
              )}
              <span>{isEffectiveOffline ? t('offline') : t('online')}</span>
              {simulatedOffline && <span className="text-[10px] opacity-80">(Sim)</span>}
            </button>

            {/* Dataset Version Pill */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs">
              <span className="text-slate-400">{t('datasetVersion')}:</span>
              <span className="font-mono-code font-semibold text-teal-300">
                {datasetStatus.hasDataset ? `v${datasetStatus.datasetVersion}` : 'None'}
              </span>
              {datasetStatus.lastSyncedAt && (
                <span className="text-slate-400 border-l border-slate-700 pl-2">
                  {new Date(datasetStatus.lastSyncedAt).toLocaleDateString()}
                </span>
              )}
            </div>

            {/* Language Quick Switcher */}
            <select
              aria-label="Select Language"
              value={lang}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-slate-100 text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="en">EN</option>
              <option value="hi">हिन्दी</option>
              <option value="mr">मराठी</option>
            </select>

            {/* Sync Alerts Button */}
            <button
              type="button"
              onClick={onSyncClick}
              disabled={isSyncing}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                isEffectiveOffline
                  ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  : 'bg-teal-600 hover:bg-teal-500 text-white'
              } disabled:opacity-60`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? t('syncing') : t('syncNow')}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-slate-200 py-5 px-3">
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && (
                    <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-red-600 text-white">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-6 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
            <div className="font-semibold text-slate-800">INCURSION 2027 · FH-2</div>
            <div className="text-slate-600">
              Active: <span className="font-mono-code font-semibold">{workerProfile.workerId}</span> ({workerProfile.role})
            </div>
            <div className="text-slate-500 leading-relaxed">
              Offline verification runs locally on IndexedDB. Sync when online to update CDSCO NSQ records.
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-64 max-w-[80vw] bg-white h-full p-4 shadow-xl z-50 overflow-y-auto">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
                <span className="font-semibold text-slate-900">BatchEcho Menu</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                          isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                        }`
                      }
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge && (
                        <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-red-600 text-white">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-5">
          {/* Missing or Outdated Dataset Warning */}
          {!datasetStatus.hasDataset && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-amber-900">
                    {t('missingDatasetTitle')}
                  </h3>
                  <p className="text-xs text-amber-800 mt-0.5">{t('missingDatasetDesc')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSyncClick}
                disabled={isSyncing}
                className="shrink-0 px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold"
              >
                {t('syncNow')}
              </button>
            </div>
          )}

          {datasetStatus.hasDataset && datasetStatus.isOutdated && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-amber-900">
                    {t('outdatedDatasetTitle')}
                  </h3>
                  <p className="text-xs text-amber-800 mt-0.5">
                    {t('outdatedDatasetDesc')} ({datasetStatus.daysSinceSync} day(s) since last sync; threshold: {datasetStatus.thresholdDays}d)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSyncClick}
                disabled={isSyncing}
                className="shrink-0 px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold"
              >
                {t('syncNow')}
              </button>
            </div>
          )}

          {/* Sync Status Feedback Banner */}
          {syncBanner && (
            <div
              className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 text-sm ${
                syncBanner.type === 'success'
                  ? 'bg-teal-50 border-teal-300 text-teal-900'
                  : syncBanner.type === 'warning'
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-red-50 border-red-300 text-red-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {syncBanner.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-teal-700" />
                ) : (
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                )}
                <span>{syncBanner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setSyncBanner(null)}
                className="text-xs font-semibold opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          <Outlet />
        </main>
      </div>
    </div>
  );
}
