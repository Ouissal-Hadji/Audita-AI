import { getSql } from '@/lib/db';
import { DDL, SCHEMA_VERSION } from './schema.mjs';
import { JOURNAUX, SCF_ACCOUNTS } from './scf.mjs';

/**
 * Accès base du module comptable.
 *
 * Le schéma est créé par l'application elle-même : `ensureAccountingSchema()`
 * est appelée par chaque route comptable et ne rejoue le DDL qu'une fois par
 * processus et par version. Aucune migration manuelle, aucune donnée détruite.
 */

/**
 * Ligne SQL brute.
 *
 * Le pilote renvoie des colonnes hétérogènes selon la requête. Cette couche
 * reste volontairement non typée ; ce sont les routes et l'écran qui portent
 * les types métier (Ecriture, Ligne, Etat, Rapport). Une seule exception au
 * `no-explicit-any`, documentée ici, plutôt qu'un `any` dispersé.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

/**
 * Les colonnes `date` reviennent du pilote sous forme d'objets Date : on les
 * ramène à la forme `YYYY-MM-DD` attendue partout ailleurs (comparaisons de
 * période, bornes d'exercice, exports).
 */
function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value ?? '');
  return text.length >= 10 ? text.slice(0, 10) : text;
}

const sql = () => getSql();

/** Exécute une instruction SQL brute (DDL, une seule instruction par appel). */
async function raw(statement: string): Promise<Row[]> {
  const client = sql() as unknown as {
    (strings: string[]): Promise<Row[]>;
    query?: (text: string, params?: unknown[]) => Promise<Row[]>;
  };
  if (typeof client.query === 'function') {
    return (await client.query(statement)) as Row[];
  }
  // Le pilote attend un TemplateStringsArray : on lui en fournit un sans
  // paramètre (texte brut), ce qui revient à exécuter l'instruction telle quelle.
  const strings = Object.assign([statement], { raw: [statement] }) as unknown as string[];
  const tag = client as unknown as (s: string[]) => Promise<Row[]>;
  return (await tag(strings)) as Row[];
}

let schemaPromise: Promise<void> | null = null;

export function ensureAccountingSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = runMigrations().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

async function runMigrations(): Promise<void> {
  const db = sql();
  let applied = 0;
  try {
    const rows = await db`SELECT COALESCE(MAX(version), 0) AS version FROM acc_migrations`;
    applied = Number(rows[0]?.version ?? 0);
  } catch {
    applied = 0; // la table de suivi n'existe pas encore
  }
  if (applied >= SCHEMA_VERSION) return;

  for (const statement of DDL as string[]) {
    try {
      await raw(statement);
    } catch (error) {
      const message = String((error as Error)?.message ?? error);
      // Deux instances peuvent migrer en même temps : « existe déjà » est bénin.
      if (!/already exists|duplicate|déjà/i.test(message)) throw error;
    }
  }

  await seedPlanComptable();
  await db`INSERT INTO acc_migrations (version) VALUES (${SCHEMA_VERSION})
           ON CONFLICT (version) DO NOTHING`;
}

/** Injecte le plan comptable SCF (idempotent : met à jour les libellés). */
async function seedPlanComptable(): Promise<void> {
  const db = sql();
  const accounts = SCF_ACCOUNTS as Array<{
    code: string;
    libelleFr: string;
    libelleAr: string;
    classe: number;
    nature: string;
  }>;
  for (let index = 0; index < accounts.length; index += 200) {
    const chunk = accounts.slice(index, index + 200).map((a) => ({
      code: a.code,
      libelle_fr: a.libelleFr,
      libelle_ar: a.libelleAr,
      classe: a.classe,
      nature: a.nature,
    }));
    // Un seul paramètre JSON : pas de tableau SQL à sérialiser côté pilote.
    await db`INSERT INTO acc_plan_comptable (code, libelle_fr, libelle_ar, classe, nature)
             SELECT code, libelle_fr, libelle_ar, classe, nature
               FROM json_to_recordset(${JSON.stringify(chunk)}::json)
                 AS x(code text, libelle_fr text, libelle_ar text, classe smallint, nature text)
             ON CONFLICT (code) DO UPDATE
               SET libelle_fr = EXCLUDED.libelle_fr,
                   libelle_ar = EXCLUDED.libelle_ar,
                   classe = EXCLUDED.classe,
                   nature = EXCLUDED.nature`;
  }
}

