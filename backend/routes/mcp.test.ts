import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { parseMcpAuthConfig } from '../config.ts';
import { ResourceFileStore } from '../lib/resourceFileStore.ts';
import { createMcpRouter } from './mcp.ts';

async function withMcpTestServer(
  options: { token?: string; r2Enabled?: boolean; encryptionEnabled?: boolean },
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'do-at-it-mcp-test-'));
  const app = express();
  app.use(express.json({ limit: '64kb', strict: true }));

  const resourceStore = new ResourceFileStore({ storageDir: path.join(tempDir, 'resources') });
  const token = options.token ?? '';

  app.use(
    '/mcp',
    createMcpRouter({
      getMcpAuth: () =>
        token
          ? { enabled: token.length >= 24, token }
          : { enabled: false, token: '' },
      resourceFileStore: resourceStore,
      isR2Enabled: () => Boolean(options.r2Enabled),
      isEncryptionEnabled: () => Boolean(options.encryptionEnabled),
    })
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}/mcp`;

  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

test('parseMcpAuthConfig enforces 24-character minimum and rejects whitespace', () => {
  assert.deepEqual(parseMcpAuthConfig({}), { enabled: false, token: '' });
  assert.deepEqual(parseMcpAuthConfig({ MCP_AUTH_TOKEN: 'too-short' }), { enabled: false, token: '' });
  assert.deepEqual(parseMcpAuthConfig({ MCP_AUTH_TOKEN: 'has spaces inside 1234567890' }), {
    enabled: false,
    token: '',
  });
  const valid = 'do_at_it_mcp_secret_token_987654321';
  assert.deepEqual(parseMcpAuthConfig({ MCP_AUTH_TOKEN: valid }), {
    enabled: true,
    token: valid,
  });
});

test('/mcp fails closed with 503 when MCP_AUTH_TOKEN is unset', async () => {
  await withMcpTestServer({ token: '' }, async (baseUrl) => {
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer some-random-attempt',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(res.status, 503);
  });
});

test('/mcp rejects unauthenticated or invalid Bearer tokens and untrusted origins', async () => {
  const secretToken = 'mcp_test_secret_token_with_high_entropy_123456';
  await withMcpTestServer({ token: secretToken }, async (baseUrl) => {
    const unauth = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(unauth.status, 401);

    const wrongToken = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer mcp_test_secret_token_with_high_entropy_WRONG',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(wrongToken.status, 401);

    const badOrigin = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example',
        Authorization: `Bearer ${secretToken}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(badOrigin.status, 403);
    assert.notEqual(badOrigin.headers.get('access-control-allow-origin'), '*');
  });
});

test('/mcp supports Gemini Origin CORS + initialize -> tools/list -> tools/call lifecycle without leaking secrets', async () => {
  const secretToken = 'mcp_test_secret_token_with_high_entropy_998877';
  await withMcpTestServer(
    { token: secretToken, r2Enabled: true, encryptionEnabled: true },
    async (baseUrl) => {
      // 1. Initialize with Gemini Origin
      const initRes = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://gemini.google.com',
          Authorization: `Bearer ${secretToken}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-03-26',
            capabilities: {},
            clientInfo: { name: 'gemini-devmode', version: '1.0' },
          },
        }),
      });
      assert.equal(initRes.status, 200);
      assert.equal(initRes.headers.get('access-control-allow-origin'), 'https://gemini.google.com');
      const sessionId = initRes.headers.get('mcp-session-id');
      assert.ok(sessionId && sessionId.length > 10);

      // 2. Notification accepted (202)
      const notifyRes = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${secretToken}`,
          'Mcp-Session-Id': sessionId,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'notifications/initialized',
        }),
      });
      assert.equal(notifyRes.status, 202);

      // 3. List tools
      const listRes = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${secretToken}`,
          'Mcp-Session-Id': sessionId,
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
      });
      const listJson = (await listRes.json()) as {
        result: { tools: Array<{ name: string }> };
      };
      const names = listJson.result.tools.map((t) => t.name);
      assert.ok(names.includes('get_workspace_status'));
      assert.ok(names.includes('generate_study_timetable'));
      assert.ok(names.includes('publish_study_note_to_r2'));

      // 4. Status never leaks secrets
      const statusRes = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${secretToken}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: { name: 'get_workspace_status', arguments: {} },
        }),
      });
      const statusBody = await statusRes.text();
      assert.ok(!statusBody.includes(secretToken));

      // 5. Publish and list study note
      const pubRes = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${secretToken}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 4,
          method: 'tools/call',
          params: {
            name: 'publish_study_note_to_r2',
            arguments: {
              title: 'Newtons Laws Summary',
              subjectName: 'Physics',
              level: 'al',
              content: 'F = ma and conservation of linear momentum.',
            },
          },
        }),
      });
      const pubJson = (await pubRes.json()) as {
        result: { isError: boolean; structuredContent: { fileKey: string } };
      };
      assert.equal(pubJson.result.isError, false);
      assert.ok(pubJson.result.structuredContent.fileKey.startsWith('study-resources/mcp-automation/'));

      const filesRes = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${secretToken}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: {
            name: 'list_study_files',
            arguments: { limit: 10 },
          },
        }),
      });
      const filesJson = (await filesRes.json()) as {
        result: { structuredContent: { count: number } };
      };
      assert.equal(filesJson.result.structuredContent.count, 1);
    }
  );
});
