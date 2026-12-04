import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import {
  hasValidResourceSignature,
  parseResourceFileKey,
  ResourceFileStore,
  ResourceUploadError,
  sanitizeResourceFileName,
} from './resourceFileStore';

test('study resource filename validation rejects dangerous extensions and path traversal', () => {
  const safePdf = sanitizeResourceFileName('../../evil/2025 AL Physics Past Paper.PDF');
  assert.equal(safePdf.ext, '.pdf');
  assert.equal(safePdf.fileName, '2025-AL-Physics-Past-Paper.pdf');
  assert.equal(safePdf.contentType, 'application/pdf');

  assert.throws(
    () => sanitizeResourceFileName('payload.html'),
    (err: unknown) => err instanceof ResourceUploadError && err.status === 400
  );
  assert.throws(
    () => sanitizeResourceFileName('vector.svg'),
    (err: unknown) => err instanceof ResourceUploadError && err.status === 400
  );
  assert.throws(
    () => sanitizeResourceFileName('script.exe'),
    (err: unknown) => err instanceof ResourceUploadError && err.status === 400
  );
});

test('resource magic bytes signature check validates PDF, PNG, JPEG, and WEBP headers', () => {
  assert.equal(hasValidResourceSignature('.pdf', Buffer.from('%PDF-1.7\n...')), true);
  assert.equal(
    hasValidResourceSignature('.pdf', Buffer.from('\uFEFF  %PDF-1.7\n...')),
    true
  );
  assert.equal(hasValidResourceSignature('.pdf', Buffer.from('<html>xss</html>')), false);

  assert.equal(
    hasValidResourceSignature('.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])),
    true
  );
  assert.equal(hasValidResourceSignature('.png', Buffer.from('not-a-png')), false);

  assert.equal(hasValidResourceSignature('.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0])), true);
  assert.equal(hasValidResourceSignature('.jpg', Buffer.from([0x00, 0x01, 0x02])), false);

  assert.equal(
    hasValidResourceSignature('.webp', Buffer.from('RIFF1234WEBP')),
    true
  );
});

test('parseResourceFileKey enforces strict prefix, UID format, and rejects traversal', () => {
  assert.deepEqual(
    parseResourceFileKey('study-resources/user_123/abc-notes.pdf'),
    { ownerUid: 'user_123', objectName: 'abc-notes.pdf' }
  );
  assert.equal(parseResourceFileKey('study-resources/../etc/passwd'), null);
  assert.equal(parseResourceFileKey('app-releases/release.apk'), null);
  assert.equal(parseResourceFileKey('study-resources/user/sub/extra.pdf'), null);
});

test('ResourceFileStore stores, retrieves redirect/stream, and deletes study PDFs in R2', async () => {
  const storedObjects = new Map<string, { body: Buffer; contentType?: string }>();

  const mockR2Client = {
    async send(command: unknown) {
      if (command instanceof PutObjectCommand) {
        const rawBody = command.input.Body;
        let bodyBuffer: Buffer;
        if (Buffer.isBuffer(rawBody)) {
          bodyBuffer = rawBody;
        } else if (rawBody instanceof Uint8Array) {
          bodyBuffer = Buffer.from(rawBody);
        } else {
          const chunks: Buffer[] = [];
          for await (const chunk of rawBody as Readable) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          bodyBuffer = Buffer.concat(chunks);
        }
        storedObjects.set(String(command.input.Key), {
          body: bodyBuffer,
          contentType: command.input.ContentType,
        });
        return {};
      }
      if (command instanceof GetObjectCommand) {
        const found = storedObjects.get(String(command.input.Key));
        if (!found) {
          const err = new Error('NoSuchKey') as Error & { name: string };
          err.name = 'NoSuchKey';
          throw err;
        }
        return { Body: Readable.from([found.body]), ContentLength: found.body.length };
      }
      if (command instanceof DeleteObjectCommand) {
        storedObjects.delete(String(command.input.Key));
        return {};
      }
      return {};
    },
  };

  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'r2-resource-test-'));
  const store = new ResourceFileStore({
    storageDir: tempDir,
    r2Config: {
      enabled: true,
      accountId: 'testacct1234567890',
      endpoint: 'https://testacct1234567890.r2.cloudflarestorage.com',
      bucketName: 'do-atit',
      accessKeyId: 'testkey',
      secretAccessKey: 'testsecret',
      publicBaseUrl: 'https://pub-test.r2.dev',
    },
    r2Client: mockR2Client,
  });

  try {
    const fakePdf = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n');
    const saved = await store.saveResourceStream(Readable.from([fakePdf]), {
      ownerUid: 'student_1',
      rawFileName: 'Thermodynamics Notes.pdf',
      contentLength: fakePdf.length,
    });

    assert.ok(saved.fileKey.startsWith('study-resources/student_1/'));
    assert.equal(saved.fileName, 'Thermodynamics-Notes.pdf');
    assert.equal(saved.contentType, 'application/pdf');
    assert.equal(saved.sizeBytes, fakePdf.length);
    assert.equal(storedObjects.has(saved.fileKey), true);

    const target = await store.getDownloadTarget(saved.fileKey);
    assert.ok(target);
    assert.equal(target.kind, 'redirect');
    if (target.kind === 'redirect') {
      assert.equal(target.redirectUrl, `https://pub-test.r2.dev/${saved.fileKey}`);
    }

    const forcedStreamTarget = await store.getDownloadTarget(saved.fileKey, {
      forceStream: true,
    });
    assert.ok(forcedStreamTarget);
    assert.equal(forcedStreamTarget.kind, 'r2-stream');
    if (forcedStreamTarget.kind === 'r2-stream') {
      const opened = await forcedStreamTarget.openStream();
      assert.equal(opened.contentLength, fakePdf.length);
      opened.stream.destroy();
    }

    await store.deleteResourceFile(saved.fileKey);
    assert.equal(storedObjects.has(saved.fileKey), false);
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true });
  }
});

