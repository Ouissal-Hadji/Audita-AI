/**
 * Schéma comptable d'Audita — DDL idempotent.
 *
 * L'application n'a pas de script de migration à lancer à la main : ces
 * instructions sont exécutées au démarrage (une fois par processus), dans
 * l'ordre, et sont toutes rejouables sans perte de données :
 *   - CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS
 *   - CREATE OR REPLACE FUNCTION, DROP TRIGGER IF EXISTS puis CREATE TRIGGER
 *   - ALTER TABLE ... ADD COLUMN IF NOT EXISTS pour les évolutions de colonnes
 *
 * Rien ici ne supprime ni ne vide une table existante. La version appliquée
 * est enregistrée dans acc_migrations : un déploiement qui a déjà le bon
 * numéro ne rejoue pas le DDL.
 *
 * Le pilote Neon (HTTP) n'accepte qu'une instruction par requête : chaque
 * entrée du tableau est donc une instruction SQL complète.
 */

export const SCHEMA_VERSION = 3;

/** Tables créées par ce module (utile aux tests et à l'écran « à propos »). */
export const SCHEMA_TABLES = [
  'acc_migrations',
  'acc_plan_comptable',
  'acc_dossiers',
  'acc_exercices',
  'acc_journaux',
  'acc_periodes',
  'acc_ecritures',
  'acc_lignes',
  'acc_pieces',
  'acc_audit',
];

