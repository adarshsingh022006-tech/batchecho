# BatchEcho

**Offline Medicine Batch Checker for Substandard & Recalled Medicines**  
**Team:** Chulbule Coders · **Hackathon:** INCURSION 2027 (Track 3 – Health · FH-2)

- **Live Website:** https://batchecho.vercel.app  
- **GitHub Repo:** https://github.com/adarshsingh022006-tech/batchecho  

---

## What Does BatchEcho Do?

Every month, **CDSCO** (India's drug regulator) publishes lists of medicines that failed quality tests (**NSQ — Not of Standard Quality**).  
Rural pharmacists and ASHA health workers cannot open big PDF files at the counter, and many clinics have weak or no internet.

**BatchEcho** solves this simply:
1. **Sync once when online:** Download the latest CDSCO alert list onto your phone or laptop (`IndexedDB`).
2. **Check anytime offline:** Even in **airplane mode**, scan a medicine strip with the camera or type the batch number.
3. **Clear 3-way answer in seconds:**
   - **MATCH (Red):** Exact match with an alert list. Do not give to patients. Quarantine it.
   - **NEAR MATCH (Yellow):** Similar code or unclear OCR letters (like `0` vs `O`, `1` vs `I`). Check the pack carefully.
   - **NOT LISTED (Grey):** Not found in your saved alert list. *(Note: Not Listed never means the medicine is 100% safe or approved.)*
4. **Track your shelves:** Save medicines with shelf names (`A1`, `B2`, `C3`). When you sync new alerts next month, BatchEcho checks all your shelves automatically and lets you download a CSV report.
5. **Works in 3 languages + voice:** English, Hindi (हिन्दी), and Marathi (मराठी) text and voice alerts.

---

## Main Features

- **Real Offline PWA:** Full app and OCR engine (`Tesseract.js` + `eng.traineddata.gz`) are cached on your device so it opens and scans without internet.
- **Camera & Photo Scanner:** Reads batch number, medicine name, manufacturer, and expiry date. Highlights `BATCH` and `EXP` boxes on the image and never guesses unclear digits.
- **Smart Verification Comparison (`/benchmark`):** Compares simple **Read-then-Fuzzy** matching against **Closed-Set Multi-Field** matching (Batch + Medicine + Manufacturer + Expiry together) and shows **Miss Rate** and **False-Alarm Rate**.
- **Monthly Delta Updates:** After the first sync, future syncs download only new changes instead of the whole list.
- **Admin Importer (`/admin`):** Upload future monthly CDSCO **PDF** (via `PDF.js`), **CSV**, or **JSON** files, check missing fields, and track dataset versions.
- **Authentic Reference Data:** Starts with real **May 2025 CDSCO NSQ** records (such as `GTL1317`, `AA013026`, `T-2916`, `N400726`, `111`, `PSB-B00225`). Any test entries are clearly marked as **`DEMO DATA`**.

---

## Built With

- **Frontend:** React, Vite, Tailwind CSS, IndexedDB (`idb`), `Tesseract.js`, `PDF.js`, `vite-plugin-pwa`, Web Speech API
- **Backend:** Node.js, Express.js, MongoDB (`Mongoose`) with automatic local JSON fallback if MongoDB is not running

---

## How to Run on Your Computer

You need **Node.js (v20 or newer)** installed.

```bash
# 1. Go to the project folder
cd batchecho

# 2. Install all packages (root, server, and client)
npm run install:all

# 3. (Optional) Copy environment files
#    server/.env.example -> server/.env
#    client/.env.example -> client/.env

# 4. Seed the database (uses MongoDB if running, or local JSON file)
npm run seed

# 5. Start both backend (5001) and frontend (5173)
npm run dev
```

Open **http://localhost:5173** in your browser.

### Environment Variables

**`server/.env`**
```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/batchecho
CLIENT_ORIGIN=http://localhost:5173
```

**`client/.env`**
```env
VITE_API_BASE_URL=http://localhost:5001/api
```

---

## How to Test Offline Mode

To test full airplane-mode reload (Service Worker):
```bash
npm run build
npm run start
```
1. Open **http://localhost:4173**
2. Click **Sync Alerts** once while online.
3. Turn on **Offline** in Chrome DevTools (`Network -> Offline`) or use the **Online/Offline** toggle in the top bar.
4. Reload the page and check batches — verification still works without internet.

---

## Quick Test Batches

- **Exact Match (Real May 2025):** `GTL1317` (CALXIA-500) or `N400726` (Dexona)
- **Near Match (OCR Mistake):** `AA013O26` (letter `O` instead of `0`) or `GTL13?7`
- **Not Listed Test:** `SAFE99412`

Printable demo medicine strips for camera testing are also included at:  
`http://localhost:5173/demo-samples/print-demo-strips.html`

---

## Run Automated Tests

```bash
npm test
```
This runs `8` backend tests and `8` frontend offline/OCR/PDF tests.

---

## Data Sources, Synthetic Generation & Limitations

### 1. Real Public Data Source
- **Source:** Official **CDSCO Not of Standard Quality (NSQ)** public drug alert reports for **May 2025** ([cdscoonline.gov.in/CDSCO/viewPublicNSQDrug](https://cdscoonline.gov.in/CDSCO/viewPublicNSQDrug)).
- **Authentic Seeded Batches (9 records, `isDemoData: false`):**
  - `GTL1317`, `GTL1295`, `GTL1316` — *CALXIA-500* (Gidsha Pharmaceuticals, CDL Kolkata)
  - `AA013026`, `AA013047` — *Pantoprazole for Injection BP 40 mg* (ANG Lifesciences, CDL Kolkata)
  - `T-2916` — *Sitajack-M* (Jackson Laboratories, CDL Kolkata)
  - `N400726` — *Dexona Injection IP* (Zydus Healthcare, CDL Kolkata)
  - `111` — *WA-PLEX Vitamin B Complex Injection* (Weismanna Health Care, CDL Kolkata)
  - `PSB-B00225` — *Gutwell Suspension* (Prosafe Biologicals, State Lab Telangana)

### 2. Synthetic Data (`DEMO DATA`) & How It Was Generated
- **Synthetic Alert Records (`isDemoData: true`):** `DEMO-AMX802`, `DEMO-SYR104`, `DEMO-CEF209`, and the simulated delta update `DEMO-PCM405` are clearly tagged as **`DEMO DATA`** in the UI and database so judges can test near-matches and post-sync shelf rechecks without inventing fake official CDSCO alerts.
- **Synthetic Pack Images:** Generated locally using HTML5 Canvas (`createSamplePackagingImage` in `client/src/utils/ocrParser.js` and printable sheets in `client/public/demo-samples/print-demo-strips.html`), including a **Glare + Blur + Dot-Matrix** stress test mode to simulate real shiny blister packaging.
- **No Personal or Payment Data:** The app stores zero real patient records or payment details; Worker IDs (e.g., `PHARM-01`) are local counter labels.

### 3. Known Limitations
- **Initial Dataset Scope:** Pre-seeded with 1 month of authentic CDSCO NSQ records (May 2025); additional monthly PDF/CSV files are loaded via the Admin Importer (`/admin`).
- **Scanned PDF Accuracy:** Digital CDSCO PDFs parse cleanly via PDF.js coordinate row grouping; image-only scanned PDFs fall back to Tesseract OCR (up to 3 pages per upload) and still require admin validation before publishing.
- **Benchmark Dataset Size:** The `/benchmark` Miss-Rate vs. False-Alarm Rate table evaluates 12 curated clean, OCR-confused, and conflicting-product test cases rather than a large corpus of curved physical foil photographs.
- **Cloud Persistence on Vercel:** Local development saves to MongoDB (`127.0.0.1:27017`); the Vercel deployment uses `/tmp` fallback unless a MongoDB Atlas `MONGODB_URI` is set in Vercel environment variables.

