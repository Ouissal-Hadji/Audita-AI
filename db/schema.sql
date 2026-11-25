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