export async function listPlanComptable(): Promise<Row[]> {
  await ensureAccountingSchema();
  return sql()`SELECT code, libelle_fr, libelle_ar, classe, nature
              FROM acc_plan_comptable ORDER BY classe, length(code), code`;
}

/* ------------------------------------------------------------------ dossiers */

export async function listDossiers(userId: string): Promise<Row[]> {
  await ensureAccountingSchema();
  return sql()`SELECT id, raison_sociale, nif, adresse, devise, regime_tva, created_at
              FROM acc_dossiers WHERE user_id = ${userId} ORDER BY created_at`;
}

export async function createDossier(
  userId: string,
  input: { raisonSociale: string; nif?: string; adresse?: string; regimeTva?: string }
): Promise<Row> {
  await ensureAccountingSchema();
  const details = JSON.stringify({ raisonSociale: input.raisonSociale });
  const rows = await sql()`WITH ins AS (
      INSERT INTO acc_dossiers (user_id, raison_sociale, nif, adresse, regime_tva)
      VALUES (${userId}::uuid, ${input.raisonSociale}, ${input.nif ?? null}, ${input.adresse ?? null}, ${input.regimeTva ?? 'reel'})
      RETURNING id, raison_sociale, nif, adresse, devise, regime_tva, created_at
    ), journal AS (
      INSERT INTO acc_audit (dossier_id, user_id, action, entite, entite_id, details)
      SELECT ins.id, ${userId}::uuid, 'dossier.create', 'acc_dossiers', ins.id::text, ${details}::jsonb
        FROM ins
    )
    SELECT id, raison_sociale, nif, adresse, devise, regime_tva, created_at FROM ins`;
  const dossier = rows[0];
  await ensureJournaux(dossier.id);
  return dossier;
}

export async function getDossier(dossierId: string, userId: string): Promise<Row | null> {
  await ensureAccountingSchema();
  const rows = await sql()`SELECT id, raison_sociale, nif, adresse, devise, regime_tva
    FROM acc_dossiers WHERE id = ${dossierId} AND user_id = ${userId}`;
  return rows[0] ?? null;
}

/** Les cinq journaux d'une entité, créés avec le dossier. */
export async function ensureJournaux(dossierId: string): Promise<Row[]> {
  const db = sql();
  for (const journal of JOURNAUX as Array<{ code: string; libelleFr: string; libelleAr: string; type: string }>) {
    await db`INSERT INTO acc_journaux (dossier_id, code, libelle_fr, libelle_ar, type)
             VALUES (${dossierId}, ${journal.code}, ${journal.libelleFr}, ${journal.libelleAr}, ${journal.type})
             ON CONFLICT (dossier_id, code) DO NOTHING`;
  }
  return listJournaux(dossierId);
}

export async function listJournaux(dossierId: string): Promise<Row[]> {
  return sql()`SELECT id, code, libelle_fr, libelle_ar, type FROM acc_journaux
              WHERE dossier_id = ${dossierId} ORDER BY code`;
}

/* ----------------------------------------------------------------- exercices */

export async function listExercices(dossierId: string): Promise<Row[]> {
  await ensureAccountingSchema();
  const rows = await sql()`SELECT id, libelle, date_debut, date_fin, statut FROM acc_exercices
              WHERE dossier_id = ${dossierId} ORDER BY date_debut DESC`;
  return rows.map((row) => ({
    ...row,
    date_debut: isoDate(row.date_debut),
    date_fin: isoDate(row.date_fin),
  }));
}

export async function createExercice(
  dossierId: string,
  userId: string,
  input: { libelle: string; dateDebut: string; dateFin: string }
): Promise<Row> {
  await ensureAccountingSchema();
  const details = JSON.stringify(input);
  const rows = await sql()`WITH ins AS (
      INSERT INTO acc_exercices (dossier_id, libelle, date_debut, date_fin)
      VALUES (${dossierId}::uuid, ${input.libelle}, ${input.dateDebut}::date, ${input.dateFin}::date)
      RETURNING id, libelle, date_debut, date_fin, statut
    ), journal AS (
      INSERT INTO acc_audit (dossier_id, user_id, action, entite, entite_id, details)
      SELECT ${dossierId}::uuid, ${userId}::uuid, 'exercice.create', 'acc_exercices', ins.id::text, ${details}::jsonb
        FROM ins
    )
    SELECT id, libelle, date_debut, date_fin, statut FROM ins`;
  return {
    ...rows[0],
    date_debut: isoDate(rows[0].date_debut),
    date_fin: isoDate(rows[0].date_fin),
  };
}

