import 'dotenv/config';
import { existsSync } from 'node:fs';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { createStore } from './db/index.js';
import { createAuthRouter } from './routes/auth.js';
import { createSpotsRouter } from './routes/spots.js';

const PORT = Number(process.env.PORT || 4000);
// Comma-separated list. CLIENT_ORIGIN is the older name and still works.
const CLIENT_URL =
  process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const DATABASE_URL = process.env.DATABASE_URL;
const ML_SERVICE_URL = process.env.ML_SERVICE_URL;

async function bootstrap() {
  const store = await createStore(DATABASE_URL);
  const app = express();
  const server = http.createServer(app);

  // Browsers send the Origin header without a trailing slash.
  const allowedOrigins = CLIENT_URL.split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigins.length > 0 ? allowedOrigins : '*',
      methods: ['GET', 'POST', 'DELETE'],
    },
  });

  app.use(
    cors({
      origin: allowedOrigins.length > 0 ? allowedOrigins : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'VibeMap API',
      storage_mode: store.mode,
      ml_enabled: Boolean(ML_SERVICE_URL),
      online_explorers: io.engine.clientsCount,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter(store));
  app.use('/api/spots', createSpotsRouter(store, io, ML_SERVICE_URL));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  // In production the built web app is served from the same origin as the API.
  const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));
  // Skipped when only server/ is deployed and the web app is hosted elsewhere.
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => {
      res.sendFile('index.html', { root: clientDist });
    });
  }

  io.on('connection', (socket) => {
    io.emit('radar:count', { online: io.engine.clientsCount });

    socket.on('disconnect', () => {
      io.emit('radar:count', { online: io.engine.clientsCount });
    });
  });

  server.listen(PORT, () => {
    console.log(
      `[VibeMap] Server live at http://localhost:${PORT} (storage: ${store.mode.toUpperCase()})`
    );
  });
}

bootstrap().catch((err) => {
  console.error('[VibeMap] Failed to start server:', err);
  process.exit(1);
});
