import { NextResponse } from 'next/server';
import { clearSessionCookie, getSessionUser } from '@/lib/auth';
import { getSql } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ user: null });
    }

    const sql = getSql();
    const rows = await sql`
      SELECT id, full_name, email
      FROM public.users
      WHERE id = ${session.id}::uuid
      LIMIT 1
    `;

    if (rows.length === 0) {
      const response = NextResponse.json({ user: null });
      clearSessionCookie(response, request);
      return response;
    }

    const row = rows[0];
    return NextResponse.json({
      user: {
        id: String(row.id),
        fullName: String(row.full_name),
        email: String(row.email),
      },
    });
  } catch {
    return NextResponse.json({ user: null });
  }
}