export const DDL = [
  // --- suivi des migrations -------------------------------------------------
  `CREATE TABLE IF NOT EXISTS acc_migrations (
     version integer PRIMARY KEY,
     applied_at timestamptz NOT NULL DEFAULT now()
   )`,

  // --- plan comptable SCF (référentiel global, partagé) ---------------------
  `CREATE TABLE IF NOT EXISTS acc_plan_comptable (
     code text PRIMARY KEY,
     libelle_fr text NOT NULL,
     libelle_ar text NOT NULL DEFAULT '',
     classe smallint NOT NULL,
     nature text NOT NULL
   )`,

  // --- dossier (entité comptable) ------------------------------------------
  `CREATE TABLE IF NOT EXISTS acc_dossiers (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     raison_sociale text NOT NULL,
     nif text,
     adresse text,
     devise text NOT NULL DEFAULT 'DZD',
     regime_tva text NOT NULL DEFAULT 'reel',
     created_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS acc_dossiers_user ON acc_dossiers (user_id)`,

  // --- exercice (année fiscale) --------------------------------------------
  `CREATE TABLE IF NOT EXISTS acc_exercices (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     dossier_id uuid NOT NULL REFERENCES acc_dossiers(id) ON DELETE CASCADE,
     libelle text NOT NULL,
     date_debut date NOT NULL,
     date_fin date NOT NULL,
     statut text NOT NULL DEFAULT 'ouvert' CHECK (statut IN ('ouvert', 'cloture')),
     created_at timestamptz NOT NULL DEFAULT now(),
     CHECK (date_fin > date_debut)
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS acc_exercices_unique ON acc_exercices (dossier_id, date_debut)`,

  // --- journaux -------------------------------------------------------------
  `CREATE TABLE IF NOT EXISTS acc_journaux (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     dossier_id uuid NOT NULL REFERENCES acc_dossiers(id) ON DELETE CASCADE,
     code text NOT NULL,
     libelle_fr text NOT NULL,
     libelle_ar text NOT NULL DEFAULT '',
     type text NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS acc_journaux_code ON acc_journaux (dossier_id, code)`,

  // --- périodes (verrouillage mensuel) -------------------------------------
  `CREATE TABLE IF NOT EXISTS acc_periodes (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     exercice_id uuid NOT NULL REFERENCES acc_exercices(id) ON DELETE CASCADE,
     mois text NOT NULL,
     statut text NOT NULL DEFAULT 'ferme' CHECK (statut IN ('ouvert', 'ferme')),
     ferme_le timestamptz,
     ferme_par uuid,
     CHECK (mois ~ '^[0-9]{4}-[0-9]{2}$')
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS acc_periodes_unique ON acc_periodes (exercice_id, mois)`,

  // --- écritures ------------------------------------------------------------
  `CREATE TABLE IF NOT EXISTS acc_ecritures (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     dossier_id uuid NOT NULL REFERENCES acc_dossiers(id) ON DELETE CASCADE,
     exercice_id uuid NOT NULL REFERENCES acc_exercices(id) ON DELETE CASCADE,
     journal_id uuid NOT NULL REFERENCES acc_journaux(id) ON DELETE RESTRICT,
     date_ecriture date NOT NULL,
     libelle text NOT NULL,
     reference text,
     statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'validee')),
     numero integer,
     origine text NOT NULL DEFAULT 'manuel' CHECK (origine IN ('manuel', 'ia')),
     valide_le timestamptz,
     valide_par uuid,
     created_by uuid,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now(),
     CHECK (numero IS NULL OR numero > 0)
   )`,
  `CREATE INDEX IF NOT EXISTS acc_ecritures_scope ON acc_ecritures (dossier_id, exercice_id, date_ecriture)`,
  `CREATE INDEX IF NOT EXISTS acc_ecritures_statut ON acc_ecritures (dossier_id, statut)`,
  // Numérotation continue par journal et par exercice : la base refuse un doublon.
  `CREATE UNIQUE INDEX IF NOT EXISTS acc_ecritures_numero ON acc_ecritures (journal_id, exercice_id, numero) WHERE numero IS NOT NULL`,

  // --- lignes d'écriture ----------------------------------------------------
  `CREATE TABLE IF NOT EXISTS acc_lignes (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ecriture_id uuid NOT NULL REFERENCES acc_ecritures(id) ON DELETE CASCADE,
     ordre integer NOT NULL DEFAULT 0,
     compte text NOT NULL,
     tiers text,
     libelle text,
     debit numeric(16, 2) NOT NULL DEFAULT 0,
     credit numeric(16, 2) NOT NULL DEFAULT 0,
     CHECK (debit >= 0 AND credit >= 0),
     CHECK (NOT (debit > 0 AND credit > 0))
   )`,
  `CREATE INDEX IF NOT EXISTS acc_lignes_ecriture ON acc_lignes (ecriture_id, ordre)`,
  `CREATE INDEX IF NOT EXISTS acc_lignes_compte ON acc_lignes (compte)`,
  `CREATE INDEX IF NOT EXISTS acc_lignes_tiers ON acc_lignes (compte, tiers)`,

  // --- pièces justificatives (le fichier est stocké, pas seulement lié) -----
  `CREATE TABLE IF NOT EXISTS acc_pieces (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     dossier_id uuid NOT NULL REFERENCES acc_dossiers(id) ON DELETE CASCADE,
     ecriture_id uuid REFERENCES acc_ecritures(id) ON DELETE CASCADE,
     nom_fichier text NOT NULL,
     mime_type text NOT NULL,
     taille integer NOT NULL,
     sha256 text NOT NULL,
     contenu_base64 text NOT NULL,
     uploaded_at timestamptz NOT NULL DEFAULT now(),
     uploaded_by uuid
   )`,
  `CREATE INDEX IF NOT EXISTS acc_pieces_ecriture ON acc_pieces (ecriture_id)`,

  // --- journal d'audit ------------------------------------------------------
  `CREATE TABLE IF NOT EXISTS acc_audit (
     id bigserial PRIMARY KEY,
     dossier_id uuid,
     user_id uuid,
     action text NOT NULL,
     entite text NOT NULL,
     entite_id text,
     details jsonb NOT NULL DEFAULT '{}'::jsonb,
     at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS acc_audit_dossier ON acc_audit (dossier_id, at DESC)`,

  // --- garde-fou : aucune écriture dans une période verrouillée -------------
  `CREATE OR REPLACE FUNCTION acc_check_periode() RETURNS trigger AS $$
   DECLARE
     etat text;
     v_mois text;
   BEGIN
     -- Mois d'arrivée : on ne crée ni ne déplace une écriture dans un mois fermé.
     IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
       v_mois := to_char(NEW.date_ecriture, 'YYYY-MM');
       SELECT p.statut INTO etat
         FROM acc_periodes p
        WHERE p.exercice_id = NEW.exercice_id
          AND p.mois = v_mois;
       IF etat = 'ferme' THEN
         RAISE EXCEPTION 'PERIODE_FERMEE: la période % est verrouillée', v_mois;
       END IF;
     END IF;

     -- Mois d'origine : on ne modifie ni ne supprime une écriture d'un mois fermé,
     -- et une écriture ne peut pas en sortir.
     IF TG_OP = 'UPDATE' OR TG_OP = 'DELETE' THEN
       v_mois := to_char(OLD.date_ecriture, 'YYYY-MM');
       SELECT p.statut INTO etat
         FROM acc_periodes p
        WHERE p.exercice_id = OLD.exercice_id
          AND p.mois = v_mois;
       IF etat = 'ferme' THEN
         RAISE EXCEPTION 'PERIODE_FERMEE: la période % est verrouillée', v_mois;
       END IF;
     END IF;

     IF TG_OP = 'DELETE' THEN
       RETURN OLD;
     END IF;
     RETURN NEW;
   END;
   $$ LANGUAGE plpgsql`,
  `DROP TRIGGER IF EXISTS acc_ecritures_periode ON acc_ecritures`,
  `CREATE TRIGGER acc_ecritures_periode
     BEFORE INSERT OR UPDATE OR DELETE ON acc_ecritures
     FOR EACH ROW EXECUTE FUNCTION acc_check_periode()`,

  // --- garde-fou : une écriture validée est figée ---------------------------
  `CREATE OR REPLACE FUNCTION acc_check_ecriture_figee() RETURNS trigger AS $$
   BEGIN
     IF TG_OP = 'DELETE' THEN
       IF OLD.statut = 'validee' THEN
         RAISE EXCEPTION 'ECRITURE_VALIDEE_IMMUABLE: une écriture validée ne peut pas être supprimée';
       END IF;
       RETURN OLD;
     END IF;
     IF OLD.statut = 'validee' AND (
          NEW.date_ecriture IS DISTINCT FROM OLD.date_ecriture
       OR NEW.journal_id IS DISTINCT FROM OLD.journal_id
       OR NEW.libelle IS DISTINCT FROM OLD.libelle
       OR NEW.numero IS DISTINCT FROM OLD.numero
       OR NEW.exercice_id IS DISTINCT FROM OLD.exercice_id
       OR NEW.statut IS DISTINCT FROM OLD.statut
     ) THEN
       RAISE EXCEPTION 'ECRITURE_VALIDEE_IMMUABLE: une écriture validée ne peut plus être modifiée';
     END IF;
     RETURN NEW;
   END;
   $$ LANGUAGE plpgsql`,
  `DROP TRIGGER IF EXISTS acc_ecritures_figee ON acc_ecritures`,
  `CREATE TRIGGER acc_ecritures_figee
     BEFORE UPDATE OR DELETE ON acc_ecritures
     FOR EACH ROW EXECUTE FUNCTION acc_check_ecriture_figee()`,

  // --- garde-fou : les lignes d'une écriture validée sont figées ------------
  `CREATE OR REPLACE FUNCTION acc_check_ligne_figee() RETURNS trigger AS $$
   DECLARE
     etat text;
   BEGIN
     SELECT e.statut INTO etat
       FROM acc_ecritures e
      WHERE e.id = COALESCE(NEW.ecriture_id, OLD.ecriture_id);
     IF etat = 'validee' THEN
       RAISE EXCEPTION 'ECRITURE_VALIDEE_IMMUABLE: les lignes d''une écriture validée sont figées';
     END IF;
     RETURN COALESCE(NEW, OLD);
   END;
   $$ LANGUAGE plpgsql`,
  `DROP TRIGGER IF EXISTS acc_lignes_figees ON acc_lignes`,
  `CREATE TRIGGER acc_lignes_figees
     BEFORE INSERT OR UPDATE OR DELETE ON acc_lignes
     FOR EACH ROW EXECUTE FUNCTION acc_check_ligne_figee()`,

  // --- journal d'audit : immuable en base, pas seulement à l'écran ----------
  // Le décret exécutif 09-110 (article 18) exige un journal électronique que
  // l'on ne peut ni réécrire ni effacer. Un refus uniquement applicatif ne
  // protège pas la base : ces triggers refusent UPDATE, DELETE et TRUNCATE.
  `CREATE OR REPLACE FUNCTION acc_check_audit_immuable() RETURNS trigger AS $$
   BEGIN
     RAISE EXCEPTION 'JOURNAL_AUDIT_IMMUABLE: une ligne du journal d''audit ne peut être ni modifiée ni supprimée';
   END;
   $$ LANGUAGE plpgsql`,
  `DROP TRIGGER IF EXISTS acc_audit_immuable ON acc_audit`,
  `CREATE TRIGGER acc_audit_immuable
     BEFORE UPDATE OR DELETE ON acc_audit
     FOR EACH ROW EXECUTE FUNCTION acc_check_audit_immuable()`,
  `DROP TRIGGER IF EXISTS acc_audit_immuable_vide ON acc_audit`,
  `CREATE TRIGGER acc_audit_immuable_vide
     BEFORE TRUNCATE ON acc_audit
     FOR EACH STATEMENT EXECUTE FUNCTION acc_check_audit_immuable()`,
];

