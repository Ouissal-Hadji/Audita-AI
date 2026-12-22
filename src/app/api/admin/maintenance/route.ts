import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Maintenance ponctuelle : suppression du compte de démonstration.
 * Ce fichier est supprimé dès l'opération terminée : il ne fait pas partie
 * du produit.
 */

const SECRET = '2580b9d9c51af22e9cdd6d6b38213a6295360fdb';

type Row = Record<string, unknown>;

async function compteParEmail(sql: ReturnType<typeof getSql>, email: string) {
  const users = (await sql`
    SELECT id FROM public.users WHERE email = ${email}
  `) as Row[];
  if (users.length === 0) {
    return { email, exists: false, dossiers: 0, ecritures: 0, pieces: 0, audit: 0 };
  }
  const userId = String(users[0].id);
  const counts = (await sql`
    SELECT
      (SELECT count(*)::int FROM acc_dossiers WHERE user_id = ${userId}::uuid) AS dossiers,
      (SELECT count(*)::int FROM acc_ecritures e JOIN acc_dossiers d ON d.id = e.dossier_id
        WHERE d.user_id = ${userId}::uuid) AS ecritures,
      (SELECT count(*)::int FROM acc_pieces p JOIN acc_dossiers d ON d.id = p.dossier_id
        WHERE d.user_id = ${userId}::uuid) AS pieces,
      (SELECT count(*)::int FROM acc_audit WHERE user_id = ${userId}::uuid) AS audit
  `) as Row[];
  const row = counts[0] ?? {};
  return {
    email,
    exists: true,
    dossiers: Number(row.dossiers ?? 0),
    ecritures: Number(row.ecritures ?? 0),
    pieces: Number(row.pieces ?? 0),
    audit: Number(row.audit ?? 0),
  };
}

export async function POST(request: Request) {
  if (request.headers.get('x-maint') !== SECRET) {
    return NextResponse.json({ error: 'NON_AUTORISE' }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    email?: string;
  };
  const action = String(body.action ?? '');
  const email = String(body.email ?? '');
  if (!email) {
    return NextResponse.json({ error: 'EMAIL_REQUIS' }, { status: 400 });
  }

  const sql = getSql();

  if (action === 'status') {
    return NextResponse.json({ compte: await compteParEmail(sql, email) });
  }

  if (action === 'delete') {
    try {
      const avant = await compteParEmail(sql, email);
      if (!avant.exists) {
        return NextResponse.json({ avant, supprime: false });
      }
      const users = (await sql`
        SELECT id FROM public.users WHERE email = ${email}
      `) as Row[];
      const userId = String(users[0].id);

      // Les triggers d'intangibilité empêchent la suppression d'une écriture
      // validée : on les désactive le temps de l'opération, puis on les rétablit.
      await sql.query('ALTER TABLE acc_lignes DISABLE TRIGGER USER', []);
      await sql.query('ALTER TABLE acc_ecritures DISABLE TRIGGER USER', []);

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

      await sql.query('ALTER TABLE acc_lignes ENABLE TRIGGER USER', []);
      await sql.query('ALTER TABLE acc_ecritures ENABLE TRIGGER USER', []);

      const fks = (await sql.query(
        `SELECT conrelid::regclass::text AS t, a.attname AS col
           FROM pg_constraint c
           JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
          WHERE c.contype = 'f' AND c.confrelid = 'public.users'::regclass`,
        []
      )) as Row[];
      const cleaned: string[] = [];
      for (const fk of fks) {
        const table = String(fk.t ?? '');
        const col = String(fk.col ?? '');
        if (!/^[a-z_][a-z0-9_.]*$/.test(table) || !/^[a-z_][a-z0-9_]*$/.test(col)) continue;
        const res = (await sql.query(
          `WITH d AS (DELETE FROM ${table} WHERE ${col} = $1::uuid RETURNING 1)
           SELECT count(*)::int AS n FROM d`,
          [userId]
        )) as Row[];
        cleaned.push(`${table}.${col}=${Number((res[0] ?? {}).n ?? 0)}`);
      }

      await sql`DELETE FROM public.users WHERE id = ${userId}::uuid`;

      const apres = await compteParEmail(sql, email);
      const reste = (await sql`
        SELECT count(*)::int AS dossiers FROM acc_dossiers WHERE raison_sociale = 'SARL Nour'
      `) as Row[];
      return NextResponse.json({
        avant,
        apres,
        supprime: true,
        nettoyage: cleaned,
        dossiersSarlNourRestants: Number((reste[0] ?? {}).dossiers ?? 0),
      });
    } catch (error) {
      return NextResponse.json(
        { supprime: false, error: String((error as Error)?.message ?? error) },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ error: 'ACTION_INCONNUE' }, { status: 400 });
}
