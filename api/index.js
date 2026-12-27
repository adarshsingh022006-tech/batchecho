import { connectDatabase } from '../server/src/config/db.js';
import { createApp } from '../server/src/app.js';

const app = createApp();
let initPromise = null;

async function ensureReady() {
  if (!initPromise) {
    initPromise = connectDatabase({
      uri: process.env.MONGODB_URI,
      allowFallback: true,
    });
  }
  await initPromise;
}

export default async function handler(req, res) {
  await ensureReady();
  return app(req, res);
}