/* ------------------------------------------------------------------ périodes */

export async function listPeriodes(exerciceId: string): Promise<Row[]> {
  await ensureAccountingSchema();
  return sql()`SELECT mois, statut, ferme_le FROM acc_periodes
              WHERE exercice_id = ${exerciceId} ORDER BY mois`;
}

export async function setPeriode(
  dossierId: string,
  exerciceId: string,
  userId: string,
  mois: string,
  statut: 'ferme' | 'ouvert'
): Promise<Row> {
  await ensureAccountingSchema();
  const action = statut === 'ferme' ? 'periode.ferme' : 'periode.ouvert';
  const entiteId = `${exerciceId}:${mois}`;
  const details = JSON.stringify({ mois, statut });
  const rows = await sql()`WITH p AS (
      INSERT INTO acc_periodes (exercice_id, mois, statut, ferme_le, ferme_par)
      VALUES (${exerciceId}::uuid, ${mois}, ${statut}, CASE WHEN ${statut}::text = 'ferme' THEN now() ELSE NULL END, ${userId}::uuid)
      ON CONFLICT (exercice_id, mois) DO UPDATE
        SET statut = EXCLUDED.statut,
            ferme_le = EXCLUDED.ferme_le,
            ferme_par = EXCLUDED.ferme_par
      RETURNING mois, statut, ferme_le
    ), journal AS (
      INSERT INTO acc_audit (dossier_id, user_id, action, entite, entite_id, details)
      SELECT ${dossierId}::uuid, ${userId}::uuid, ${action}, 'acc_periodes', ${entiteId}, ${details}::jsonb
        FROM p
    )
    SELECT mois, statut, ferme_le FROM p`;
  return rows[0];
}

/** Journal d'audit d'un dossier, du plus récent au plus ancien. */
export async function listHistorique(
  dossierId: string,
  options: { from?: string; to?: string; action?: string; limit?: number } = {}
): Promise<Row[]> {
  await ensureAccountingSchema();
  const limit = Math.min(Math.max(options.limit ?? 300, 1), 1000);
  const from = options.from ?? null;
  const to = options.to ?? null;
  const action = options.action ?? null;
  const rows = await sql()`SELECT a.id, a.action, a.entite, a.entite_id, a.details, a.at,
      u.full_name, u.email
    FROM acc_audit a
    LEFT JOIN public.users u ON u.id = a.user_id
    WHERE a.dossier_id = ${dossierId}::uuid
      AND (${from}::date IS NULL OR a.at >= ${from}::date)
      AND (${to}::date IS NULL OR a.at < (${to}::date + INTERVAL '1 day'))
      AND (${action}::text IS NULL OR a.action = ${action}::text)
    ORDER BY a.at DESC, a.id DESC
    LIMIT ${limit}`;
  return rows.map((row) => ({
    ...row,
    utilisateur: row.full_name ?? row.email ?? null,
  }));
}

export async function moisFermes(exerciceId: string): Promise<string[]> {
  const rows = await listPeriodes(exerciceId);
  return rows.filter((r) => r.statut === 'ferme').map((r) => r.mois as string);
}

/* ----------------------------------------------------------------- écritures */

function mapEcriture(row: Row, lignes: Row[]) {
  return {
    id: row.id,
    dossierId: row.dossier_id,
    exerciceId: row.exercice_id,
    journalCode: row.journal_code ?? row.code ?? '',
    journalId: row.journal_id,
    date: isoDate(row.date_ecriture),
    libelle: row.libelle,
    reference: row.reference,
    statut: row.statut,
    numero: row.numero === null ? null : Number(row.numero),
    origine: row.origine,
    valideLe: row.valide_le,
    pieces: Number(row.pieces ?? 0),
    lignes: lignes.map((l) => ({
      id: l.id,
      compte: l.compte,
      tiers: l.tiers ?? '',
      libelle: l.libelle ?? '',
      debit: Number(l.debit),
      credit: Number(l.credit),
    })),
  };
}

