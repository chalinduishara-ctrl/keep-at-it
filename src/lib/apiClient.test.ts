import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isAiStudioPreviewHost,
  normalizeApiBaseUrl,
  resolveApiBaseUrlForHost,
} from './apiClient';

test('normalizeApiBaseUrl strips trailing slashes and accidental /api suffix', () => {
  assert.equal(
    normalizeApiBaseUrl('https://keep-at-it.onrender.com/'),
    'https://keep-at-it.onrender.com'
  );
  assert.equal(
    normalizeApiBaseUrl('https://keep-at-it.onrender.com/api'),
    'https://keep-at-it.onrender.com'
  );
  assert.equal(
    normalizeApiBaseUrl('https://keep-at-it.onrender.com/api/'),
    'https://keep-at-it.onrender.com'
  );
  assert.equal(normalizeApiBaseUrl(''), '');
});

test('resolveApiBaseUrlForHost routes production and preview Firebase hosts to Render backend', () => {
  assert.equal(
    resolveApiBaseUrlForHost('keep-atit.web.app'),
    'https://keep-at-it.onrender.com'
  );
  assert.equal(
    resolveApiBaseUrlForHost('keep-atit.firebaseapp.com'),
    'https://keep-at-it.onrender.com'
  );
  assert.equal(
    resolveApiBaseUrlForHost('keep-atit--pr-12.web.app'),
    'https://keep-at-it.onrender.com'
  );
  assert.equal(resolveApiBaseUrlForHost('localhost'), '');
  assert.equal(
    resolveApiBaseUrlForHost('localhost', 'https://custom-api.example.com/api/'),
    'https://custom-api.example.com'
  );
});

test('isAiStudioPreviewHost detects ais-dev and ais-pre Cloud Run preview hosts', () => {
  assert.equal(
    isAiStudioPreviewHost('ais-dev-v6k3ni7dazzogsnqyyzksu-71312050819.asia-east1.run.app'),
    true
  );
  assert.equal(
    isAiStudioPreviewHost('ais-pre-v6k3ni7dazzogsnqyyzksu-71312050819.asia-east1.run.app'),
    true
  );
  assert.equal(isAiStudioPreviewHost('localhost'), false);
  assert.equal(isAiStudioPreviewHost('keep-atit.web.app'), false);
});
