import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeThemeMode, toggleThemeMode } from './theme';

test('toggleThemeMode switches between light and dark', () => {
  assert.equal(toggleThemeMode('light'), 'dark');
  assert.equal(toggleThemeMode('dark'), 'light');
});

test('normalizeThemeMode defaults safely to light for invalid values', () => {
  assert.equal(normalizeThemeMode('dark'), 'dark');
  assert.equal(normalizeThemeMode('light'), 'light');
  assert.equal(normalizeThemeMode(undefined), 'light');
  assert.equal(normalizeThemeMode('invalid'), 'light');
});
