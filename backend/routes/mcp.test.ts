import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { parseMcpAuthConfig } from '../config.ts';
import { ApiErrorLogStore } from '../lib/apiErrorLog.ts';
import { createOAuthRouter, createWellKnownRouter } from '../lib/mcpOAuth.ts';
import { ResourceFileStore } from '../lib/resourceFileStore.ts';
import { createApiRouter } from './api.ts';
import { createMcpRouter } from './mcp.ts';

async function withMcpTestServer(
  options: { token?: string; r2Enabled?: boolean; encryptionEnabled?: boolean },
  fn: (rootUrl: string, mcpUrl: string) => Promise<void>
): Promise<void> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'do-at-it-mcp-test-'));
  const app = express();
  app.use(express.json({ limit: '64kb', strict: true }));

  const resourceStore = new ResourceFileStore({ storageDir: path.join(tempDir, 'resources') });
  const errorLog = new ApiErrorLogStore({
    logFilePath: path.join(tempDir, 'logs', 'api-errors.json'),
    stagingDirs: [path.join(tempDir, 'resources')],
  });
  const token = options.token ?? '';
  const getMcpAuth = () =>
    token
      ? { enabled: token.length >= 24, token }
      : { enabled: false, token: '' };

  app.use('/api', createApiRouter({ errorLog }));
  app.use('/.well-known', createWellKnownRouter());
  app.use('/oauth', createOAuthRouter({ getMcpAuth }));
  app.use(
    '/mcp',
    createMcpRouter({
      getMcpAuth,
      resourceFileStore: resourceStore,
      errorLog,
      isR2Enabled: () => Boolean(options.r2Enabled),
      isEncryptionEnabled: () => Boolean(options.encryptionEnabled),
    })
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const rootUrl = `http://127.0.0.1:${address.port}`;
  const mcpUrl = `${rootUrl}/mcp`;

  try {
    await fn(rootUrl, mcpUrl);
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
  await withMcpTestServer({ token: '' }, async (_rootUrl, mcpUrl) => {
    const res = await fetch(mcpUrl, {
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

test('/mcp advertises RFC 9728 OAuth resource_metadata on 401 and blocks bad origins', async () => {
  const secretToken = 'mcp_test_secret_token_with_high_entropy_123456';
  await withMcpTestServer({ token: secretToken }, async (rootUrl, mcpUrl) => {
    const unauth = await fetch(mcpUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(unauth.status, 401);
    const wwwAuth = unauth.headers.get('www-authenticate') ?? '';
    assert.ok(wwwAuth.includes('resource_metadata="'));
    assert.ok(wwwAuth.includes('/.well-known/oauth-protected-resource"'));

    const prMetaRes = await fetch(`${rootUrl}/.well-known/oauth-protected-resource`);
    assert.equal(prMetaRes.status, 200);
    const prMeta = (await prMetaRes.json()) as {
      resource: string;
      authorization_servers: string[];
    };
    assert.ok(prMeta.resource.endsWith('/mcp'));
    assert.equal(prMeta.authorization_servers.length, 1);

    const asMetaRes = await fetch(`${rootUrl}/.well-known/oauth-authorization-server`);
    assert.equal(asMetaRes.status, 200);
    const asMeta = (await asMetaRes.json()) as {
      authorization_endpoint: string;
      token_endpoint: string;
      registration_endpoint: string;
      code_challenge_methods_supported: string[];
    };
    assert.ok(asMeta.authorization_endpoint.endsWith('/oauth/authorize'));
    assert.ok(asMeta.token_endpoint.endsWith('/oauth/token'));
    assert.ok(asMeta.registration_endpoint.endsWith('/oauth/register'));
    assert.ok(asMeta.code_challenge_methods_supported.includes('S256'));

    const wrongToken = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer mcp_test_secret_token_with_high_entropy_WRONG',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(wrongToken.status, 401);

    const badOrigin = await fetch(mcpUrl, {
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

test('/oauth enforces redirect allowlist, PKCE S256, single-use auth codes, and issues working MCP access tokens', async () => {
  const secretToken = 'mcp_test_secret_token_with_high_entropy_654321';
  await withMcpTestServer({ token: secretToken, r2Enabled: true }, async (rootUrl, mcpUrl) => {
    // 1. Reject open redirect URI during Dynamic Client Registration
    const badReg = await fetch(`${rootUrl}/oauth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Untrusted App',
        redirect_uris: ['https://attacker.example/steal'],
      }),
    });
    assert.equal(badReg.status, 400);

    // 2. Accept Gemini Googleusercontent redirect URI
    const geminiRedirect = 'https://oauth-redirect.googleusercontent.com/r/do-at-it';
    const goodReg = await fetch(`${rootUrl}/oauth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Gemini Connected App',
        redirect_uris: [geminiRedirect],
        token_endpoint_auth_method: 'none',
      }),
    });
    assert.equal(goodReg.status, 201);
    const client = (await goodReg.json()) as { client_id: string };
    assert.ok(client.client_id.length > 20);

    // 3. PKCE S256 generation
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk-extra-entropy';
    const challenge = crypto.createHash('sha256').update(verifier, 'ascii').digest('base64url');
    const state = 'gemini-state-xyz-123';

    const authPageRes = await fetch(
      `${rootUrl}/oauth/authorize?response_type=code&client_id=${encodeURIComponent(client.client_id)}&redirect_uri=${encodeURIComponent(geminiRedirect)}&state=${encodeURIComponent(state)}&code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=S256&scope=mcp%3Atools`
    );
    assert.equal(authPageRes.status, 200);
    const getCsp = authPageRes.headers.get('content-security-policy') ?? '';
    assert.ok(getCsp.includes("default-src 'none'"));
    assert.ok(getCsp.includes("frame-ancestors 'none'"));
    assert.ok(getCsp.includes("form-action 'self' https://oauth-redirect.googleusercontent.com"));
    const html = await authPageRes.text();
    const csrfMatch = /name="csrf_token"\s+value="([^"]+)"/.exec(html);
    assert.ok(csrfMatch?.[1]);

    // 4. Reject wrong server passcode and preserve permissive OAuth callback form-action CSP
    const wrongDecision = await fetch(`${rootUrl}/oauth/authorize`, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        csrf_token: csrfMatch[1],
        passcode: 'wrong-passcode-attempt',
        decision: 'approve',
      }).toString(),
    });
    assert.equal(wrongDecision.status, 401);
    const retryCsp = wrongDecision.headers.get('content-security-policy') ?? '';
    assert.ok(retryCsp.includes("form-action 'self' https://oauth-redirect.googleusercontent.com"));

    // 5. Approve with valid passcode + privacy-stripped Origin: null (e.g. Brave / noopener popup)
    const approveRes = await fetch(`${rootUrl}/oauth/authorize`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Origin: 'null',
      },
      body: new URLSearchParams({
        csrf_token: csrfMatch[1],
        passcode: secretToken,
        decision: 'approve',
      }).toString(),
    });
    assert.equal(approveRes.status, 302);
    const location = approveRes.headers.get('location');
    assert.ok(location?.startsWith(geminiRedirect));
    const redirected = new URL(location!);
    assert.equal(redirected.searchParams.get('state'), state);
    const authCode = redirected.searchParams.get('code');
    assert.ok(authCode && authCode.length > 20);

    // 5b. Non-form API endpoint (/oauth/token) must still reject Origin: null
    const badTokenOrigin = await fetch(`${rootUrl}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Origin: 'null',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: authCode,
        client_id: client.client_id,
        redirect_uri: geminiRedirect,
        code_verifier: verifier,
      }).toString(),
    });
    assert.equal(badTokenOrigin.status, 403);

    // 6. Exchange code with valid PKCE verifier
    const tokenRes = await fetch(`${rootUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: authCode,
        client_id: client.client_id,
        redirect_uri: geminiRedirect,
        code_verifier: verifier,
      }).toString(),
    });
    assert.equal(tokenRes.status, 200);
    const tokens = (await tokenRes.json()) as {
      access_token: string;
      refresh_token: string;
      token_type: string;
    };
    assert.equal(tokens.token_type, 'Bearer');
    assert.ok(tokens.access_token.length > 20);
    assert.ok(tokens.refresh_token.length > 20);

    // 7. Replay of single-use authorization code must fail
    const replayRes = await fetch(`${rootUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: authCode,
        client_id: client.client_id,
        redirect_uri: geminiRedirect,
        code_verifier: verifier,
      }).toString(),
    });
    assert.equal(replayRes.status, 400);

    // 8. Use OAuth access_token on /mcp
    const calcRes = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.access_token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'calculate_math', arguments: { expression: 'sqrt(144) + 8' } },
      }),
    });
    assert.equal(calcRes.status, 200);
    const calcJson = (await calcRes.json()) as {
      result: { isError: boolean; structuredContent: { value: number } };
    };
    assert.equal(calcJson.result.isError, false);
    assert.equal(calcJson.result.structuredContent.value, 20);

    // 9. Refresh token rotation yields a working new access_token
    const refreshRes = await fetch(`${rootUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh_token,
        client_id: client.client_id,
      }).toString(),
    });
    assert.equal(refreshRes.status, 200);
    const rotated = (await refreshRes.json()) as { access_token: string };
    const statusRes = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${rotated.access_token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/list',
      }),
    });
    assert.equal(statusRes.status, 200);
  });
});

