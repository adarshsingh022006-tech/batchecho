import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext.jsx';
import Layout from './components/Layout.jsx';
import LandingPage from './pages/LandingPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ManualVerifyPage from './pages/ManualVerifyPage.jsx';
import VerificationResultPage from './pages/VerificationResultPage.jsx';

const ScanMedicinePage = lazy(() => import('./pages/ScanMedicinePage.jsx'));
const ShelfMonitorPage = lazy(() => import('./pages/ShelfMonitorPage.jsx'));
const AlertDatabasePage = lazy(() => import('./pages/AlertDatabasePage.jsx'));
const BenchmarkPage = lazy(() => import('./pages/BenchmarkPage.jsx'));
const AdminPanelPage = lazy(() => import('./pages/AdminPanelPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));

function RouteLoader() {
  return (
    <div className="rounded-xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
      Loading module...
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/scan" element={<ScanMedicinePage />} />
              <Route path="/verify" element={<ManualVerifyPage />} />
              <Route path="/result" element={<VerificationResultPage />} />
              <Route path="/shelf" element={<ShelfMonitorPage />} />
              <Route path="/alerts" element={<AlertDatabasePage />} />
              <Route path="/benchmark" element={<BenchmarkPage />} />
              <Route path="/admin" element={<AdminPanelPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  );
}
