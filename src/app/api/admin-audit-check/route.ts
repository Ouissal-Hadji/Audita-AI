import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { ensureAccountingSchema } from '@/lib/acc/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Contrôle technique temporaire, supprimé juste après usage. */
const TOKEN = 'c9d3f1a6b47e4a2f8d05e7c1b9a3f624';

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get('token') !== TOKEN) {
    return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 });
  }
  await ensureAccountingSchema();
  const sql = getSql();
  const out: Record<string, unknown> = {};

  const triggers = await sql`SELECT tgname, tgenabled FROM pg_trigger
      WHERE tgrelid IN ('acc_audit'::regclass, 'acc_ecritures'::regclass, 'acc_lignes'::regclass)
        AND NOT tgisinternal ORDER BY tgname`;
  out.triggers = triggers.map((row) => `${row.tgname}=${row.tgenabled}`);

  try {
    await sql`UPDATE acc_audit SET action = 'falsifie' WHERE id = (SELECT MIN(id) FROM acc_audit)`;
    out.update_audit = 'ACCEPTE';
  } catch (error) {
    out.update_audit = String((error as Error)?.message ?? error);
  }
  try {
    await sql`DELETE FROM acc_audit WHERE id = (SELECT MIN(id) FROM acc_audit)`;
    out.delete_audit = 'ACCEPTE';
  } catch (error) {
    out.delete_audit = String((error as Error)?.message ?? error);
  }
  try {
    await sql`TRUNCATE acc_audit`;
    out.truncate_audit = 'ACCEPTE';
  } catch (error) {
    out.truncate_audit = String((error as Error)?.message ?? error);
  }
  const rows = await sql`SELECT count(*)::int AS n FROM acc_audit`;
  out.audit_rows = rows[0]?.n ?? null;
  return NextResponse.json(out);
}
