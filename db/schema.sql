CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  vendor TEXT NOT NULL,
  invoice_date DATE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('depense', 'revenu')),
  category TEXT NOT NULL,
  amount_ht NUMERIC(14,2) NOT NULL,
  tva_rate NUMERIC(5,2) NOT NULL,
  tva_amount NUMERIC(14,2) NOT NULL,
  amount_ttc NUMERIC(14,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'DZD',
  scf_rule_note_fr TEXT,
  scf_rule_note_ar TEXT,
  journal_entries JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.diagnostics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  balance_input JSONB NOT NULL,
  metrics JSONB NOT NULL,
  report_lang TEXT NOT NULL CHECK (report_lang IN ('fr', 'ar')),
  health_score INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sain', 'modere', 'critique')),
  ai_report JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_user_created ON public.invoices(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_diagnostics_user_created ON public.diagnostics(user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Comptabilité générale (écritures, journaux, grand livre)
-- ---------------------------------------------------------------------------
-- Ces tables sont créées par l'application elle-même au démarrage :
-- `src/lib/acc/schema.mjs` contient le DDL idempotent exécuté une fois par
-- version (suivie dans acc_migrations), et `src/lib/acc/store.ts` l'applique.
-- Ce fichier ne les redéfinit pas : il documente la structure pour psql.
--
--   acc_migrations      version du schéma appliquée
--   acc_plan_comptable  plan SCF (code, libellés FR/AR, classe, nature)
--   acc_dossiers        dossier comptable, rattaché à users
--   acc_exercices       exercice daté d'un dossier (statut ouvert/cloture)
--   acc_journaux        AC, VE, BQ, CA, OD — uniques par dossier
--   acc_periodes        verrouillage mensuel (mois 'YYYY-MM', statut ferme)
--   acc_ecritures       écriture (journal, date, libellé, statut, numéro)
--   acc_lignes          lignes (compte, tiers, débit, crédit)
--   acc_pieces          pièces justificatives stockées (base64 + sha256)
--   acc_audit           journal des opérations
--
-- Contraintes qui portent les règles comptables :
--   acc_ecritures_numero   index unique partiel (journal_id, exercice_id, numero)
--                          -> un numéro ne peut pas être attribué deux fois
--   acc_ecritures_periode  trigger BEFORE INSERT/UPDATE : refuse une écriture
--                          dont le mois est verrouillé dans acc_periodes
--   acc_ecritures_figee    trigger BEFORE UPDATE/DELETE : une écriture validée
--                          ne peut plus être modifiée ni supprimée
--   acc_lignes_figees      trigger BEFORE INSERT/UPDATE/DELETE : les lignes
--                          d'une écriture validée sont figées
--
-- Pour voir l'état appliqué :  SELECT * FROM acc_migrations;