export async function listEcritures(
  dossierId: string,
  exerciceId: string,
  filters: { statut?: string; journal?: string; from?: string; to?: string } = {}
): Promise<Row[]> {
  await ensureAccountingSchema();
  const db = sql();
  const rows = await db`SELECT e.id, e.dossier_id, e.exercice_id, e.journal_id, e.date_ecriture, e.libelle,
      e.reference, e.statut, e.numero, e.origine, e.valide_le, j.code AS journal_code,
      (SELECT count(*) FROM acc_pieces p WHERE p.ecriture_id = e.id) AS pieces
    FROM acc_ecritures e JOIN acc_journaux j ON j.id = e.journal_id
    WHERE e.dossier_id = ${dossierId} AND e.exercice_id = ${exerciceId}
      AND (${filters.statut ?? null}::text IS NULL OR e.statut = ${filters.statut ?? null})
      AND (${filters.journal ?? null}::text IS NULL OR j.code = ${filters.journal ?? null})
      AND (${filters.from ?? null}::date IS NULL OR e.date_ecriture >= ${filters.from ?? null}::date)
      AND (${filters.to ?? null}::date IS NULL OR e.date_ecriture <= ${filters.to ?? null}::date)
    ORDER BY e.date_ecriture DESC, j.code, e.numero DESC NULLS LAST, e.created_at DESC
    LIMIT 500`;
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const lignes = await db`SELECT id, ecriture_id, ordre, compte, tiers, libelle, debit, credit
    FROM acc_lignes
    WHERE ecriture_id IN (
      SELECT value::uuid FROM json_array_elements_text(${JSON.stringify(ids)}::json) AS t(value)
    )
    ORDER BY ordre`;
  const byEcriture = new Map<string, Row[]>();
  for (const ligne of lignes) {
    const list = byEcriture.get(ligne.ecriture_id) ?? [];
    list.push(ligne);
    byEcriture.set(ligne.ecriture_id, list);
  }
  return rows.map((row) => mapEcriture(row, byEcriture.get(row.id) ?? []));
}

export async function getEcriture(id: string, dossierId: string): Promise<Row | null> {
  await ensureAccountingSchema();
  const db = sql();
  const rows = await db`SELECT e.id, e.dossier_id, e.exercice_id, e.journal_id, e.date_ecriture, e.libelle,
      e.reference, e.statut, e.numero, e.origine, e.valide_le, j.code AS journal_code,
      (SELECT count(*) FROM acc_pieces p WHERE p.ecriture_id = e.id) AS pieces
    FROM acc_ecritures e JOIN acc_journaux j ON j.id = e.journal_id
    WHERE e.id = ${id} AND e.dossier_id = ${dossierId}`;
  if (!rows[0]) return null;
  const lignes = await db`SELECT id, ecriture_id, ordre, compte, tiers, libelle, debit, credit
    FROM acc_lignes WHERE ecriture_id = ${id} ORDER BY ordre`;
  return mapEcriture(rows[0], lignes);
}

async function journalId(dossierId: string, code: string): Promise<string | null> {
  const rows = await sql()`SELECT id FROM acc_journaux WHERE dossier_id = ${dossierId} AND code = ${code}`;
  return rows[0]?.id ?? null;
}

type LigneInput = { compte: string; tiers?: string; libelle?: string; debit?: number; credit?: number };

/** Lignes prêtes pour `json_to_recordset` (un seul paramètre JSON). */
function lignesJson(lignes: LigneInput[]) {
  return lignes.map((ligne, index) => ({
    ordre: index,
    compte: String(ligne.compte).trim(),
    tiers: ligne.tiers?.trim() || null,
    libelle: ligne.libelle?.trim() || null,
    debit: Number(ligne.debit ?? 0),
    credit: Number(ligne.credit ?? 0),
  }));
}

/**
 * Refuse une date qui tombe dans un mois verrouillé.
 *
 * Le trigger PostgreSQL applique la même règle ; ce contrôle-ci la rend
 * lisible côté application et donne le même message à l'écran.
 */
async function assertPeriodeOuverte(exerciceId: string, date: string): Promise<void> {
  const mois = String(date).slice(0, 7);
  const rows = await sql()`SELECT statut FROM acc_periodes
    WHERE exercice_id = ${exerciceId}::uuid AND mois = ${mois}`;
  if (rows[0]?.statut === 'ferme') {
    throw new Error(`PERIODE_FERMEE: la période ${mois} est verrouillée`);
  }
}

