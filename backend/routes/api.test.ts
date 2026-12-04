import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import express from 'express';
import { ApiErrorLogStore } from '../lib/apiErrorLog.ts';
import { ResourceFileStore } from '../lib/resourceFileStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { createApiRouter } from './api.ts';

function createMockR2Store(
  tempDir: string,
  options?: { failPutWithCode?: string; failGetWithCode?: string }
) {
  const objects = new Map<string, { body: Buffer; contentType?: string }>();
  const mockClient = {
    async send(command: unknown) {
      if (command instanceof PutObjectCommand) {
        if (options?.failPutWithCode) {
          const err = new Error('R2 mock put failure') as Error & { Code?: string };
          err.name = options.failPutWithCode;
          err.Code = options.failPutWithCode;
          throw err;
        }
        const raw = command.input.Body;
        const body = Buffer.isBuffer(raw)
          ? raw
          : raw instanceof Uint8Array
            ? Buffer.from(raw)
            : Buffer.alloc(0);
        objects.set(String(command.input.Key), {
          body,
          contentType: command.input.ContentType,
        });
        return {};
      }
      if (command instanceof GetObjectCommand) {
        if (options?.failGetWithCode) {
          const err = new Error('R2 mock get failure') as Error & { Code?: string };
          err.name = options.failGetWithCode;
          err.Code = options.failGetWithCode;
          throw err;
        }
        const found = objects.get(String(command.input.Key));
        if (!found) {
          const err = new Error('NoSuchKey') as Error & { name: string };
          err.name = 'NoSuchKey';
          throw err;
        }
        return {
          Body: Readable.from([found.body]),
          ContentLength: found.body.length,
          ContentType: found.contentType,
        };
      }
      if (command instanceof DeleteObjectCommand) {
        objects.delete(String(command.input.Key));
        return {};
      }
      return {};
    },
  };

  const store = new ResourceFileStore({
    storageDir: tempDir,
    r2Config: {
      enabled: true,
      accountId: 'abcdef1234567890abcdef1234567890',
      endpoint: 'https://abcdef1234567890abcdef1234567890.r2.cloudflarestorage.com',
      bucketName: 'do-atit',
      accessKeyId: 'testkey',
      secretAccessKey: 'testsecret',
      publicBaseUrl: 'https://pub-test.r2.dev',
    },
    r2Client: mockClient,
  });

  return { store, objects };
}

async function withApiServer(
  options: {
    r2Enabled?: boolean;
    requirePersistentR2?: boolean;
    failPutWithCode?: string;
    failGetWithCode?: string;
  },
  fn: (baseUrl: string, objects: Map<string, { body: Buffer; contentType?: string }>) => Promise<void>
): Promise<void> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'api-resource-test-'));
  const app = express();
  app.use(express.json({ limit: '64kb', strict: true }));

  const mockR2 = createMockR2Store(tempDir, {
    failPutWithCode: options.failPutWithCode,
    failGetWithCode: options.failGetWithCode,
  });
  const resourceFileStore =
    options.r2Enabled === false
      ? new ResourceFileStore({ storageDir: path.join(tempDir, 'local') })
      : mockR2.store;

  const errorLog = new ApiErrorLogStore({
    logFilePath: path.join(tempDir, 'logs', 'errors.json'),
    stagingDirs: [tempDir],
  });

  app.use(
    '/api',
    createApiRouter({
      errorLog,
      resourceFileStore,
      requirePersistentR2: options.requirePersistentR2 ?? false,
      authMiddleware: (req: AuthenticatedRequest, res, next) => {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer user-')) {
          res.status(401).json({ error: 'Authentication required.' });
          return;
        }
        const uid = authHeader.slice('Bearer '.length).trim();
        req.authUser = {
          uid,
          email: `${uid}@example.com`,
          emailVerified: true,
          isAdmin: uid === 'user-admin',
        };
        next();
      },
    })
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    await fn(baseUrl, mockR2.objects);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

