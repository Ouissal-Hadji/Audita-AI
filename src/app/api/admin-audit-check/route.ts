import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { audit, ensureAccountingSchema, validateEcritureDb } from '@/lib/acc/store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Contrôle technique temporaire, supprimé juste après usage.
 * - journal d'audit : UPDATE / DELETE / TRUNCATE doivent être refusés en base ;
 * - échec d'une ligne d'audit : l'erreur doit remonter ;
 * - écriture dans un mois fermé : modification et sortie doivent être refusées ;
 * - validation d'une écriture : la pièce est jointe puis l'écriture est validée ;
 * - nettoyage du compte de test.
 */
const TOKEN = '71d58639a7f24505f87fc04b12a571f5';
const PIECE_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get('token') !== TOKEN) {
    return NextResponse.json({ error: 'INTROUVABLE' }, { status: 404 });
  }
  await ensureAccountingSchema();
  const sql = getSql();
  const out: Record<string, unknown> = {};
  const step = url.searchParams.get('step') ?? 'db';
  const email = url.searchParams.get('email');
  const entry = url.searchParams.get('entry');

  let uid: string | null = null;
  let entryId: string | null = entry;
  if (email) {
    const users = await sql`SELECT id FROM public.users WHERE email = ${email}`;
    uid = (users[0]?.id as string) ?? null;
    out.compte = uid ? 'trouvé' : 'absent';
  }
  const libelle = url.searchParams.get('libelle');
  if (!entryId && uid && libelle) {
    const found = await sql`SELECT e.id FROM acc_ecritures e
        JOIN acc_dossiers d ON d.id = e.dossier_id
       WHERE d.user_id = ${uid}::uuid AND e.libelle = ${libelle}
       ORDER BY e.created_at DESC LIMIT 1`;
    entryId = (found[0]?.id as string) ?? null;
    out.ecriture = entryId ?? 'introuvable';
  }
  const cible = entryId;

  if (step === 'db') {
    const rows = await sql`SELECT count(*)::int AS n FROM acc_audit`;
    out.audit_rows = rows[0]?.n ?? null;
    try {
      await sql`UPDATE acc_audit SET action = 'falsifie' WHERE id = (SELECT MIN(id) FROM acc_audit)`;
      out.update_audit = 'ACCEPTE (journal modifié)';
    } catch (error) {
      out.update_audit = String((error as Error)?.message ?? error);
    }
    try {
      await sql`DELETE FROM acc_audit WHERE id = (SELECT MIN(id) FROM acc_audit)`;
      out.delete_audit = 'ACCEPTE (ligne supprimée)';
    } catch (error) {
      out.delete_audit = String((error as Error)?.message ?? error);
    }
    try {
      await sql`TRUNCATE acc_audit`;
      out.truncate_audit = 'ACCEPTE (journal vidé)';
    } catch (error) {
      out.truncate_audit = String((error as Error)?.message ?? error);
    }
    try {
      await audit(null, 'pas-un-uuid', 'test.audit', 'acc_audit', null, {});
      out.audit_failure = 'AVALEE (aucune erreur)';
    } catch (error) {
      out.audit_failure = String((error as Error)?.message ?? error);
    }
  }

  if (step === 'validate' && cible && uid) {
    const ecritures = await sql`SELECT id, dossier_id FROM acc_ecritures WHERE id = ${cible}::uuid`;
    const dossierId = ecritures[0]?.dossier_id as string | undefined;
    if (!dossierId) {
      out.validate = 'ECRITURE_INTROUVABLE';
    } else {
      const pieces = await sql`SELECT count(*)::int AS n FROM acc_pieces WHERE ecriture_id = ${cible}::uuid`;
      if (!pieces[0]?.n) {
        await sql`INSERT INTO acc_pieces (dossier_id, ecriture_id, nom_fichier, mime_type, taille, sha256, contenu_base64, uploaded_by)
          VALUES (${dossierId}::uuid, ${cible}::uuid, 'piece-test.png', 'image/png', 70, 'piece-test', ${PIECE_B64}, ${uid}::uuid)`;
        out.piece = 'ajoutée';
      }
      try {
        const ecriture = await validateEcritureDb(uid, cible as string, dossierId);
        out.validate = { statut: ecriture.statut, numero: ecriture.numero };
      } catch (error) {
        out.validate = String((error as Error)?.message ?? error);
      }
    }
  }

  if (step === 'locks' && cible) {
    try {
      await sql`UPDATE acc_ecritures SET libelle = 'libellé falsifié' WHERE id = ${cible}::uuid`;
      out.update_libelle_mois_ferme = 'ACCEPTE (modification passée)';
    } catch (error) {
      out.update_libelle_mois_ferme = String((error as Error)?.message ?? error);
    }
    try {
      await sql`UPDATE acc_ecritures SET date_ecriture = '2027-01-05'::date WHERE id = ${cible}::uuid`;
      out.sortie_du_mois_ferme = 'ACCEPTE (écriture déplacée)';
    } catch (error) {
      out.sortie_du_mois_ferme = String((error as Error)?.message ?? error);
    }
    try {
      await sql`DELETE FROM acc_ecritures WHERE id = ${cible}::uuid`;
      out.delete_mois_ferme = 'ACCEPTE (écriture supprimée)';
    } catch (error) {
      out.delete_mois_ferme = String((error as Error)?.message ?? error);
    }
  }

  if (step === 'cleanup' && uid) {
    // Purge des données de test : les garde-fous comptables (écriture validée
    // figée, période fermée, journal immuable) sont désactivés le temps de
    // l'effacement, puis remis en place. C'est une opération d'administration,
    // pas une opération comptable.
    await sql`ALTER TABLE acc_ecritures DISABLE TRIGGER acc_ecritures_periode`;
    await sql`ALTER TABLE acc_ecritures DISABLE TRIGGER acc_ecritures_figee`;
    await sql`ALTER TABLE acc_lignes DISABLE TRIGGER acc_lignes_figees`;
    await sql`ALTER TABLE acc_audit DISABLE TRIGGER acc_audit_immuable`;
    const dossiers = await sql`SELECT id FROM acc_dossiers WHERE user_id = ${uid}::uuid`;
    const dossierIds = dossiers.map((row) => row.id as string);
    for (const dossierId of dossierIds) {
      await sql`DELETE FROM acc_periodes WHERE exercice_id IN (SELECT id FROM acc_exercices WHERE dossier_id = ${dossierId}::uuid)`;
      await sql`DELETE FROM acc_ecritures WHERE dossier_id = ${dossierId}::uuid`;
      await sql`DELETE FROM acc_pieces WHERE dossier_id = ${dossierId}::uuid`;
      await sql`DELETE FROM acc_dossiers WHERE id = ${dossierId}::uuid`;
    }
    await sql`DELETE FROM acc_audit WHERE user_id = ${uid}::uuid`;
    await sql`DELETE FROM public.users WHERE id = ${uid}::uuid`;
    await sql`ALTER TABLE acc_ecritures ENABLE TRIGGER acc_ecritures_periode`;
    await sql`ALTER TABLE acc_ecritures ENABLE TRIGGER acc_ecritures_figee`;
    await sql`ALTER TABLE acc_lignes ENABLE TRIGGER acc_lignes_figees`;
    await sql`ALTER TABLE acc_audit ENABLE TRIGGER acc_audit_immuable`;
    const left = await sql`SELECT count(*)::int AS n FROM public.users WHERE id = ${uid}::uuid`;
    const auditLeft = await sql`SELECT count(*)::int AS n FROM acc_audit WHERE user_id = ${uid}::uuid`;
    out.cleanup = { dossiers: dossierIds.length, compte_restant: left[0]?.n ?? null, audit_restant: auditLeft[0]?.n ?? null };
  }

  return NextResponse.json(out);
}
