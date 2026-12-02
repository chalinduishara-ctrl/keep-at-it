import assert from 'node:assert/strict';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import {
  ApkReleaseStore,
  ApkUploadError,
  hasApkZipMagicBytes,
  isApkFilenameValid,
  sanitizeApkFileName,
  sanitizeReleaseNotes,
  sanitizeReleaseVersion,
} from './apkReleaseStore';

test('APK filename validation and sanitization rejects traversal and non-apk files', () => {
  assert.equal(isApkFilenameValid('app-release.apk'), true);
  assert.equal(isApkFilenameValid('Do-At-It-v1.0.APK'), true);
  assert.equal(isApkFilenameValid('malware.exe'), false);
  assert.equal(isApkFilenameValid('.apk'), false);

  assert.equal(sanitizeApkFileName('../../evil/Do at it v1.2.apk'), 'Do-at-it-v1.2.apk');
  assert.equal(sanitizeApkFileName(''), 'Do-at-it-app.apk');
});

test('version, notes, and ZIP/APK magic bytes validation', () => {
  assert.equal(sanitizeReleaseVersion('v1.2.0-beta!@#'), '1.2.0-beta');
  assert.equal(sanitizeReleaseNotes('  Initial\u0000 release\nwith cloud sync  '), 'Initial release\nwith cloud sync');

  assert.equal(hasApkZipMagicBytes(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14])), true);
  assert.equal(hasApkZipMagicBytes(Buffer.from('<html>not an apk</html>')), false);
  assert.equal(hasApkZipMagicBytes(Buffer.from([0x50, 0x4b])), false);
});

test('ApkReleaseStore saves, serves, counts downloads, and deletes cleanly', async () => {
  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'apk-store-test-'));
  const store = new ApkReleaseStore(tempDir);

  try {
    assert.equal(await store.readManifest(), null);

    const fakeApkPayload = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      Buffer.from('android-manifest-dex-bytes'),
    ]);

    const saved = await store.saveUploadedStream(Readable.from([fakeApkPayload]), {
      rawFileName: '../Do at it v1.0.0.apk',
      rawVersion: 'v1.0.0',
      rawNotes: 'First Android build',
      contentLength: fakeApkPayload.length,
    });

    assert.equal(saved.fileName, 'Do-at-it-v1.0.0.apk');
    assert.equal(saved.version, '1.0.0');
    assert.equal(saved.releaseNotes, 'First Android build');
    assert.equal(saved.sizeBytes, fakeApkPayload.length);
    assert.equal(saved.downloadCount, 0);
    assert.ok(saved.sha256.length === 64);

    await Promise.all(Array.from({ length: 6 }, () => store.incrementDownloadCount()));
    const afterDl = await store.readManifest();
    assert.equal(afterDl?.downloadCount, 6);

    const target = await store.getDownloadTarget();
    assert.ok(target);
    assert.equal(target.manifest.fileName, 'Do-at-it-v1.0.0.apk');

    // Reject non-APK signature without wiping the valid existing release
    await assert.rejects(
      () =>
        store.saveUploadedStream(Readable.from([Buffer.from('not-a-zip-apk')]), {
          rawFileName: 'bad.apk',
          rawVersion: '2.0.0',
        }),
      (err: unknown) => err instanceof ApkUploadError && err.status === 400
    );

    const stillIntact = await store.readManifest();
    assert.equal(stillIntact?.version, '1.0.0');

    const deleted = await store.deleteRelease();
    assert.equal(deleted, true);
    assert.equal(await store.readManifest(), null);
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true });
  }
});

test('ApkReleaseStore supports chunked APK upload init, chunk streaming, and completion', async () => {
  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'apk-chunk-test-'));
  const store = new ApkReleaseStore(tempDir);

  try {
    const part1 = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('chunk-one-')]);
    const part2 = Buffer.from('chunk-two-payload');
    const totalBytes = part1.length + part2.length;

    const { uploadId } = await store.initChunkUpload({
      ownerUid: 'admin_1',
      rawFileName: 'Do at it Release.apk',
      rawVersion: '2.1.0',
      rawNotes: 'Chunked upload release',
      totalBytes,
      totalChunks: 2,
    });

    const res1 = await store.appendChunkStream(uploadId, 'admin_1', 0, Readable.from([part1]));
    assert.equal(res1.nextChunkIndex, 1);
    assert.equal(res1.receivedBytes, part1.length);

    const res2 = await store.appendChunkStream(uploadId, 'admin_1', 1, Readable.from([part2]));
    assert.equal(res2.nextChunkIndex, 2);
    assert.equal(res2.receivedBytes, totalBytes);

    const manifest = await store.completeChunkUpload(uploadId, 'admin_1');
    assert.equal(manifest.fileName, 'Do-at-it-Release.apk');
    assert.equal(manifest.version, '2.1.0');
    assert.equal(manifest.sizeBytes, totalBytes);
    assert.ok(manifest.sha256.length === 64);

    // Reject non-APK signature on chunk 0
    const badInit = await store.initChunkUpload({
      ownerUid: 'admin_1',
      rawFileName: 'bad.apk',
      rawVersion: '2.2.0',
      totalBytes: 12,
      totalChunks: 1,
    });
    await assert.rejects(
      () => store.appendChunkStream(badInit.uploadId, 'admin_1', 0, Readable.from([Buffer.from('not-an-apk!!')])),
      (err: unknown) => err instanceof ApkUploadError && err.status === 400
    );
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true });
  }
});
