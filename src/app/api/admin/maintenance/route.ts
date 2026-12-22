import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSessionUser } from '@/lib/auth';
import { getSql } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Maintenance ponctuelle, réservée au compte administrateur historique.
 * Ce fichier est supprimé dès l'opération terminée : il ne fait pas partie
 * du produit.
 */

const TEST_EMAILS = [
  'audit.test.a.192234@example.com',
  'audit.test.b.192234@example.com',
];
const ADMIN_EMAIL = 'admin@gmail.com';

type Row = Record<string, unknown>;

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || session.email !== ADMIN_EMAIL) {
    return NextResponse.json({ error: 'NON_AUTORISE' }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { action?: string };
  const action = String(body.action ?? '');
  const sql = getSql();

  if (action === 'status') {
    const testUsers: string[] = [];
    for (const email of TEST_EMAILS) {
      const rows = (await sql`
        SELECT id FROM public.users WHERE email = ${email}
      `) as Row[];
      if (rows.length > 0) testUsers.push(email);
    }
    const admin = (await sql`
      SELECT u.id, count(d.id)::int AS dossiers
      FROM public.users u LEFT JOIN acc_dossiers d ON d.user_id = u.id
      WHERE u.email = ${ADMIN_EMAIL} GROUP BY u.id
    `) as Row[];
    return NextResponse.json({
      testUsers,
      adminDossiers: admin.length ? Number(admin[0].dossiers) : null,
    });
  }

  if (action === 'purge-test-accounts') {
    const removed: string[] = [];
    for (const email of TEST_EMAILS) {
      const users = (await sql`
        SELECT id FROM public.users WHERE email = ${email}
      `) as Row[];
      for (const u of users) {
        const userId = String(u.id);
        const dossiers = (await sql`
          SELECT id FROM acc_dossiers WHERE user_id = ${userId}::uuid
        `) as Row[];
        for (const d of dossiers) {
          const dossierId = String(d.id);
          await sql`DELETE FROM acc_pieces WHERE dossier_id = ${dossierId}::uuid`;
          await sql`DELETE FROM acc_lignes WHERE ecriture_id IN (
            SELECT id FROM acc_ecritures WHERE dossier_id = ${dossierId}::uuid)`;
          await sql`DELETE FROM acc_ecritures WHERE dossier_id = ${dossierId}::uuid`;
          await sql`DELETE FROM acc_periodes WHERE exercice_id IN (
            SELECT id FROM acc_exercices WHERE dossier_id = ${dossierId}::uuid)`;
          await sql`DELETE FROM acc_exercices WHERE dossier_id = ${dossierId}::uuid`;
          await sql`DELETE FROM acc_journaux WHERE dossier_id = ${dossierId}::uuid`;
          await sql`DELETE FROM acc_audit WHERE dossier_id = ${dossierId}::uuid`;
          await sql`DELETE FROM acc_dossiers WHERE id = ${dossierId}::uuid`;
        }
        await sql`DELETE FROM acc_audit WHERE user_id = ${userId}::uuid`;
        await sql`DELETE FROM public.users WHERE id = ${userId}::uuid`;
        removed.push(email);
      }
    }
    return NextResponse.json({ removed });
  }

  if (action === 'disable-admin') {
    // Un mot de passe aléatoire de 64 caractères, utilisé seulement pour
    // calculer l'empreinte : il n'est ni affiché, ni renvoyé, ni conservé.
    const secret = randomBytes(48).toString('base64url');
    const hash = await bcrypt.hash(secret, 12);
    await sql`
      UPDATE public.users SET password_hash = ${hash} WHERE email = ${ADMIN_EMAIL}
    `;
    const admin = (await sql`
      SELECT u.id, count(d.id)::int AS dossiers
      FROM public.users u LEFT JOIN acc_dossiers d ON d.user_id = u.id
      WHERE u.email = ${ADMIN_EMAIL} GROUP BY u.id
    `) as Row[];
    return NextResponse.json({
      disabled: true,
      hashLength: hash.length,
      adminDossiers: admin.length ? Number(admin[0].dossiers) : null,
    });
  }

  return NextResponse.json({ error: 'ACTION_INCONNUE' }, { status: 400 });
}