test('any signed-in user can download R2 files uploaded by another user with exposed CORS headers', async () => {
  await withApiServer({ r2Enabled: true }, async (baseUrl, objects) => {
    const samplePdf = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Title (Physics Notes) >>\nendobj\n');

    // User A uploads PDF to R2
    const uploadRes = await fetch(`${baseUrl}/api/v1/resources/upload`, {
      method: 'POST',
      headers: {
        Origin: 'https://keep-atit.web.app',
        Authorization: 'Bearer user-uploader',
        'Content-Type': 'application/octet-stream',
        'X-Resource-Filename': encodeURIComponent('2026 Physics Unit 1.pdf'),
      },
      body: samplePdf,
    });
    assert.equal(uploadRes.status, 201);
    const uploaded = (await uploadRes.json()) as {
      fileKey: string;
      fileName: string;
      sizeBytes: number;
    };
    assert.ok(uploaded.fileKey.startsWith('study-resources/user-uploader/'));
    assert.equal(uploaded.fileName, '2026-Physics-Unit-1.pdf');
    assert.equal(objects.has(uploaded.fileKey), true);

    // User B (different student!) downloads the file cross-origin
    const downloadRes = await fetch(
      `${baseUrl}/api/v1/resources/file?key=${encodeURIComponent(uploaded.fileKey)}&download=1`,
      {
        headers: {
          Origin: 'https://keep-atit.web.app',
          Authorization: 'Bearer user-other-student',
        },
      }
    );
    assert.equal(downloadRes.status, 200);
    assert.equal(downloadRes.headers.get('access-control-allow-origin'), 'https://keep-atit.web.app');
    assert.match(
      downloadRes.headers.get('access-control-expose-headers') ?? '',
      /Content-Disposition/i
    );
    assert.equal(
      downloadRes.headers.get('content-disposition'),
      'attachment; filename="2026-Physics-Unit-1.pdf"'
    );
    const downloadedBytes = Buffer.from(await downloadRes.arrayBuffer());
    assert.deepEqual(downloadedBytes, samplePdf);

    // User B previews inline via stream=1 and /download alias
    const streamRes = await fetch(
      `${baseUrl}/api/v1/resources/file?key=${encodeURIComponent(uploaded.fileKey)}&stream=1`,
      {
        headers: {
          Authorization: 'Bearer user-other-student',
        },
      }
    );
    assert.equal(streamRes.status, 200);
    assert.deepEqual(Buffer.from(await streamRes.arrayBuffer()), samplePdf);

    // User B requests a short-lived ticket and downloads without Bearer header (mobile external browser)
    const ticketRes = await fetch(`${baseUrl}/api/v1/resources/download-ticket`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer user-other-student',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ key: uploaded.fileKey }),
    });
    assert.equal(ticketRes.status, 200);
    const ticketBody = (await ticketRes.json()) as { downloadPath: string };
    const ticketDownload = await fetch(`${baseUrl}${ticketBody.downloadPath}`);
    assert.equal(ticketDownload.status, 200);
    assert.deepEqual(Buffer.from(await ticketDownload.arrayBuffer()), samplePdf);

    // User B cannot delete User A's file, but User A can
    const deniedDelete = await fetch(
      `${baseUrl}/api/v1/resources/file?key=${encodeURIComponent(uploaded.fileKey)}`,
      {
        method: 'DELETE',
        headers: { Authorization: 'Bearer user-other-student' },
      }
    );
    assert.equal(deniedDelete.status, 403);

    const ownerDelete = await fetch(
      `${baseUrl}/api/v1/resources/file?key=${encodeURIComponent(uploaded.fileKey)}`,
      {
        method: 'DELETE',
        headers: { Authorization: 'Bearer user-uploader' },
      }
    );
    assert.equal(ownerDelete.status, 200);
    assert.equal(objects.has(uploaded.fileKey), false);
  });
});

test('Render/production mode rejects uploads cleanly when R2 is unconfigured and surfaces R2 failures', async () => {
  await withApiServer({ r2Enabled: false, requirePersistentR2: true }, async (baseUrl) => {
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    const healthJson = (await health.json()) as { storage: string };
    assert.equal(healthJson.storage, 'local');

    const uploadRes = await fetch(`${baseUrl}/api/v1/resources/upload`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer user-uploader',
        'Content-Type': 'application/octet-stream',
        'X-Resource-Filename': 'notes.pdf',
      },
      body: Buffer.from('%PDF-1.7\nhello'),
    });
    assert.equal(uploadRes.status, 503);
    const body = (await uploadRes.json()) as { error: string };
    assert.match(body.error, /Cloudflare R2 storage is not configured/);
  });

  await withApiServer({ r2Enabled: true, failPutWithCode: 'NoSuchBucket' }, async (baseUrl) => {
    const uploadRes = await fetch(`${baseUrl}/api/v1/resources/upload`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer user-uploader',
        'Content-Type': 'application/octet-stream',
        'X-Resource-Filename': 'notes.pdf',
      },
      body: Buffer.from('%PDF-1.7\nhello'),
    });
    assert.equal(uploadRes.status, 502);
    const body = (await uploadRes.json()) as { error: string };
    assert.match(body.error, /R2_BUCKET_NAME/);
  });

  await withApiServer({ r2Enabled: true }, async (baseUrl) => {
    const aiStudioOrigin =
      'https://ais-dev-v6k3ni7dazzogsnqyyzksu-71312050819.asia-east1.run.app';
    const missingRes = await fetch(
      `${baseUrl}/api/v1/resources/file?key=${encodeURIComponent('study-resources/u1/missing.pdf')}&download=1`,
      {
        headers: {
          Origin: aiStudioOrigin,
          Authorization: 'Bearer user-student',
        },
      }
    );
    assert.equal(missingRes.status, 404);
    assert.equal(missingRes.headers.get('access-control-allow-origin'), aiStudioOrigin);
    const body = (await missingRes.json()) as { error: string };
    assert.match(body.error, /R2 cloud storage/);
  });
});
