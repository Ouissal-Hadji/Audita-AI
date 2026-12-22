import { NextResponse } from 'next/server';
import {
  hashPassword,
  setSessionCookie,
  signSessionToken,
  type SessionUser,
} from '@/lib/auth';
import { getSql } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RegisterBody {
  fullName?: string;
  email?: string;
  password?: string;
}

/**
 * Inscription libre.
 *
 * Chaque personne crée son propre compte et travaille dans son propre espace :
 * ses dossiers, ses écritures et ses pièces ne sont visibles que par elle.
 * L'inscription est ouverte par défaut ; ALLOW_REGISTRATION=false la referme.
 */
export async function POST(request: Request) {
  if (process.env.ALLOW_REGISTRATION === 'false') {
    return NextResponse.json({ error: 'REGISTRATION_DISABLED' }, { status: 403 });
  }

  try {
    const body = (await request.json()) as RegisterBody;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (fullName.length < 2) {
      return NextResponse.json({ error: 'INVALID_NAME' }, { status: 400 });
    }
    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: 'INVALID_EMAIL' }, { status: 400 });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json({ error: 'WEAK_PASSWORD' }, { status: 400 });
    }

    const sql = getSql();

    const existing = await sql`
      SELECT id FROM public.users WHERE email = ${email} LIMIT 1
    `;
    if (existing.length > 0) {
      return NextResponse.json({ error: 'EMAIL_EXISTS' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);

    let rows;
    try {
      rows = await sql`
        INSERT INTO public.users (full_name, email, password_hash)
        VALUES (${fullName}, ${email}, ${passwordHash})
        RETURNING id, full_name, email
      `;
    } catch (error) {
      // Course entre deux inscriptions simultanées : l'index unique tranche.
      if (/duplicate key|unique/i.test(String((error as Error)?.message ?? error))) {
        return NextResponse.json({ error: 'EMAIL_EXISTS' }, { status: 409 });
      }
      throw error;
    }

    const row = rows[0];
    const user: SessionUser = {
      id: String(row.id),
      fullName: String(row.full_name),
      email: String(row.email),
    };

    const token = await signSessionToken(user);
    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, token, request);
    return response;
  } catch (error) {
    console.error('[auth/register]', String((error as Error)?.message ?? error));
    return NextResponse.json({ error: 'GENERIC_ERROR' }, { status: 500 });
  }
}
