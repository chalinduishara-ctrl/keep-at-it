import fs from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import { SERVER_CONFIG } from './config.ts';
import { sharedApiErrorLog } from './lib/apiErrorLog.ts';
import { createOAuthRouter, createWellKnownRouter } from './lib/mcpOAuth.ts';
import { applySecurityAndPrivacyHeaders } from './middleware/security.ts';
import { createApiRouter } from './routes/api.ts';
import { createMcpRouter } from './routes/mcp.ts';

export async function startServer(): Promise<void> {
  const app = express();

  // Behind Cloud Run / reverse proxy: trust first proxy hop for accurate rate-limit client IP
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Gzip/deflate compression for high-traffic bandwidth savings
  app.use(compression({ threshold: 1024 }));
  app.use(applySecurityAndPrivacyHeaders);

  // Bounded JSON parser to block oversized payload floods
  app.use(express.json({ limit: SERVER_CONFIG.maxJsonBodyBytes, strict: true }));
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: string }).type;
      if (errType === 'entity.too.large') {
        res.status(413).json({ error: 'Payload exceeds size limit.' });
        return;
      }
      if (errType === 'entity.parse.failed') {
        res.status(400).json({ error: 'Malformed JSON body.' });
        return;
      }
    }
    next(err);
  });

  // Mount isolated Backend API under /api and OAuth 2.1 + Gemini MCP endpoints under /.well-known, /oauth, /mcp
  app.use('/api', createApiRouter());
  app.use('/.well-known', createWellKnownRouter());
  app.use('/oauth', createOAuthRouter());
  app.use('/mcp', createMcpRouter());

  if (!SERVER_CONFIG.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    const hasFrontendBuild = !SERVER_CONFIG.apiOnly && fs.existsSync(indexHtmlPath);

    if (hasFrontendBuild) {
      // Long-lived immutable cache for hashed Vite build assets
      app.use(
        '/assets',
        express.static(path.join(distDir, 'assets'), {
          maxAge: '365d',
          immutable: true,
          etag: true,
        })
      );

      // Static assets (icons, public files) with short cache
      app.use(
        express.static(distDir, {
          index: false,
          maxAge: '1h',
          etag: true,
        })
      );

      // SPA fallback with no-cache on index.html so deploys update immediately
      app.use((_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.sendFile(indexHtmlPath);
      });
    } else {
      // Backend-only API mode (e.g., Render API service paired with Firebase Hosting frontend)
      app.get('/', (_req, res) => {
        res.status(200).json({ service: 'do-at-it-backend', status: 'ok' });
      });
      app.use((req, res) => {
        sharedApiErrorLog.record({
          method: req.method,
          path: req.originalUrl || req.url,
          statusCode: 404,
          error: 'Route not found.',
          source: 'server',
        });
        res.status(404).json({ error: 'Route not found.' });
      });
    }
  }

  sharedApiErrorLog.startPeriodicMaintenance();

  const server = app.listen(SERVER_CONFIG.port, SERVER_CONFIG.host, () => {
    console.log(
      `Do at it backend + frontend server listening on http://${SERVER_CONFIG.host}:${SERVER_CONFIG.port} (${
        SERVER_CONFIG.isProduction ? 'production' : 'development'
      })`
    );
    if (SERVER_CONFIG.r2.enabled) {
      console.log(
        `Cloudflare R2 storage active (bucket: ${SERVER_CONFIG.r2.bucketName}, path-style S3 client)`
      );
    } else {
      console.warn(
        `Cloudflare R2 storage disabled; falling back to local disk. Missing/invalid: ${
          SERVER_CONFIG.r2.missingFields?.join(', ') || 'R2 env vars'
        }`
      );
    }
  });

  // Tune keep-alive timeouts for reverse-proxy / high-concurrency stability
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5_000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start Do at it server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
