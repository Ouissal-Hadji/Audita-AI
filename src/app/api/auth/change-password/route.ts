import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import {
  getSessionUser,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '@/lib/auth';
import { getSql } from '@/lib/db';

// Same rules as db/seed-admin.mjs, so a password set from the app is never
// weaker than one set from the command line.
const MIN_PASSWORD_LENGTH = 12;
const BCRYPT_MAX_BYTES = 72;
const BCRYPT_COST = 12;
const KNOWN_DEFAULT_PASSWORDS = [
  'admin123',
  'password',
  'password123',
  'changeme',
  'admin',
  'letmein',
];

interface ChangePasswordBody {
  currentPassword?: string;
  newPassword?: string;
}

function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return 'WEAK_PASSWORD';
  if (new TextEncoder().encode(password).length > BCRYPT_MAX_BYTES) {
    return 'PASSWORD_TOO_LONG';
  }
  if (KNOWN_DEFAULT_PASSWORDS.includes(password.toLowerCase())) {
    return 'DEFAULT_PASSWORD';
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
    }

    const body = (await request.json()) as ChangePasswordBody;
    const currentPassword =
      typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: 'INVALID_REQUEST' }, { status: 400 });
    }

    const problem = passwordProblem(newPassword);
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 });
    }
    if (currentPassword === newPassword) {
      return NextResponse.json({ error: 'PASSWORD_UNCHANGED' }, { status: 400 });
    }

    const sql = getSql();
    const rows = await sql`
      SELECT password_hash
      FROM public.users
      WHERE id = ${session.id}::uuid
      LIMIT 1
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
    }

    const matches = await verifyPassword(
      currentPassword,
      String(rows[0].password_hash)
    );
    if (!matches) {
      return NextResponse.json(
        { error: 'INVALID_CURRENT_PASSWORD' },
        { status: 401 }
      );
    }

    // Update the row in place: the user keeps its id, so its invoices and
    // diagnostics (FK ON DELETE CASCADE) survive the password change.
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
    await sql`
      UPDATE public.users
      SET password_hash = ${passwordHash}
      WHERE id = ${session.id}::uuid
    `;

    const token = await signSessionToken({
      id: session.id,
      fullName: session.fullName,
      email: session.email,
    });
    const response = NextResponse.json({ ok: true });
    setSessionCookie(response, token, request);
    return response;
  } catch {
    return NextResponse.json(
      { error: 'CHANGE_PASSWORD_FAILED' },
      { status: 500 }
    );
  }
}