test('parseR2StorageConfig normalizes endpoints, quotes, and rejects private S3 URLs as public CDN', async () => {
  const { parseR2StorageConfig } = await import('../config');
  const { S3Client } = await import('@aws-sdk/client-s3');

  const cfg = parseR2StorageConfig({
    R2_ACCOUNT_ID: '"https://abcdef1234567890abcdef1234567890.r2.cloudflarestorage.com"',
    R2_BUCKET_NAME: ' "Do-At-It" ',
    R2_ACCESS_KEY_ID: "'access_123'",
    R2_SECRET_ACCESS_KEY: 'secret_456',
    R2_PUBLIC_BASE_URL: 'https://abcdef1234567890abcdef1234567890.r2.cloudflarestorage.com/do-at-it',
  });

  assert.equal(cfg.enabled, true);
  assert.equal(cfg.accountId, 'abcdef1234567890abcdef1234567890');
  assert.equal(cfg.endpoint, 'https://abcdef1234567890abcdef1234567890.r2.cloudflarestorage.com');
  assert.equal(cfg.bucketName, 'do-at-it');
  assert.equal(cfg.accessKeyId, 'access_123');
  assert.equal(cfg.secretAccessKey, 'secret_456');
  assert.equal(cfg.publicBaseUrl, '');

  const store = new ResourceFileStore({ r2Config: cfg });
  const internalClient = (store as unknown as { r2Client: InstanceType<typeof S3Client> }).r2Client;
  let resolvedHostname = '';
  let resolvedPath = '';
  internalClient.middlewareStack.add(
    (next) => async (args) => {
      const req = args.request as { hostname: string; path: string };
      resolvedHostname = req.hostname;
      resolvedPath = req.path;
      throw new Error('stop-before-network');
    },
    { step: 'finalizeRequest' }
  );

  await assert.rejects(
    () =>
      internalClient.send(
        new PutObjectCommand({
          Bucket: cfg.bucketName,
          Key: 'study-resources/u1/sample.pdf',
          Body: Buffer.from('%PDF-1.7'),
        })
      ),
    /stop-before-network/
  );

  assert.equal(resolvedHostname, 'abcdef1234567890abcdef1234567890.r2.cloudflarestorage.com');
  assert.equal(resolvedPath, '/do-at-it/study-resources/u1/sample.pdf');
});