test('/mcp supports Gemini Origin CORS + initialize -> tools/list -> tools/call lifecycle without leaking secrets', async () => {
  const secretToken = 'mcp_test_secret_token_with_high_entropy_998877';
  await withMcpTestServer(
    { token: secretToken, r2Enabled: true, encryptionEnabled: true },
    async (_rootUrl, mcpUrl) => {
      // 1. Initialize with Gemini Origin
      const initRes = await fetch(mcpUrl, {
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
      const notifyRes = await fetch(mcpUrl, {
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
      const listRes = await fetch(mcpUrl, {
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
      const statusRes = await fetch(mcpUrl, {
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
      const pubRes = await fetch(mcpUrl, {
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

      const filesRes = await fetch(mcpUrl, {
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
test('/mcp exposes recorded API 404/error events and clears bounded log storage', async () => {
  const secretToken = 'mcp_test_secret_token_with_high_entropy_554433';
  await withMcpTestServer({ token: secretToken, r2Enabled: true }, async (rootUrl, mcpUrl) => {
    // 1. Trigger a real /api 404 error
    const missingRes = await fetch(`${rootUrl}/api/v1/resources/nonexistent-endpoint`, {
      method: 'POST',
    });
    assert.equal(missingRes.status, 404);

    // 2. Inspect via get_workspace_status summary
    const statusRes = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secretToken}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: { name: 'get_workspace_status', arguments: {} },
      }),
    });
    const statusJson = (await statusRes.json()) as {
      result: {
        structuredContent: {
          recentApiErrors: { notFound404Count: number; latestError: { path: string; statusCode: number } };
        };
      };
    };
    assert.equal(statusJson.result.structuredContent.recentApiErrors.notFound404Count, 1);
    assert.equal(statusJson.result.structuredContent.recentApiErrors.latestError.statusCode, 404);

    // 3. Inspect detailed events via get_recent_api_errors
    const errsRes = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secretToken}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: {
          name: 'get_recent_api_errors',
          arguments: { statusFilter: '404', limit: 10 },
        },
      }),
    });
    const errsJson = (await errsRes.json()) as {
      result: {
        isError: boolean;
        structuredContent: {
          count: number;
          events: Array<{ method: string; path: string; statusCode: number; error: string }>;
        };
      };
    };
    assert.equal(errsJson.result.isError, false);
    assert.equal(errsJson.result.structuredContent.count, 1);
    assert.equal(errsJson.result.structuredContent.events[0].method, 'POST');
    assert.ok(errsJson.result.structuredContent.events[0].path.includes('nonexistent-endpoint'));

    // 4. Clear error logs and confirm reset
    const clearRes = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secretToken}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: { name: 'clear_api_error_logs', arguments: {} },
      }),
    });
    const clearJson = (await clearRes.json()) as {
      result: { structuredContent: { clearedEvents: number } };
    };
    assert.equal(clearJson.result.structuredContent.clearedEvents, 1);
  });
});