export async function createEcriture(
  userId: string,
  input: {
    dossierId: string;
    exerciceId: string;
    journalCode: string;
    date: string;
    libelle: string;
    reference?: string;
    origine?: string;
    lignes: LigneInput[];
  }
): Promise<Row> {
  await ensureAccountingSchema();
  const db = sql();
  const jid = await journalId(input.dossierId, input.journalCode);
  if (!jid) throw new Error('JOURNAL_INCONNU');
  await assertPeriodeOuverte(input.exerciceId, input.date);
  const lignes = JSON.stringify(lignesJson(input.lignes));
  const details = JSON.stringify({ journal: input.journalCode, date: input.date });
  // Une seule instruction : l'écriture, ses lignes et sa ligne d'audit sont
  // écrites ensemble, ou pas du tout. Un journal en échec annule l'écriture.
  const rows = await db`WITH ins AS (
      INSERT INTO acc_ecritures
        (dossier_id, exercice_id, journal_id, date_ecriture, libelle, reference, origine, created_by)
      VALUES (${input.dossierId}::uuid, ${input.exerciceId}::uuid, ${jid}::uuid, ${input.date}::date,
              ${input.libelle}, ${input.reference ?? null}, ${input.origine ?? 'manuel'}, ${userId}::uuid)
      RETURNING id, dossier_id
    ), ecriture_lignes AS (
      INSERT INTO acc_lignes (ecriture_id, ordre, compte, tiers, libelle, debit, credit)
      SELECT ins.id, v.ordre, v.compte, v.tiers, v.libelle, v.debit, v.credit
        FROM ins, json_to_recordset(${lignes}::json)
          AS v(ordre integer, compte text, tiers text, libelle text, debit numeric, credit numeric)
    ), journal AS (
      INSERT INTO acc_audit (dossier_id, user_id, action, entite, entite_id, details)
      SELECT ins.dossier_id, ${userId}::uuid, 'ecriture.create', 'acc_ecritures', ins.id::text, ${details}::jsonb
        FROM ins
    )
    SELECT id FROM ins`;
  const id = rows[0].id as string;
  return (await getEcriture(id, input.dossierId)) as Row;
}

export async function updateEcriture(
  userId: string,
  id: string,
  dossierId: string,
  input: {
    journalCode: string;
    date: string;
    libelle: string;
    reference?: string;
    lignes: LigneInput[];
  }
): Promise<Row> {
  await ensureAccountingSchema();
  const db = sql();
  const current = await getEcriture(id, dossierId);
  if (!current) throw new Error('INTROUVABLE');
  if (current.statut === 'validee') throw new Error('ECRITURE_VALIDEE_IMMUABLE');
  // Mois d'origine et mois d'arrivée : une écriture ne sort pas d'une période
  // verrouillée, et n'y entre pas non plus.
  await assertPeriodeOuverte(String(current.exerciceId), String(current.date));
  await assertPeriodeOuverte(String(current.exerciceId), input.date);
  const jid = await journalId(dossierId, input.journalCode);
  if (!jid) throw new Error('JOURNAL_INCONNU');
  const lignes = JSON.stringify(lignesJson(input.lignes));
  const details = JSON.stringify({ journal: input.journalCode, date: input.date });
  const rows = await db`WITH upd AS (
      UPDATE acc_ecritures
         SET journal_id = ${jid}::uuid, date_ecriture = ${input.date}::date, libelle = ${input.libelle},
             reference = ${input.reference ?? null}, updated_at = now()
       WHERE id = ${id}::uuid AND dossier_id = ${dossierId}::uuid AND statut = 'brouillon'
      RETURNING id, dossier_id
    ), anciennes_lignes AS (
      DELETE FROM acc_lignes WHERE ecriture_id IN (SELECT id FROM upd)
    ), ecriture_lignes AS (
      INSERT INTO acc_lignes (ecriture_id, ordre, compte, tiers, libelle, debit, credit)
      SELECT upd.id, v.ordre, v.compte, v.tiers, v.libelle, v.debit, v.credit
        FROM upd, json_to_recordset(${lignes}::json)
          AS v(ordre integer, compte text, tiers text, libelle text, debit numeric, credit numeric)
    ), journal AS (
      INSERT INTO acc_audit (dossier_id, user_id, action, entite, entite_id, details)
      SELECT upd.dossier_id, ${userId}::uuid, 'ecriture.update', 'acc_ecritures', upd.id::text, ${details}::jsonb
        FROM upd
    )
    SELECT id FROM upd`;
  if (!rows[0]) throw new Error('INTROUVABLE');
  return (await getEcriture(id, dossierId)) as Row;
}

