import { NextResponse } from 'next/server';

/**
 * Public sign-up is closed.
 *
 * Accounts are created by the administrator: `npm run seed:admin` creates or
 * updates an account from ADMIN_EMAIL / ADMIN_PASSWORD. Opening self-service
 * sign-up again is a deliberate act: set ALLOW_REGISTRATION=true.
 */
export async function POST() {
  if (process.env.ALLOW_REGISTRATION !== 'true') {
    return NextResponse.json({ error: 'REGISTRATION_DISABLED' }, { status: 403 });
  }

  return NextResponse.json(
    { error: 'REGISTRATION_NOT_IMPLEMENTED' },
    { status: 503 }
  );
}
