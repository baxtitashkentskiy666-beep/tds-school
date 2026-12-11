import express from 'express';
import fs from 'fs';
import path from 'path';
import { createWebhookRouter, registerWebhookOnStartup } from './src/bot/webhook.ts';
import { config } from './src/config/config.ts';
import { initDatabase } from './src/database/db.ts';
import { createAdminRouter, createAuthRouter } from './src/routes/adminRoutes.ts';
import { createSimulatorRouter } from './src/routes/simulatorRoutes.ts';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'tds-school-bot' });
  });

  // Telegram HTTPS Webhook endpoint (no polling / no getUpdates)
  app.use(createWebhookRouter());

  // Admin & Simulator APIs
  app.use('/api/auth', createAuthRouter());
  app.use('/api/admin', createAdminRouter());
  app.use('/api/simulator', createSimulatorRouter());

  // Static / Vite SPA serving
  if (config.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  await initDatabase();

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`TDS School Bot server listening on port ${config.port}`);
    void registerWebhookOnStartup();
  });
}

startServer().catch((err) => {
  console.error('Failed to start TDS School Bot server:', err);
  process.exit(1);
});
