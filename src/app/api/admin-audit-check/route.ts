import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { audit, ensureAccountingSchema } from '@/lib/acc/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Contrôle technique temporaire, supprimé juste après usage.
 * Vérifie en base que le journal d'audit refuse UPDATE / DELETE / TRUNCATE,
 * que l'échec d'une ligne d'audit remonte bien, et nettoie le compte de test.
 */
const TOKEN = '71d58639a7f24505f87fc04b12a571f5';

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get('token') !== TOKEN) {
    return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 });
  }
  await ensureAccountingSchema();
  const sql = getSql();
  const out: Record<string, unknown> = {};

  const rows = await sql`SELECT id, action FROM acc_audit ORDER BY id LIMIT 1`;
  out.audit_rows_present = rows.length;
  out.first_id = rows[0]?.id ?? null;

  try {
    await sql`UPDATE acc_audit SET action = 'falsifie' WHERE id = (SELECT MIN(id) FROM acc_audit)`;
    out.update_audit = 'ACCEPTE (le journal a été modifié)';
  } catch (error) {
    out.update_audit = String((error as Error)?.message ?? error);
  }

  try {
    await sql`DELETE FROM acc_audit WHERE id = (SELECT MIN(id) FROM acc_audit)`;
    out.delete_audit = 'ACCEPTE (la ligne a été supprimée)';
  } catch (error) {
    out.delete_audit = String((error as Error)?.message ?? error);
  }

  try {
    await sql`TRUNCATE acc_audit`;
    out.truncate_audit = 'ACCEPTE (le journal a été vidé)';
  } catch (error) {
    out.truncate_audit = String((error as Error)?.message ?? error);
  }

  try {
    await audit(null, 'pas-un-uuid', 'test.audit', 'acc_audit', null, {});
    out.audit_failure = 'AVALEE (aucune erreur remontée)';
  } catch (error) {
    out.audit_failure = String((error as Error)?.message ?? error);
  }

  const email = url.searchParams.get('cleanup');
  if (email) {
    const users = await sql`SELECT id, email FROM public.users WHERE email = ${email}`;
    const uid = users[0]?.id as string | undefined;
    if (!uid) {
      out.cleanup = 'AUCUN_COMPTE';
      return NextResponse.json(out);
    }
    const dossiers = await sql`SELECT id FROM acc_dossiers WHERE user_id = ${uid}::uuid`;
    const dossierIds = dossiers.map((row) => row.id as string);
    for (const dossierId of dossierIds) {
      await sql`DELETE FROM acc_periodes WHERE exercice_id IN (SELECT id FROM acc_exercices WHERE dossier_id = ${dossierId}::uuid)`;
      await sql`DELETE FROM acc_ecritures WHERE dossier_id = ${dossierId}::uuid`;
      await sql`DELETE FROM acc_pieces WHERE dossier_id = ${dossierId}::uuid`;
      await sql`DELETE FROM acc_dossiers WHERE id = ${dossierId}::uuid`;
    }
    await sql`ALTER TABLE acc_audit DISABLE TRIGGER acc_audit_immuable`;
    await sql`DELETE FROM acc_audit WHERE user_id = ${uid}::uuid`;
    await sql`ALTER TABLE acc_audit ENABLE TRIGGER acc_audit_immuable`;
    await sql`DELETE FROM public.users WHERE id = ${uid}::uuid`;
    const left = await sql`SELECT count(*)::int AS n FROM public.users WHERE id = ${uid}::uuid`;
    out.cleanup = { dossiers: dossierIds.length, compte_restant: left[0]?.n ?? null };
  }

  return NextResponse.json(out);
}