export async function deleteEcriture(userId: string, id: string, dossierId: string): Promise<void> {
  await ensureAccountingSchema();
  const current = await getEcriture(id, dossierId);
  if (!current) throw new Error('INTROUVABLE');
  if (current.statut === 'validee') throw new Error('ECRITURE_VALIDEE_IMMUABLE');
  // Un mois verrouillé refuse aussi la suppression (décret 09-110, art. 13).
  await assertPeriodeOuverte(String(current.exerciceId), String(current.date));
  const details = JSON.stringify({ numero: current.numero });
  const rows = await sql()`WITH del AS (
      DELETE FROM acc_ecritures
       WHERE id = ${id}::uuid AND dossier_id = ${dossierId}::uuid AND statut = 'brouillon'
      RETURNING id, dossier_id
    ), journal AS (
      INSERT INTO acc_audit (dossier_id, user_id, action, entite, entite_id, details)
      SELECT del.dossier_id, ${userId}::uuid, 'ecriture.delete', 'acc_ecritures', del.id::text, ${details}::jsonb
        FROM del
    )
    SELECT id FROM del`;
  if (!rows[0]) throw new Error('INTROUVABLE');
}

/**
 * Validation : numéro attribué par la base, dans une seule instruction.
 *
 * Le numéro est MAX(numero)+1 pour ce journal et cet exercice, calculé dans la
 * même requête que la mise à jour ; l'index unique partiel
 * (journal_id, exercice_id, numero) rend un doublon impossible. En cas de
 * course entre deux validations, la seconde échoue en 23505 et on réessaie.
 */
export async function validateEcritureDb(userId: string, id: string, dossierId: string): Promise<Row> {
  await ensureAccountingSchema();
  const db = sql();
  const current = await getEcriture(id, dossierId);
  if (!current) throw new Error('INTROUVABLE');
  if (current.statut === 'validee') throw new Error('DEJA_VALIDEE');
  if (!current.pieces || Number(current.pieces) < 1) throw new Error('PIECE_MANQUANTE');

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const rows = await db`WITH upd AS (
          UPDATE acc_ecritures e
             SET statut = 'validee',
                 numero = (SELECT COALESCE(MAX(x.numero), 0) + 1 FROM acc_ecritures x
                            WHERE x.journal_id = e.journal_id AND x.exercice_id = e.exercice_id),
                 valide_le = now(), valide_par = ${userId}::uuid, updated_at = now()
           WHERE e.id = ${id}::uuid AND e.dossier_id = ${dossierId}::uuid AND e.statut = 'brouillon'
          RETURNING e.id, e.dossier_id, e.numero
        ), journal AS (
          INSERT INTO acc_audit (dossier_id, user_id, action, entite, entite_id, details)
          SELECT upd.dossier_id, ${userId}::uuid, 'ecriture.validate', 'acc_ecritures', upd.id::text,
                 jsonb_build_object('numero', upd.numero)
            FROM upd
        )
        SELECT numero FROM upd`;
      if (!rows[0]) throw new Error('NON_VALIDABLE');
      return (await getEcriture(id, dossierId)) as Row;
    } catch (error) {
      const message = String((error as Error)?.message ?? error);
      if (message.includes('23505') || /duplicate key/i.test(message)) continue;
      throw error;
    }
  }
  throw new Error('NUMEROTATION_CONFLIT');
}

/* -------------------------------------------------------------------- pièces */

export async function addPiece(
  userId: string,
  dossierId: string,
  ecritureId: string,
  file: { nomFichier: string; mimeType: string; taille: number; sha256: string; contenuBase64: string }
): Promise<Row> {
  await ensureAccountingSchema();
  const ecriture = await getEcriture(ecritureId, dossierId);
  if (!ecriture) throw new Error('INTROUVABLE');
  const details = JSON.stringify({ ecritureId });
  const rows = await sql()`WITH ins AS (
      INSERT INTO acc_pieces
        (dossier_id, ecriture_id, nom_fichier, mime_type, taille, sha256, contenu_base64, uploaded_by)
      VALUES (${dossierId}::uuid, ${ecritureId}::uuid, ${file.nomFichier}, ${file.mimeType}, ${file.taille},
              ${file.sha256}, ${file.contenuBase64}, ${userId}::uuid)
      RETURNING id, nom_fichier, mime_type, taille, sha256, uploaded_at
    ), journal AS (
      INSERT INTO acc_audit (dossier_id, user_id, action, entite, entite_id, details)
      SELECT ${dossierId}::uuid, ${userId}::uuid, 'piece.upload', 'acc_pieces', ins.id::text, ${details}::jsonb
        FROM ins
    )
    SELECT id, nom_fichier, mime_type, taille, sha256, uploaded_at FROM ins`;
  return rows[0];
}

