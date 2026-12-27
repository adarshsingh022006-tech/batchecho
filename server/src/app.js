import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import alertsRouter from './routes/alerts.js';
import verifyRouter from './routes/verify.js';
import shelfRouter from './routes/shelf.js';
import { getDbMode } from './config/db.js';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'BatchEcho API',
      team: 'Chulbule Coders',
      hackathon: 'INCURSION 2027 (Track 3 — FH-2)',
      dbMode: getDbMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/alerts', alertsRouter);
  app.use('/api/verify', verifyRouter);
  app.use('/api/shelf', shelfRouter);

  app.use((err, _req, res, _next) => {
    console.error('[BatchEcho Server Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}
