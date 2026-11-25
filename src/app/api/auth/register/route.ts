import { NextResponse } from 'next/server';
import {
  hashPassword,
  setSessionCookie,
  signSessionToken,
  type SessionUser,
} from '@/lib/auth';
import { getSql } from '@/lib/db';

interface RegisterBody {
  fullName?: string;
  email?: string;
  password?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RegisterBody;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (fullName.length < 2) {
      return NextResponse.json({ error: 'INVALID_NAME' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'INVALID_EMAIL' }, { status: 400 });
    }
    if (password.length < 6) {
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
    const rows = await sql`
      INSERT INTO public.users (full_name, email, password_hash)
      VALUES (${fullName}, ${email}, ${passwordHash})
      RETURNING id, full_name, email
    `;

    const created = rows[0];
    const user: SessionUser = {
      id: String(created.id),
      fullName: String(created.full_name),
      email: String(created.email),
    };

    const token = await signSessionToken(user);
    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, token, request);
    return response;
  } catch {
    return NextResponse.json({ error: 'REGISTER_FAILED' }, { status: 500 });
  }
}
