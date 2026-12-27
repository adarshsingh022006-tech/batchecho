import React, { useState } from 'react';
import { Globe, HardDrive, Trash2, UserCheck, Volume2, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { LANGUAGES } from '../utils/i18n.js';
import { isSpeechSupported, speakText } from '../utils/speech.js';

export default function SettingsPage() {
  const {
    lang,
    setLanguage,
    t,
    voiceAutoAnnounce,
    setVoiceAutoAnnounce,
    workerProfile,
    setWorkerProfile,
    simulatedOffline,
    setSimulatedOffline,
    datasetStatus,
    setOutdatedThresholdDays,
    handleClearLocalDataset,
  } = useApp();

  const [thresholdInput, setThresholdInput] = useState(datasetStatus.thresholdDays || 30);
  const [workerForm, setWorkerForm] = useState(workerProfile);
  const [workerSaved, setWorkerSaved] = useState(false);

  const handleSaveWorker = async (e) => {
    e.preventDefault();
    await setWorkerProfile(workerForm);
    setWorkerSaved(true);
    setTimeout(() => setWorkerSaved(false), 2500);
  };

  const handleSaveThreshold = async (e) => {
    e.preventDefault();
    await setOutdatedThresholdDays(thresholdInput);
  };

  const handleTestVoice = () => {
    const sample = t('voiceMatch', {
      batch: 'GTL1317',
      medicine: 'Calxia-500',
    });
    speakText(sample, lang);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('navSettings')}</h1>
        <p className="text-sm text-slate-600">
          Configure display language, browser voice announcements, offline testing controls, and local IndexedDB
          storage.
        </p>
      </div>

      {/* Language & Voice */}
      <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <Globe className="w-4 h-4 text-teal-600" />
          <span>Language & Voice Assistance</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLanguage(l.code)}
              className={`p-3.5 rounded-xl border text-left transition ${
                lang === l.code
                  ? 'border-teal-600 bg-teal-50 text-teal-950'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="font-semibold text-sm">{l.nativeLabel}</div>
              <div className="text-xs text-slate-500">{l.label}</div>
            </button>
          ))}
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex items-center gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={voiceAutoAnnounce}
              onChange={(e) => setVoiceAutoAnnounce(e.target.checked)}
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <span>Auto-announce verification results & unclear OCR digits via Browser Speech API</span>
          </label>

          <button
            type="button"
            disabled={!isSpeechSupported()}
            onClick={handleTestVoice}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Volume2 className="w-4 h-4" />
            <span>Test Voice ({lang.toUpperCase()})</span>
          </button>
        </div>
      </section>

      {/* ASHA / Pharmacist Worker Profile (Zero-Password Audit Stamp) */}
      <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <UserCheck className="w-4 h-4 text-blue-600" />
          <span>Worker / ASHA / Pharmacist Profile (Audit Stamp)</span>
        </div>
        <form onSubmit={handleSaveWorker} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Worker ID</label>
            <input
              type="text"
              value={workerForm.workerId}
              onChange={(e) => setWorkerForm({ ...workerForm, workerId: e.target.value })}
              placeholder="e.g. ASHA-MH-104"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-code text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
            <select
              value={workerForm.role}
              onChange={(e) => setWorkerForm({ ...workerForm, role: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="Pharmacist">Pharmacist</option>
              <option value="ASHA Worker">ASHA Worker</option>
              <option value="PHC Medical Officer">PHC Medical Officer</option>
            </select>
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Clinic / Pharmacy</label>
              <input
                type="text"
                value={workerForm.facilityName}
                onChange={(e) => setWorkerForm({ ...workerForm, facilityName: e.target.value })}
                placeholder="PHC / Pharmacy"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold h-[38px]"
            >
              {workerSaved ? 'Saved' : 'Save'}
            </button>
          </div>
        </form>
      </section>

      {/* Offline & Dataset Freshness */}
      <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <WifiOff className="w-4 h-4 text-amber-600" />
          <span>Offline Mode & Dataset Freshness</span>
        </div>

        <label className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
          <div>
            <div className="text-sm font-semibold text-slate-900">Simulate Airplane / Offline Mode</div>
            <div className="text-xs text-slate-600">
              Blocks server sync requests and forces 100% local IndexedDB verification for demonstration.
            </div>
          </div>
          <input
            type="checkbox"
            checked={simulatedOffline}
            onChange={(e) => setSimulatedOffline(e.target.checked)}
            className="w-5 h-5 rounded border-slate-300 text-teal-600"
          />
        </label>

        <form onSubmit={handleSaveThreshold} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Warn when local dataset is older than (days)
            </label>
            <input
              type="number"
              min="0"
              max="365"
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
              className="w-32 px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
          >
            Save Threshold
          </button>
        </form>
      </section>

      {/* Local Storage Inspection & Reset */}
      <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <HardDrive className="w-4 h-4 text-blue-600" />
          <span>Local IndexedDB Storage</span>
        </div>

        <div className="text-xs text-slate-600 space-y-1">
          <div>
            Cached Alert Records: <strong>{datasetStatus.recordCount}</strong>
          </div>
          <div>
            Active Version:{' '}
            <strong className="font-mono-code">
              {datasetStatus.hasDataset ? `v${datasetStatus.datasetVersion}` : 'None'}
            </strong>
          </div>
          <div>
            Service Worker Active:{' '}
            <strong>
              {typeof navigator !== 'undefined' && 'serviceWorker' in navigator
                ? navigator.serviceWorker.controller
                  ? 'Yes (Offline Shell Ready)'
                  : 'Supported (Reload once after build/preview)'
                : 'Unsupported'}
            </strong>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClearLocalDataset}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold"
        >
          <Trash2 className="w-4 h-4" />
          <span>Clear Local Alert Dataset (Test Missing Dataset State)</span>
        </button>
      </section>
    </div>
  );
}
