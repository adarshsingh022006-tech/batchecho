import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Tesseract from 'tesseract.js';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Crop,
  FileImage,
  Loader2,
  QrCode,
  RotateCw,
  ShieldCheck,
  Sparkles,
  StopCircle,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  createSamplePackagingImage,
  parseGs1OrQrPayload,
  parseMedicineOcrText,
  preprocessImageCanvas,
} from '../utils/ocrParser.js';
import { speakText } from '../utils/speech.js';

export default function ScanMedicinePage() {
  const navigate = useNavigate();
  const { runVerification, lang, t, voiceAutoAnnounce } = useApp();

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [capturedUrl, setCapturedUrl] = useState('');
  const [annotatedUrl, setAnnotatedUrl] = useState('');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [binaryThreshold, setBinaryThreshold] = useState(false);
  const [cropFocus, setCropFocus] = useState(false);

  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatusText, setOcrStatusText] = useState('');
  const [rawOcrText, setRawOcrText] = useState('');
  const [barcodeMatchNote, setBarcodeMatchNote] = useState('');
  const [lowConfWords, setLowConfWords] = useState([]);

  const [form, setForm] = useState({
    batchNumber: '',
    medicineName: '',
    manufacturer: '',
    expiryDate: '',
    hasUncertainOcr: false,
  });

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is not supported in this browser. Please upload a packaging photo.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        `Camera permission denied or device unavailable (${err.message}). You can upload a strip image or use the sample label generator below.`
      );
    }
  };

  const runOcrOnImageUrl = async (
    dataUrl,
    opts = { rotationDeg, binaryThreshold, cropFocus }
  ) => {
    setOcrRunning(true);
    setOcrProgress(0);
    setOcrStatusText('Initializing offline Tesseract OCR...');
    setRawOcrText('');
    setAnnotatedUrl('');
    setBarcodeMatchNote('');
    setLowConfWords([]);

    try {
      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      // 1. Attempt native 2D QR / DataMatrix / Barcode detection if supported
      let barcodeParsed = null;
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          const detector = new window.BarcodeDetector({
            formats: ['qr_code', 'data_matrix', 'code_128', 'ean_13'],
          });
          const codes = await detector.detect(img);
          if (codes?.length > 0 && codes[0].rawValue) {
            barcodeParsed = parseGs1OrQrPayload(codes[0].rawValue);
            if (barcodeParsed) {
              setBarcodeMatchNote(`2D Barcode / QR detected: ${codes[0].rawValue.slice(0, 60)}`);
            }
          }
        } catch {
          // Ignore unsupported format errors and proceed with OCR
        }
      }

      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = img.width;
      rawCanvas.height = img.height;
      rawCanvas.getContext('2d').drawImage(img, 0, 0);
      const enhancedCanvas = preprocessImageCanvas(rawCanvas, opts);

      const worker = await Tesseract.createWorker('eng', 1, {
        workerPath: '/tesseract/worker.min.js',
        corePath: '/tesseract/',
        langPath: '/tesseract',
        logger: (m) => {
          if (m.status) setOcrStatusText(m.status);
          if (typeof m.progress === 'number') setOcrProgress(Math.round(m.progress * 100));
        },
      });

      const { data } = await worker.recognize(enhancedCanvas);
      await worker.terminate();

      const text = data?.text || '';
      const words = data?.words || [];
      setRawOcrText(text);

      const parsed = parseMedicineOcrText(text, words);
      setLowConfWords(parsed.lowConfidenceWords);

      // Draw Detector + Recogniser bounding boxes over enhanced canvas for detected batch/expiry tokens
      if (words.length > 0) {
        const boxCanvas = document.createElement('canvas');
        boxCanvas.width = enhancedCanvas.width;
        boxCanvas.height = enhancedCanvas.height;
        const bCtx = boxCanvas.getContext('2d');
        bCtx.drawImage(enhancedCanvas, 0, 0);
        bCtx.lineWidth = 3;
        bCtx.font = 'bold 14px sans-serif';

        for (const w of words) {
          if (!w.bbox || !w.text) continue;
          const clean = w.text.toUpperCase().replace(/[^A-Z0-9-]/g, '');
          const isBatchHit = parsed.batchNumber && clean && parsed.batchNumber.includes(clean) && clean.length >= 2;
          const isExpHit = parsed.expiryDate && w.text.includes(parsed.expiryDate);
          if (!isBatchHit && !isExpHit) continue;

          const { x0, y0, x1, y1 } = w.bbox;
          bCtx.strokeStyle = isBatchHit ? '#0D9488' : '#1D4ED8';
          bCtx.strokeRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
          bCtx.fillStyle = isBatchHit ? '#0D9488' : '#1D4ED8';
          bCtx.fillText(isBatchHit ? 'BATCH' : 'EXP', x0 - 4, Math.max(14, y0 - 8));
        }
        setAnnotatedUrl(boxCanvas.toDataURL('image/png'));
      }

      setForm({
        batchNumber: barcodeParsed?.batchNumber || parsed.batchNumber,
        medicineName: barcodeParsed?.medicineName || parsed.medicineName,
        manufacturer: barcodeParsed?.manufacturer || parsed.manufacturer,
        expiryDate: barcodeParsed?.expiryDate || parsed.expiryDate,
        hasUncertainOcr: barcodeParsed?.batchNumber ? false : parsed.hasUncertainOcr,
      });

      if (!barcodeParsed?.batchNumber && parsed.hasUncertainOcr && voiceAutoAnnounce) {
        speakText(t('voiceUncertainOcr'), lang);
      }
    } catch (err) {
      setCameraError(`OCR processing failed: ${err.message}. Enter the batch number manually below.`);
    } finally {
      setOcrRunning(false);
    }
  };

  const captureFrame = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    setCapturedUrl(dataUrl);
    setRotationDeg(0);
    stopCamera();
    await runOcrOnImageUrl(dataUrl, { rotationDeg: 0, binaryThreshold, cropFocus });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const url = String(reader.result || '');
      setCapturedUrl(url);
      setRotationDeg(0);
      await runOcrOnImageUrl(url, { rotationDeg: 0, binaryThreshold, cropFocus });
    };
    reader.readAsDataURL(file);
  };

  const handleSampleImage = async (preset) => {
    const url = createSamplePackagingImage(preset);
    setCapturedUrl(url);
    setRotationDeg(0);
    await runOcrOnImageUrl(url, { rotationDeg: 0, binaryThreshold: false, cropFocus: false });
  };

  const handleReprocess = async (nextOpts = {}) => {
    if (!capturedUrl) return;
    const merged = {
      rotationDeg: nextOpts.rotationDeg ?? rotationDeg,
      binaryThreshold: nextOpts.binaryThreshold ?? binaryThreshold,
      cropFocus: nextOpts.cropFocus ?? cropFocus,
    };
    await runOcrOnImageUrl(capturedUrl, merged);
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!form.batchNumber.trim()) return;
    await runVerification(form, 'ocr');
    navigate('/result');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('navScan')}</h1>
        <p className="text-sm text-slate-600">{t('scanSubtitle')}</p>
      </div>

      {cameraError && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <span>{cameraError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Camera / Image Capture */}
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-900">1. {t('scanStep1')}</h2>
            <div className="flex flex-wrap gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                >
                  <Camera className="w-4 h-4" />
                  <span>{t('openCamera')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                >
                  <StopCircle className="w-4 h-4" />
                  <span>{t('stopCamera')}</span>
                </button>
              )}

              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{t('uploadImage')}</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="rounded-xl bg-slate-950 aspect-video overflow-hidden flex items-center justify-center relative border border-slate-200">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && (annotatedUrl || capturedUrl) && (
              <img
                src={annotatedUrl || capturedUrl}
                alt="Captured packaging"
                style={{ transform: annotatedUrl ? undefined : `rotate(${rotationDeg}deg)` }}
                className="w-full h-full object-contain bg-white transition-transform"
              />
            )}
            {!cameraActive && !capturedUrl && (
              <div className="text-center text-slate-400 p-6 space-y-2">
                <FileImage className="w-10 h-10 mx-auto opacity-60" />
                <p className="text-xs">
                  Start your camera, upload a strip photo, or generate a sample label below to test offline OCR.
                </p>
              </div>
            )}
          </div>

          {/* Shiny Foil & Orientation Pre-Processing Controls */}
          {capturedUrl && !cameraActive && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={ocrRunning}
                onClick={() => {
                  const nextRot = (rotationDeg + 90) % 360;
                  setRotationDeg(nextRot);
                  handleReprocess({ rotationDeg: nextRot });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Rotate ({rotationDeg}°)</span>
              </button>

              <button
                type="button"
                disabled={ocrRunning}
                onClick={() => {
                  const next = !binaryThreshold;
                  setBinaryThreshold(next);
                  handleReprocess({ binaryThreshold: next });
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                  binaryThreshold
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>Foil Binarize</span>
              </button>

              <button
                type="button"
                disabled={ocrRunning}
                onClick={() => {
                  const next = !cropFocus;
                  setCropFocus(next);
                  handleReprocess({ cropFocus: next });
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                  cropFocus
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Crop className="w-3.5 h-3.5" />
                <span>Center Strip Crop</span>
              </button>
            </div>
          )}

          {cameraActive && (
            <button
              type="button"
              onClick={captureFrame}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm"
            >
              Capture Frame & Run OCR
            </button>
          )}

          {ocrRunning && (
            <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {ocrStatusText}
                </span>
                <span>{ocrProgress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-blue-200 overflow-hidden">
                <div className="h-full bg-blue-600 transition-all" style={{ width: `${ocrProgress}%` }} />
              </div>
            </div>
          )}

          {barcodeMatchNote && (
            <div className="rounded-lg bg-teal-50 border border-teal-200 p-2.5 text-xs text-teal-900 flex items-center gap-2">
              <QrCode className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{barcodeMatchNote}</span>
            </div>
          )}

          {/* Quick OCR Sample Image Generators */}
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              <span>Test real offline Tesseract OCR on generated packaging labels:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={ocrRunning}
                onClick={() =>
                  handleSampleImage({
                    medicineName: 'CALXIA-500 (Calcium Carbonate + Vit D3)',
                    batchNumber: 'GTL1317',
                    mfgDate: '12/2024',
                    expiryDate: '11/2026',
                    manufacturer: 'Mfg. by: M/s. Gidsha Pharmaceuticals',
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium"
              >
                Test Official May 2025 Strip (GTL1317)
              </button>
              <button
                type="button"
                disabled={ocrRunning}
                onClick={() =>
                  handleSampleImage({
                    medicineName: 'DEXONA INJECTION IP',
                    batchNumber: 'N4OO726',
                    mfgDate: '06/2024',
                    expiryDate: '11/2025',
                    manufacturer: 'Mfg. by: Zydus Healthcare Limited',
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-medium"
              >
                Test Ambiguous O/0 Read (N4OO726)
              </button>
              <button
                type="button"
                disabled={ocrRunning}
                onClick={() =>
                  handleSampleImage({
                    medicineName: 'CALXIA-500 (Foil Strip)',
                    batchNumber: 'GTL1317',
                    mfgDate: '12/2024',
                    expiryDate: '11/2026',
                    manufacturer: 'Mfg. by: M/s. Gidsha Pharmaceuticals',
                    stressEffects: true,
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-xs font-medium"
              >
                Test Glare + Blur + Dot-Matrix (GTL1317)
              </button>
            </div>
          </div>

          {rawOcrText && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <div className="text-xs font-semibold text-slate-700 mb-1">Raw OCR Output</div>
              <pre className="text-xs font-mono-code text-slate-600 whitespace-pre-wrap max-h-32 overflow-y-auto">
                {rawOcrText}
              </pre>
            </div>
          )}
        </div>

        {/* Right: Review & Correct Extracted Fields */}
        <form onSubmit={handleVerifySubmit} className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">2. {t('scanStep2')}</h2>
            {rawOcrText && !form.hasUncertainOcr && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                <CheckCircle2 className="w-4 h-4" /> Extracted
              </span>
            )}
          </div>

          {form.hasUncertainOcr && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <span>Uncertain OCR Characters Flagged — Manual Confirmation Required</span>
              </div>
              <p>
                BatchEcho never automatically assumes unclear digits. Verify characters such as <code>0/O</code>,{' '}
                <code>1/I/L</code>, <code>5/S</code>, or use <code>?</code> for illegible characters.
              </p>
              {lowConfWords.length > 0 && (
                <div className="text-[11px] text-amber-800 pt-1">
                  Low-confidence tokens:{' '}
                  {lowConfWords.slice(0, 6).map((w, i) => (
                    <span key={i} className="inline-block mr-2 font-mono-code">
                      {w.text} ({w.confidence}%)
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('batchNumberLabel')} *
              </label>
              <input
                type="text"
                required
                value={form.batchNumber}
                onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                placeholder="e.g. GTL1317 or GTL13?7"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono-code text-sm uppercase focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('medicineNameLabel')}
              </label>
              <input
                type="text"
                value={form.medicineName}
                onChange={(e) => setForm({ ...form, medicineName: e.target.value })}
                placeholder="e.g. CALXIA-500 / Pantoprazole"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('manufacturerLabel')}
                </label>
                <input
                  type="text"
                  value={form.manufacturer}
                  onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                  placeholder="e.g. Gidsha Pharmaceuticals"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('expiryLabel')}
                </label>
                <input
                  type="text"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  placeholder="e.g. 11/2026"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
              <input
                type="checkbox"
                checked={form.hasUncertainOcr}
                onChange={(e) => setForm({ ...form, hasUncertainOcr: e.target.checked })}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>Some batch digits on the physical strip are worn or uncertain (forces Near Match check)</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={!form.batchNumber.trim()}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm disabled:opacity-50 transition"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t('verifyBatchBtn')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