export async function listPieces(ecritureId: string, dossierId: string): Promise<Row[]> {
  await ensureAccountingSchema();
  return sql()`SELECT id, nom_fichier, mime_type, taille, sha256, uploaded_at
              FROM acc_pieces WHERE ecriture_id = ${ecritureId} AND dossier_id = ${dossierId}
              ORDER BY uploaded_at`;
}

export async function getPiece(pieceId: string, dossierId: string): Promise<Row | null> {
  await ensureAccountingSchema();
  const rows = await sql()`SELECT id, nom_fichier, mime_type, taille, contenu_base64
    FROM acc_pieces WHERE id = ${pieceId} AND dossier_id = ${dossierId}`;
  return rows[0] ?? null;
}

/* -------------------------------------------------------------------- audit */

export async function audit(
  dossierId: string | null,
  userId: string | null,
  action: string,
  entite: string,
  entiteId: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  try {
    await sql()`INSERT INTO acc_audit (dossier_id, user_id, action, entite, entite_id, details)
      VALUES (${dossierId}::uuid, ${userId}::uuid, ${action}, ${entite}, ${entiteId}, ${JSON.stringify(details)}::jsonb)`;
  } catch (error) {
    // Le journal électronique est obligatoire (décret 09-110, art. 18) : une
    // opération sans sa ligne d'audit est une opération qui n'a pas eu lieu.
    // L'erreur remonte donc au lieu d'être ignorée.
    const message = String((error as Error)?.message ?? error);
    throw new Error(`JOURNAL_AUDIT_ECHEC: ${message}`);
  }
}

/* ------------------------------------------------------------------- exports */

/** Écritures validées (et brouillons si demandé) pour les états et exports. */
export async function ecrituresPourEtats(
  dossierId: string,
  exerciceId: string,
  options: { from?: string; to?: string; includeBrouillons?: boolean } = {}
): Promise<Row[]> {
  const all = await listEcritures(dossierId, exerciceId, {
    from: options.from,
    to: options.to,
  });
  return options.includeBrouillons ? all : all.filter((e) => e.statut === 'validee');
}

/** Sauvegarde complète d'un dossier (structure + écritures + pièces). */
export async function backupDossier(dossierId: string): Promise<Row> {
  await ensureAccountingSchema();
  const db = sql();
  const [dossiers, exercices, journaux, periodes, ecritures, lignes, pieces, plan] = await Promise.all([
    db`SELECT * FROM acc_dossiers WHERE id = ${dossierId}`,
    db`SELECT * FROM acc_exercices WHERE dossier_id = ${dossierId} ORDER BY date_debut`,
    db`SELECT * FROM acc_journaux WHERE dossier_id = ${dossierId} ORDER BY code`,
    db`SELECT p.* FROM acc_periodes p JOIN acc_exercices e ON e.id = p.exercice_id
       WHERE e.dossier_id = ${dossierId} ORDER BY p.mois`,
    db`SELECT * FROM acc_ecritures WHERE dossier_id = ${dossierId} ORDER BY date_ecriture, numero`,
    db`SELECT l.* FROM acc_lignes l JOIN acc_ecritures e ON e.id = l.ecriture_id
       WHERE e.dossier_id = ${dossierId} ORDER BY l.ecriture_id, l.ordre`,
    db`SELECT id, dossier_id, ecriture_id, nom_fichier, mime_type, taille, sha256, contenu_base64, uploaded_at
       FROM acc_pieces WHERE dossier_id = ${dossierId} ORDER BY uploaded_at`,
    db`SELECT code, libelle_fr, libelle_ar, classe, nature FROM acc_plan_comptable ORDER BY classe, code`,
  ]);
  return {
    version: SCHEMA_VERSION,
    genere_le: new Date().toISOString(),
    dossier: dossiers[0] ?? null,
    exercices,
    journaux,
    periodes,
    ecritures,
    lignes,
    pieces,
    plan_comptable: plan,
  };
}
