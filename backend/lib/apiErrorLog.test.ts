import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ApiErrorLogStore } from './apiErrorLog.ts';

test('ApiErrorLogStore redacts secrets, enforces byte cap, auto-expires, and deletes stale temp/log files', async () => {
  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'api-err-log-test-'));
  const stagingDir = path.join(tempDir, 'staging');
  await fsp.mkdir(stagingDir, { recursive: true });
  const logFilePath = path.join(tempDir, 'logs', 'api-errors.json');

  try {
    const store = new ApiErrorLogStore({
      logFilePath,
      stagingDirs: [stagingDir],
      maxEvents: 50,
      maxFileBytes: 2048,
      eventTtlMs: 60_000,
    });

    // Ignores 2xx/3xx
    assert.equal(
      store.record({
        method: 'GET',
        path: '/api/health',
        statusCode: 200,
        error: 'ok',
      }),
      null
    );

    const baseNow = Date.now();

    // Expired event should auto-prune and never bloat disk
    store.record({
      method: 'GET',
      path: '/api/v1/stale-old-event',
      statusCode: 404,
      error: 'Old expired event',
      nowMs: baseNow - 120_000,
    });

    // Records 404 and strips sensitive query params & bearer strings
    const recorded = store.record({
      method: 'POST',
      path: '/api/v1/resources/download-ticket?ticket=secret-123&key=study-resources/u1/doc.pdf&token=abc',
      statusCode: 404,
      error: 'API endpoint not found with Bearer supersecrettoken123',
      userId: 'u1',
      fileKey: 'study-resources/u1/doc.pdf',
      nowMs: baseNow,
    });
    assert.ok(recorded);
    assert.ok(!recorded.path.includes('secret-123'));
    assert.ok(!recorded.path.includes('abc'));
    assert.ok(!recorded.error.includes('supersecrettoken123'));
    assert.equal(recorded.statusCode, 404);
    assert.equal(recorded.fileKey, 'study-resources/u1/doc.pdf');

    // Fill many events to test strict byte cap enforcement on disk
    for (let i = 0; i < 35; i += 1) {
      store.record({
        method: 'GET',
        path: `/api/v1/missing/${i}`,
        statusCode: i % 5 === 0 ? 500 : 404,
        error: `Failure number ${i} with padded diagnostic description`,
        nowMs: baseNow + i,
      });
    }

    await store.flushToDisk();
    assert.equal(fs.existsSync(logFilePath), true);
    const stat = await fsp.stat(logFilePath);
    assert.ok(stat.size <= 2048, `Expected log file <= 2048 bytes, got ${stat.size}`);
    assert.equal(
      store.list({ limit: 50 }).some((ev) => ev.path.includes('stale-old-event')),
      false
    );

    // Stale tmp-* file cleanup
    const staleTmpPath = path.join(stagingDir, 'tmp-abandoned.pdf');
    await fsp.writeFile(staleTmpPath, Buffer.alloc(512, 1));
    const oldTime = new Date(Date.now() - 60 * 60 * 1000);
    await fsp.utimes(staleTmpPath, oldTime, oldTime);

    const cleanup = await store.clearAndCleanup();
    assert.ok(cleanup.clearedEvents > 0);
    assert.equal(cleanup.deletedTempFiles, 1);
    assert.ok(cleanup.freedBytes >= 512);
    assert.equal(fs.existsSync(logFilePath), false);
    assert.equal(fs.existsSync(staleTmpPath), false);
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true });
  }
});
