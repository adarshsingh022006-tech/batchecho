import 'dotenv/config';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';

const PORT = Number(process.env.PORT) || 5001;

async function start() {
  await connectDatabase({
    uri: process.env.MONGODB_URI,
    allowFallback: true,
  });

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[BatchEcho] Server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[BatchEcho] Fatal startup error:', err);
  process.exit(1);
});
