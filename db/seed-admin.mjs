#!/usr/bin/env node
/**
 * Creates or updates the admin account from environment variables.
 *
 * Usage:
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long passphrase' \
 *   DATABASE_URL='postgresql://...' npm run seed:admin
 *
 * Rules:
 *   - ADMIN_EMAIL and ADMIN_PASSWORD are required. There is no default password.
 *   - The password is never written to the repository, to the database in clear
 *     text, or to the log. Only the bcrypt hash is stored.
 *   - An existing account with the same email keeps its id (and therefore its
 *     invoices and diagnostics); only the password hash and full name change.
 */
import bcrypt from 'bcryptjs';
import { neon } from '@neondatabase/serverless';

const MIN_PASSWORD_LENGTH = 12;
const BCRYPT_MAX_BYTES = 72;
const KNOWN_DEFAULT_PASSWORDS = [
  'admin123',
  'password',
  'password123',
  'changeme',
  'admin',
  'letmein',
];

function fail(message) {
  console.error(`\n[seed-admin] ${message}\n`);
  process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL?.trim();
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const fullName = process.env.ADMIN_FULL_NAME?.trim() || 'Administrateur';

if (!databaseUrl) {
  fail(
    'DATABASE_URL is not set. Copy it from the Neon dashboard (Connection string) or from Vercel project settings.'
  );
}
if (!email) {
  fail('ADMIN_EMAIL is not set. Refusing to guess an account to modify.');
}
if (!password) {
  fail(
    'ADMIN_PASSWORD is not set. There is no default password: set a strong password of at least ' +
      `${MIN_PASSWORD_LENGTH} characters.`
  );
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  fail('ADMIN_EMAIL is not a valid email address.');
}
if (KNOWN_DEFAULT_PASSWORDS.includes(password.toLowerCase())) {
  fail('ADMIN_PASSWORD is a known default password. Choose another one.');
}
if (password.length < MIN_PASSWORD_LENGTH) {
  fail(
    `ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters long.`
  );
}
if (Buffer.byteLength(password, 'utf8') > BCRYPT_MAX_BYTES) {
  fail(
    `ADMIN_PASSWORD is longer than ${BCRYPT_MAX_BYTES} bytes, which bcrypt would silently truncate.`
  );
}

const passwordHash = await bcrypt.hash(password, 12);
const sql = neon(databaseUrl);

const rows = await sql`
  INSERT INTO public.users (full_name, email, password_hash)
  VALUES (${fullName}, ${email}, ${passwordHash})
  ON CONFLICT (email) DO UPDATE
    SET password_hash = EXCLUDED.password_hash,
        full_name = EXCLUDED.full_name
  RETURNING id, email, (xmax = 0) AS created
`;

const row = rows[0];
if (!row) {
  fail('The database returned no row. Check that db/schema.sql has been applied.');
}

console.log(
  `[seed-admin] ${row.created ? 'created' : 'updated'} ${row.email} (id ${row.id})`
);
console.log(
  '[seed-admin] bcrypt hash stored. The password itself was not logged and is not in the repository.'
);
