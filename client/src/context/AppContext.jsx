import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createTranslator } from '../utils/i18n.js';
import {
  clearLocalDatasetOnly,
  getAllLocalAlerts,
  getDatasetStatus,
  getMeta,
  getShelfBatches,
  getVerificationHistory,
  loadDemoWorkspaceData,
  recheckAllShelfBatches,
  setMeta,
  syncAlertsFromServer,
  verifyBatchOffline,
} from '../utils/offlineDb.js';
import { buildVerificationAnnouncement, speakText, stopSpeaking } from '../utils/speech.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [lang, setLangState] = useState('en');
  const [voiceAutoAnnounce, setVoiceAutoAnnounceState] = useState(true);
  const [workerProfile, setWorkerProfileState] = useState({
    workerId: 'PHARM-01',
    role: 'Pharmacist',
    facilityName: 'Community Counter',
  });
  const [isBrowserOnline, setIsBrowserOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [datasetStatus, setDatasetStatus] = useState({
    hasDataset: false,
    recordCount: 0,
    datasetVersion: null,
    publishedAt: null,
    lastSyncedAt: null,
    isOutdated: true,
    outdatedReason: 'MISSING_DATASET',
    daysSinceSync: null,
    thresholdDays: 30,
    versions: [],
  });
  const [alerts, setAlerts] = useState([]);
  const [shelfBatches, setShelfBatches] = useState([]);
  const [history, setHistory] = useState([]);
  const [lastResult, setLastResult] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncBanner, setSyncBanner] = useState(null);
  const [ready, setReady] = useState(false);

  const isEffectiveOffline = !isBrowserOnline || simulatedOffline;
  const t = useMemo(() => createTranslator(lang), [lang]);

  const refreshLocalState = useCallback(async () => {
    const [status, localAlerts, shelves, hist, savedLang, savedVoice, savedWorker] = await Promise.all([
      getDatasetStatus(),
      getAllLocalAlerts(),
      getShelfBatches(),
      getVerificationHistory(30),
      getMeta('language', 'en'),
      getMeta('voiceAutoAnnounce', true),
      getMeta('workerProfile', null),
    ]);
    setDatasetStatus(status);
    setAlerts(localAlerts);
    setShelfBatches(shelves);
    setHistory(hist);
    if (savedLang) setLangState(savedLang);
    if (typeof savedVoice === 'boolean') setVoiceAutoAnnounceState(savedVoice);
    if (savedWorker) setWorkerProfileState(savedWorker);
    setReady(true);
  }, []);

  useEffect(() => {
    refreshLocalState();
  }, [refreshLocalState]);

  useEffect(() => {
    const handleOnline = () => setIsBrowserOnline(true);
    const handleOffline = () => setIsBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const setLanguage = useCallback(async (newLang) => {
    setLangState(newLang);
    await setMeta('language', newLang);
  }, []);

  const setVoiceAutoAnnounce = useCallback(async (enabled) => {
    setVoiceAutoAnnounceState(enabled);
    await setMeta('voiceAutoAnnounce', enabled);
  }, []);

  const setWorkerProfile = useCallback(async (profile) => {
    const cleaned = {
      workerId: String(profile?.workerId || 'PHARM-01').trim(),
      role: String(profile?.role || 'Pharmacist').trim(),
      facilityName: String(profile?.facilityName || 'Community Counter').trim(),
    };
    setWorkerProfileState(cleaned);
    await setMeta('workerProfile', cleaned);
  }, []);

  const setOutdatedThresholdDays = useCallback(
    async (days) => {
      const clamped = Math.max(1, Math.min(365, Number(days) || 30));
      await setMeta('outdatedThresholdDays', clamped);
      await refreshLocalState();
    },
    [refreshLocalState]
  );

  const handleSync = useCallback(async () => {
    setIsSyncing(true);
    setSyncBanner(null);
    try {
      const summary = await syncAlertsFromServer({ simulatedOffline: isEffectiveOffline });
      await refreshLocalState();
      const recheck = summary.recheckSummary;
      const syncLabel =
        summary.syncMode === 'delta'
          ? `Delta Sync v${summary.datasetVersion}: +${summary.deliveredCount} new record(s) (${(summary.deliveredPayloadBytes / 1024).toFixed(1)} KB vs ${(summary.fullPayloadBytes / 1024).toFixed(1)} KB full).`
          : `Full Sync v${summary.datasetVersion}: cached ${summary.totalRecords} alerts locally.`;
      const msg =
        recheck.recheckedCount > 0
          ? `${syncLabel} Rechecked ${recheck.recheckedCount} shelf batch(es): ${recheck.flaggedBatches.length} flagged (${recheck.newlyFlagged.length} newly affected).`
          : `${syncLabel} Ready for offline verification.`;
      setSyncBanner({ type: 'success', text: msg });
      return summary;
    } catch (err) {
      setSyncBanner({ type: 'error', text: err.message });
      throw err;
    } finally {
      setIsSyncing(false);
    }
  }, [isEffectiveOffline, refreshLocalState]);

  const runVerification = useCallback(
    async (query, channel = 'manual') => {
      const checkedBy = `${workerProfile.workerId} (${workerProfile.role})`;
      const result = await verifyBatchOffline({ ...query, checkedBy }, channel);
      setLastResult(result);
      await refreshLocalState();
      if (!result.error && voiceAutoAnnounce) {
        const text = buildVerificationAnnouncement(result, lang, t);
        speakText(text, lang);
      }
      return result;
    },
    [lang, refreshLocalState, t, voiceAutoAnnounce, workerProfile]
  );

  const handleRecheckShelves = useCallback(async () => {
    const summary = await recheckAllShelfBatches();
    await refreshLocalState();
    return summary;
  }, [refreshLocalState]);

  const handleClearLocalDataset = useCallback(async () => {
    await clearLocalDatasetOnly();
    await refreshLocalState();
    setSyncBanner({
      type: 'warning',
      text: 'Local IndexedDB alert dataset cleared. Offline verification will warn until you sync again.',
    });
  }, [refreshLocalState]);

  const handleLoadDemoWorkspace = useCallback(async () => {
    setIsSyncing(true);
    setSyncBanner(null);
    try {
      const res = await loadDemoWorkspaceData();
      await refreshLocalState();
      setSyncBanner({
        type: 'success',
        text: `Loaded Demo Workspace: ${res.totalRecords} alerts cached (v${res.datasetVersion}), ${res.demoShelvesAdded} pharmacy shelves populated (A1–D1), and 3 sample checks logged.`,
      });
    } catch (err) {
      setSyncBanner({ type: 'error', text: err.message });
    } finally {
      setIsSyncing(false);
    }
  }, [refreshLocalState]);

  const speakCurrentResult = useCallback(
    (res = lastResult) => {
      if (!res || res.error) return;
      const text = buildVerificationAnnouncement(res, lang, t);
      speakText(text, lang);
    },
    [lang, lastResult, t]
  );

  const value = {
    ready,
    lang,
    setLanguage,
    t,
    voiceAutoAnnounce,
    setVoiceAutoAnnounce,
    workerProfile,
    setWorkerProfile,
    speakCurrentResult,
    stopSpeaking,
    isBrowserOnline,
    simulatedOffline,
    setSimulatedOffline,
    isEffectiveOffline,
    datasetStatus,
    alerts,
    shelfBatches,
    history,
    lastResult,
    setLastResult,
    isSyncing,
    syncBanner,
    setSyncBanner,
    handleSync,
    runVerification,
    handleRecheckShelves,
    handleClearLocalDataset,
    handleLoadDemoWorkspace,
    setOutdatedThresholdDays,
    refreshLocalState,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
