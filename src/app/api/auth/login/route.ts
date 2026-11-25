import { NextResponse } from 'next/server';
import {
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type SessionUser,
} from '@/lib/auth';
import { getSql } from '@/lib/db';

interface LoginBody {
  email?: string;
  password?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LoginBody;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 400 });
    }

    const sql = getSql();
    const rows = await sql`
      SELECT id, full_name, email, password_hash
      FROM public.users
      WHERE email = ${email}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
    }

    const row = rows[0];
    const ok = await verifyPassword(password, String(row.password_hash));
    if (!ok) {
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
    }

    const user: SessionUser = {
      id: String(row.id),
      fullName: String(row.full_name),
      email: String(row.email),
    };

    const token = await signSessionToken(user);
    const response = NextResponse.json({ user });
    setSessionCookie(response, token, request);
    return response;
  } catch {
    return NextResponse.json({ error: 'LOGIN_FAILED' }, { status: 500 });
  }
}
