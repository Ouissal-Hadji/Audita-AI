/**
 * Security guards for account provisioning.
 *
 * These run the real `db/seed-admin.mjs` entry point in a child process and
 * check that it refuses to create an account from a weak or missing
 * configuration. No database is touched: every case here exits before the
 * script opens a connection.
 *
 *   npm test
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const STRONG_PASSWORD = 'correct-horse-battery-staple';

function runSeed(env) {
  return spawnSync(process.execPath, ['db/seed-admin.mjs'], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, ...env },
  });
}

test('refuses to run without DATABASE_URL', () => {
  const result = runSeed({
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD: STRONG_PASSWORD,
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /DATABASE_URL is not set/);
});

test('refuses to run without ADMIN_EMAIL', () => {
  const result = runSeed({
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    ADMIN_PASSWORD: STRONG_PASSWORD,
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /ADMIN_EMAIL is not set/);
});

test('refuses to run without ADMIN_PASSWORD instead of falling back to a default', () => {
  const result = runSeed({
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    ADMIN_EMAIL: 'admin@example.com',
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /ADMIN_PASSWORD is not set/);
  assert.match(result.stderr, /no default password/i);
});

test('rejects a password shorter than 12 characters', () => {
  const result = runSeed({
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD: 'short1234',
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /at least 12 characters/);
});

test('rejects the previously published default password', () => {
  const result = runSeed({
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD: 'Admin123',
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /known default password/);
});

test('rejects a password longer than 72 bytes that bcrypt would truncate', () => {
  const result = runSeed({
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD: 'a'.repeat(80),
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /longer than 72 bytes/);
});

test('rejects a malformed admin email', () => {
  const result = runSeed({
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    ADMIN_EMAIL: 'not-an-email',
    ADMIN_PASSWORD: STRONG_PASSWORD,
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /not a valid email address/);
});
