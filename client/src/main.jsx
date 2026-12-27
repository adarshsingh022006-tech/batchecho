import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import './index.css';

// Register Service Worker for complete offline PWA shell caching
registerSW({
  immediate: true,
  onOfflineReady() {
    console.info('[BatchEcho PWA] App shell cached and ready for offline use.');
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
