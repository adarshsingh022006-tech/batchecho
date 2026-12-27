# BatchEcho — Last-Mile Recall: Offline Batch Check for Substandard Medicines

**Team:** Chulbule Coders  
**Hackathon:** INCURSION 2027 · Track 3 – Final Hour (Health) · Problem Code: `FH-2`

BatchEcho helps pharmacists, rural clinics, and community health workers verify medicine batch numbers against officially published **CDSCO Not of Standard Quality (NSQ)** alerts — even in complete airplane mode after initial synchronization.

---

## Core Capabilities

1. **Genuine Offline PWA + IndexedDB**
   - Workbox Service Worker caches the full React interface, PDF.js worker, and Tesseract.js worker/WASM files.
   - Official alert datasets sync into IndexedDB (`batchecho-offline-db`) with version number, publish timestamp, and last sync date.
   - Warns when the local dataset is missing or older than the configured threshold, and refuses to pretend new alerts can be downloaded offline.

2. **Three-Tier Deterministic Verification Engine**
   - **MATCH:** Exact batch match against synced CDSCO NSQ alerts.
   - **NEAR MATCH:** Weighted OCR-confusion matching (`0/O`, `1/I/L`, `5/S`, `8/B`, `2/Z`, `6/G`), edit distance, partial overlaps, or uncertain `?`/`*` characters.
   - **NOT LISTED:** No match found in the locally synced snapshot — explicitly accompanied by the warning that **NOT LISTED never means the medicine is safe, genuine, or approved**.

3. **Medicine Packaging OCR Scanner (Tesseract.js)**
   - Live rear-camera capture, image upload, and a built-in synthetic label generator for camera-free testing.
   - Extracts Batch Number, Medicine Name, Manufacturer, and Expiry Date, flags low-confidence tokens, and never auto-guesses uncertain digits.

4. **Pharmacy Shelf Monitor & Post-Sync Recheck**
   - Save stock batches tagged to shelf locations (`A1`, `B2`, `C3`).
   - Whenever new alerts sync, every saved shelf batch is automatically rechecked and potentially affected shelves are highlighted.
   - Export downloadable CSV recall reports.

5. **Multilingual UI & Voice Assistance**
   - Full UI and Browser Speech Synthesis (`speechSynthesis`) announcements in **English**, **Hindi (हिन्दी)**, and **Marathi (मराठी)**.

6. **Admin Panel & Dataset Governance**
   - Import future monthly CDSCO alerts via **PDF (client-side PDF.js)**, **CSV**, or **JSON**.
   - Validates missing fields (`manufacturer`, `sourceDocument`, etc.), tracks dataset version history, and preserves original CDSCO source references.
   - Any synthetic test records (e.g., `DEMO-AMX802`, `DEMO-PCM405`) are strictly labeled **`DEMO DATA`**.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS v4, `vite-plugin-pwa`, IndexedDB (`idb`), `tesseract.js`, `pdfjs-dist`, Browser Speech Synthesis API
- **Backend:** Node.js, Express.js, Mongoose (MongoDB) with automatic local JSON-backed fallback (`server/data/store.json`) when MongoDB is not running
- **Initial Reference Dataset:** Authentic May 2025 CDSCO NSQ alerts (`GTL1317`, `GTL1295`, `GTL1316`, `AA013026`, `AA013047`, `T-2916`, `N400726`, `111`, `PSB-B00225`) + clearly labeled `DEMO DATA` test records.

---

## Environment Variables

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env`:
```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/batchecho
CLIENT_ORIGIN=http://localhost:5173
ADMIN_API_KEY=batchecho-admin-2027
```

### Frontend (`client/.env`)
Copy `client/.env.example` to `client/.env`:
```env
VITE_API_BASE_URL=http://localhost:5001/api
```

---

## Setup & Run Instructions

```bash
# 1. Install dependencies (root, server, client)
npm run install:all

# 2. (Optional) Seed MongoDB if MongoDB is running
npm run seed

# 3. Start backend (port 5001) and frontend (port 5173) together
npm run dev
```

Open **http://localhost:5173** in your browser.

### Testing True Offline PWA Mode
For full Service Worker caching & offline reload testing:
```bash
npm run build
npm run start
```
Open **http://localhost:4173**, click **Sync Alerts**, then enable **Offline** in Chrome DevTools (Network tab) or toggle **Simulate Airplane / Offline Mode** in BatchEcho, reload the page, and verify batches offline.

---

## Automated Tests

```bash
npm test
```
Runs both:
- `server/tests/api.test.js` (matching engine, sync API, admin import validation, incremental update verification)
- `client/tests/offlineEngine.test.js` (client offline matching, OCR parser, CSV parser, EN/HI/MR translations)

---

## Manual End-to-End Test Checklist

1. **Missing Dataset Error:** Open Settings -> *Clear Local Alert Dataset*, then run a verification to confirm the missing-dataset guard triggers.
2. **Initial Sync:** Click **Sync Alerts** in the header to cache May 2025 CDSCO NSQ records into IndexedDB.
3. **Exact Match:** Verify `GTL1317` (Calxia-500) -> confirms red **MATCH** with CDL Kolkata May 2025 source.
4. **Near Match / OCR Confusion:** Verify `AA013O26` (letter `O` instead of `0`) or `GTL13?7` -> confirms amber **NEAR MATCH** showing distinguishing positions.
5. **Unlisted Batch:** Verify `SAFE-99412` -> confirms **NOT LISTED** with explicit safety disclaimer.
6. **OCR Scanner:** Open **Scan Medicine**, click *Test Official May 2025 Strip (GTL1317)* or upload/capture a strip photo, edit fields if needed, and verify.
7. **Post-Sync Shelf Recheck:** Add batch `DEMO-PCM405` on Shelf `B2` in **Shelf Monitor** (initially `NOT_LISTED`). Open **Admin Panel**, click *Publish Demo Sync Update (DEMO-PCM405)*, then click **Sync Alerts** — Shelf `B2` automatically flips to `MATCH` and exports in CSV.
