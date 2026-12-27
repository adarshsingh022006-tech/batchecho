import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  History,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { API_BASE_URL } from '../utils/offlineDb.js';
import { parseCdscoPdfFile, parseCsvAlerts } from '../utils/pdfParser.js';

export default function AdminPanelPage() {
  const { isEffectiveOffline, handleSync, t } = useApp();

  const [serverAlerts, setServerAlerts] = useState([]);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const [sourceSummary, setSourceSummary] = useState('Monthly CDSCO NSQ Alert Import');
  const [changelog, setChangelog] = useState('Verified batch records added via Admin Panel');
  const [stagedRecords, setStagedRecords] = useState([]);
  const [pdfRawPreview, setPdfRawPreview] = useState('');

  const [singleForm, setSingleForm] = useState({
    batchNumber: '',
    medicineName: '',
    manufacturer: '',
    mfgDate: '',
    expiryDate: '',
    reasonForFailure: '',
    testingLab: '',
    alertMonth: 'Custom Import',
    alertCategory: 'Central Lab',
    sourceDocument: '',
    isDemoData: false,
  });

  const fetchAdminData = async () => {
    if (isEffectiveOffline) return;
    setLoading(true);
    try {
      const [alertsRes, verRes] = await Promise.all([
        fetch(`${API_BASE_URL}/alerts`),
        fetch(`${API_BASE_URL}/alerts/versions`),
      ]);
      if (alertsRes.ok) {
        const d = await alertsRes.json();
        setServerAlerts(d.records || []);
      }
      if (verRes.ok) {
        const v = await verRes.json();
        setVersions(v.versions || []);
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: `Failed to connect to backend API: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, [isEffectiveOffline]);

  const handleFileImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setPdfRawPreview('');

    try {
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const parsed = await parseCdscoPdfFile(file, (msg) =>
          setStatusMsg({ type: 'warning', text: msg })
        );
        setPdfRawPreview(parsed.rawText.slice(0, 1500));
        setSourceSummary(
          `PDF Import${parsed.usedOcrFallback ? ' (OCR Fallback)' : ''}: ${file.name} (${parsed.pageCount} page(s))`
        );
        if (parsed.candidateRecords.length === 0) {
          setStatusMsg({
            type: 'warning',
            text: `Extracted text from ${file.name}, but could not auto-detect tabular rows. Review raw text below or add rows manually.`,
          });
        } else {
          setStagedRecords(parsed.candidateRecords);
          setStatusMsg({
            type: 'success',
            text: `PDF.js extracted ${parsed.candidateRecords.length} candidate record(s) from ${file.name}. Validate fields below before committing.`,
          });
        }
      } else if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        const rows = parseCsvAlerts(text, file.name);
        setStagedRecords(rows);
        setSourceSummary(`CSV Import: ${file.name}`);
      } else {
        const text = await file.text();
        const json = JSON.parse(text);
        const arr = Array.isArray(json) ? json : json.records || [];
        setStagedRecords(arr);
        setSourceSummary(`JSON Import: ${file.name}`);
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: `Failed to parse file: ${err.message}` });
    }
  };

  const handleAddSingleToStaged = (e) => {
    e.preventDefault();
    if (!singleForm.batchNumber.trim() || !singleForm.medicineName.trim()) return;
    setStagedRecords((prev) => [{ ...singleForm }, ...prev]);
    setSingleForm({
      batchNumber: '',
      medicineName: '',
      manufacturer: '',
      mfgDate: '',
      expiryDate: '',
      reasonForFailure: '',
      testingLab: '',
      alertMonth: 'Custom Import',
      alertCategory: 'Central Lab',
      sourceDocument: '',
      isDemoData: false,
    });
  };

  const commitStagedImport = async () => {
    if (isEffectiveOffline) {
      setStatusMsg({ type: 'error', text: 'Admin import requires online connection to the backend database.' });
      return;
    }
    if (stagedRecords.length === 0) return;
    try {
      const res = await fetch(`${API_BASE_URL}/alerts/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          records: stagedRecords,
          sourceSummary,
          changelog,
          importedBy: 'admin-ui',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');
      setStatusMsg({
        type: 'success',
        text: `${data.message} (${data.incompleteCount || 0} flagged incomplete, ${data.skippedDuplicates || 0} duplicate(s) skipped).`,
      });
      setStagedRecords([]);
      await fetchAdminData();
      await handleSync();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleSimulateUpdate = async () => {
    if (isEffectiveOffline) {
      setStatusMsg({ type: 'error', text: 'Switch online first to publish a demo update on the server.' });
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/alerts/simulate-update`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setStatusMsg({ type: 'success', text: data.message });
      await fetchAdminData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeleteRecord = async (id) => {
    try {
      const res = await fetch(`${API_BASE_URL}/alerts/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      await fetchAdminData();
      await handleSync();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const getMissingFields = (rec) => {
    const missing = [];
    if (!rec.batchNumber?.trim()) missing.push('batchNumber');
    if (!rec.medicineName?.trim()) missing.push('medicineName');
    if (!rec.manufacturer?.trim()) missing.push('manufacturer');
    if (!rec.sourceDocument?.trim()) missing.push('sourceDocument');
    return missing;
  };

  const handleDownloadSampleCsv = () => {
    const sampleCsv = [
      'batchNumber,medicineName,manufacturer,mfgDate,expiryDate,reasonForFailure,testingLab,alertMonth,alertCategory,sourceDocument,isDemoData',
      'DEMO-IMPORT-01,DEMO DATA: Azithromycin Oral Suspension IP 200mg/5ml,DEMO DATA — Sample Pharma Ltd,03/2025,02/2027,DEMO DATA — Assay failure test sample,DEMO Lab,Sample CSV Import,DEMO DATA,DEMO DATA — Sample CSV for Admin Import Demo,true',
      'DEMO-IMPORT-02,DEMO DATA: Incomplete Sample Vial,,04/2025,03/2027,DEMO DATA — Missing manufacturer & source validation demo,DEMO Lab,Sample CSV Import,DEMO DATA,,true',
    ].join('\n');
    const blob = new Blob([sampleCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'batchecho-sample-cdsco-import.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('navAdmin')}</h1>
          <p className="text-sm text-slate-600">{t('adminSubtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Sample CSV</span>
          </button>
          <button
            type="button"
            onClick={handleSimulateUpdate}
            disabled={isEffectiveOffline}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Publish Demo Sync Update (DEMO-PCM405)</span>
          </button>
          <button
            type="button"
            onClick={fetchAdminData}
            disabled={loading || isEffectiveOffline}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {isEffectiveOffline && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
          <span>
            You are currently in Offline Mode. PDF/CSV parsing still runs locally, but publishing new dataset
            versions to the server requires online connectivity.
          </span>
        </div>
      )}

      {statusMsg && (
        <div
          className={`rounded-xl border p-3.5 text-sm flex items-center gap-2 ${
            statusMsg.type === 'success'
              ? 'bg-teal-50 border-teal-300 text-teal-900'
              : statusMsg.type === 'warning'
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-red-50 border-red-300 text-red-900'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Import Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-teal-600" />
            <span>Import Monthly CDSCO File (PDF / CSV / JSON)</span>
          </h2>

          <label className="block border-2 border-dashed border-slate-300 hover:border-teal-500 rounded-xl p-6 text-center cursor-pointer transition">
            <FileText className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            <div className="text-sm font-semibold text-slate-800">
              Select CDSCO NSQ PDF, CSV, or JSON file
            </div>
            <div className="text-xs text-slate-500 mt-1">
              PDFs are reconstructed by table row/column coordinates via PDF.js before validation.
            </div>
            <input type="file" accept=".pdf,.csv,.json" onChange={handleFileImport} className="hidden" />
          </label>

          {pdfRawPreview && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <div className="text-xs font-semibold text-slate-700 mb-1">PDF.js Row-Grouped Text Preview</div>
              <pre className="text-[11px] font-mono-code text-slate-600 whitespace-pre-wrap max-h-32 overflow-y-auto">
                {pdfRawPreview}
              </pre>
            </div>
          )}
        </div>

        {/* Manual Single Record Entry */}
        <form
          onSubmit={handleAddSingleToStaged}
          className="rounded-xl bg-white border border-slate-200 p-5 space-y-3"
        >
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            <span>Stage Individual Alert Record</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={singleForm.batchNumber}
              onChange={(e) => setSingleForm({ ...singleForm, batchNumber: e.target.value })}
              placeholder="Batch No. *"
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-code uppercase"
            />
            <input
              type="text"
              required
              value={singleForm.medicineName}
              onChange={(e) => setSingleForm({ ...singleForm, medicineName: e.target.value })}
              placeholder="Medicine Name *"
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="text"
              value={singleForm.manufacturer}
              onChange={(e) => setSingleForm({ ...singleForm, manufacturer: e.target.value })}
              placeholder="Manufacturer (leave blank to test incomplete flag)"
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="text"
              value={singleForm.sourceDocument}
              onChange={(e) => setSingleForm({ ...singleForm, sourceDocument: e.target.value })}
              placeholder="Source Document Ref"
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="text"
              value={singleForm.reasonForFailure}
              onChange={(e) => setSingleForm({ ...singleForm, reasonForFailure: e.target.value })}
              placeholder="NSQ Failure Reason"
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <select
              value={singleForm.alertCategory}
              onChange={(e) =>
                setSingleForm({
                  ...singleForm,
                  alertCategory: e.target.value,
                  isDemoData: e.target.value === 'DEMO DATA',
                })
              }
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="Central Lab">Central Lab</option>
              <option value="State Lab">State Lab</option>
              <option value="Spurious">Spurious</option>
              <option value="DEMO DATA">DEMO DATA</option>
            </select>
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            Add to Validation Queue
          </button>
        </form>
      </div>

      {/* Staged Import Validation Queue */}
      {stagedRecords.length > 0 && (
        <section className="rounded-xl bg-white border border-teal-300 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-900">
                Staged Import Validation ({stagedRecords.length} record(s))
              </h3>
              <p className="text-xs text-slate-600">
                Records missing manufacturer or source document are flagged as incomplete for review.
              </p>
            </div>
            <button
              type="button"
              onClick={commitStagedImport}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              Publish New Dataset Version & Sync
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={sourceSummary}
              onChange={(e) => setSourceSummary(e.target.value)}
              placeholder="Dataset Version Source Summary"
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
            <input
              type="text"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="Changelog note"
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                  <th className="py-2 px-3">Batch</th>
                  <th className="py-2 px-3">Medicine</th>
                  <th className="py-2 px-3">Validation</th>
                  <th className="py-2 px-3">Missing Fields</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stagedRecords.map((rec, i) => {
                  const missing = getMissingFields(rec);
                  const handleDownloadSampleCsv = () => {
    const sampleCsv = [
      'batchNumber,medicineName,manufacturer,mfgDate,expiryDate,reasonForFailure,testingLab,alertMonth,alertCategory,sourceDocument,isDemoData',
      'DEMO-IMPORT-01,DEMO DATA: Azithromycin Oral Suspension IP 200mg/5ml,DEMO DATA — Sample Pharma Ltd,03/2025,02/2027,DEMO DATA — Assay failure test sample,DEMO Lab,Sample CSV Import,DEMO DATA,DEMO DATA — Sample CSV for Admin Import Demo,true',
      'DEMO-IMPORT-02,DEMO DATA: Incomplete Sample Vial,,04/2025,03/2027,DEMO DATA — Missing manufacturer & source validation demo,DEMO Lab,Sample CSV Import,DEMO DATA,,true',
    ].join('\n');
    const blob = new Blob([sampleCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'batchecho-sample-cdsco-import.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
                    <tr key={i}>
                      <td className="py-2 px-3 font-mono-code font-bold">{rec.batchNumber || '(missing)'}</td>
                      <td className="py-2 px-3">{rec.medicineName || '(missing)'}</td>
                      <td className="py-2 px-3">
                        {missing.length === 0 ? (
                          <span className="text-teal-700 font-semibold">Valid</span>
                        ) : (
                          <span className="text-amber-700 font-semibold">Incomplete</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-amber-800">{missing.join(', ') || 'None'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Dataset Version History */}
      <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
        <h2 className="font-semibold text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-700" />
          <span>Dataset Version History ({versions.length})</span>
        </h2>

        <div className="divide-y divide-slate-100">
          {versions.map((v) => (
            <div
              key={v._id || v.version}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-code font-bold text-slate-900">v{v.version}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {v.recordCount} total ({v.addedCount} added)
                  </span>
                  {v.includesDemoData && (
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold">
                      Includes DEMO DATA
                    </span>
                  )}
                </div>
                <div className="text-slate-700 mt-0.5">{v.sourceSummary}</div>
              </div>
              <div className="text-slate-500">
                {new Date(v.publishedAt).toLocaleString()} · by {v.importedBy}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Server Alert Management Table */}
      <section className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-slate-900 text-sm">
          Server Alert Records ({serverAlerts.length})
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
              <th className="py-2.5 px-4">Batch</th>
              <th className="py-2.5 px-4">Medicine</th>
              <th className="py-2.5 px-4">Source</th>
              <th className="py-2.5 px-4">Validation</th>
              <th className="py-2.5 px-4 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {serverAlerts.map((rec) => (
              <tr key={rec._id}>
                <td className="py-2.5 px-4 font-mono-code font-bold text-slate-900">
                  {rec.batchNumber}
                  {rec.isDemoData && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px]">
                      DEMO
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-4 text-slate-800">{rec.medicineName}</td>
                <td className="py-2.5 px-4 text-slate-600">{rec.sourceDocument || 'Missing'}</td>
                <td className="py-2.5 px-4">
                  {rec.validationStatus === 'incomplete' ? (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Incomplete ({rec.missingFields?.join(', ')})
                    </span>
                  ) : (
                    <span className="text-teal-700 font-semibold">Valid</span>
                  )}
                </td>
                <td className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleDeleteRecord(rec._id)}
                    className="p-1 rounded text-slate-400 hover:text-red-600"
                    aria-label="Delete alert record"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
