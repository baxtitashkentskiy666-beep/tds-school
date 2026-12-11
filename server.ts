import express from 'express';
import fs from 'fs';
import path from 'path';
import { createWebhookRouter, registerWebhookOnStartup } from './src/bot/webhook.ts';
import { config } from './src/config/config.ts';
import { createServerRouter } from './src/routes/serverRoutes.ts';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'tds-school-portal' });
  });

  // Telegram HTTPS Webhook endpoint (no polling / no getUpdates)
  app.use(createWebhookRouter());

  // Firebase-authenticated server routes (Admin secret code + Webhook management)
  app.use(createServerRouter());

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

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`TDS School portal & webhook server listening on port ${config.port}`);
    void registerWebhookOnStartup();
  });
}

startServer().catch((err) => {
  console.error('Failed to start TDS School server:', err);
  process.exit(1);
});