/**
 * Vérifie qu'une liste de DDL est bien non destructive et rejouable.
 * Utilisé par les tests : aucune instruction ne doit supprimer une table
 * ni une colonne, et chaque création doit être conditionnelle.
 */
export function auditDdl(statements = DDL) {
  const problems = [];
  for (const sql of statements) {
    const text = String(sql).replace(/\s+/g, ' ').trim();
    if (/^\s*DROP\s+TABLE/i.test(text)) problems.push('DROP TABLE interdit : ' + text.slice(0, 60));
    if (/^\s*DROP\s+COLUMN/i.test(text)) problems.push('DROP COLUMN interdit : ' + text.slice(0, 60));
    if (/^\s*TRUNCATE/i.test(text)) problems.push('TRUNCATE interdit : ' + text.slice(0, 60));
    if (/^\s*CREATE\s+TABLE/i.test(text) && !/IF NOT EXISTS/i.test(text)) {
      problems.push('CREATE TABLE sans IF NOT EXISTS : ' + text.slice(0, 60));
    }
    if (/^\s*CREATE\s+(UNIQUE\s+)?INDEX/i.test(text) && !/IF NOT EXISTS/i.test(text)) {
      problems.push('CREATE INDEX sans IF NOT EXISTS : ' + text.slice(0, 60));
    }
    if (/^\s*ALTER\s+TABLE/i.test(text) && !/IF NOT EXISTS|IF EXISTS/i.test(text)) {
      problems.push('ALTER TABLE non gardé : ' + text.slice(0, 60));
    }
  }
  return problems;
}
