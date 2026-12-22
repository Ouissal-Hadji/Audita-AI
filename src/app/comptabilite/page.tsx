'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  History,
  Landmark,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  Scale,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { accText, actionLabel, moisLabel } from '@/lib/acc/i18n';
import { formatDZD } from '@/lib/scfValidator';

type Tab = 'saisie' | 'grand-livre' | 'balance' | 'auxiliaire' | 'tva' | 'periodes' | 'historique' | 'export';

interface Ligne {
  id?: string;
  compte: string;
  tiers: string;
  libelle: string;
  debit: number;
  credit: number;
}

interface Ecriture {
  id: string;
  date: string;
  journalCode: string;
  numero: number | null;
  libelle: string;
  reference: string | null;
  statut: 'brouillon' | 'validee';
  origine: 'manuel' | 'ia';
  pieces: number;
  lignes: Ligne[];
}

interface Etat {
  dossiers: Array<{ id: string; raison_sociale: string; nif: string | null }>;
  dossier: { id: string; raison_sociale: string; nif: string | null } | null;
  exercices: Array<{ id: string; libelle: string; date_debut: string; date_fin: string; statut: string }>;
  exercice: { id: string; libelle: string; date_debut: string; date_fin: string; statut: string } | null;
  journaux: Array<{ id: string; code: string; libelle_fr: string; libelle_ar: string }>;
  periodes: Array<{ mois: string; statut: string }>;
  plan: { comptes: number; classes: number[] };
}

interface HistoriqueLigne {
  id: number;
  action: string;
  entite: string;
  entite_id: string | null;
  details: Record<string, unknown>;
  at: string;
  utilisateur: string | null;
}

interface RapportMouvement {
  date: string;
  libelle: string;
  reference: string | null;
  journalCode: string;
  numero: number | null;
  tiers: string | null;
  debit: number;
  credit: number;
  solde: number;
}

interface RapportTiers {
  tiers: string;
  debit: number;
  credit: number;
  solde: number;
}

interface RapportCompte {
  compte: string;
  libelle: string;
  classe: number;
  debit: number;
  credit: number;
  solde: number;
  soldeDebit: number;
  soldeCredit: number;
  nonAffecte: number;
  ecart: number;
  equilibre: boolean;
  sommeTiers: number;
  mouvements: RapportMouvement[];
  tiers: RapportTiers[];
}

interface RapportG50 {
  chiffreAffaires: number;
  tvaCollectee: number;
  tvaDeductible: number;
  tvaNette: number;
}

interface Rapport {
  comptes: RapportCompte[];
  lignes: RapportCompte[];
  totaux: { debit: number; credit: number; soldeDebit: number; soldeCredit: number };
  equilibre: boolean;
  ecart: number;
  collectee: number;
  deductible: number;
  deductibleImmo: number;
  aPayer: number;
  credit: number;
  g50: RapportG50;
}

interface Proposition {
  journalCode: string;
  libelle: string;
  date: string;
  tiers: string;
  lignes: Ligne[];
  montantHT: number;
  tva: number;
  controle: { ok: boolean; errors: Array<{ code: string; message: string }> };
}

const emptyLigne = (): Ligne => ({ compte: '', tiers: '', libelle: '', debit: 0, credit: 0 });
const today = () => new Date().toISOString().slice(0, 10);

const HISTORIQUE_ACTIONS = [
  'dossier.create',
  'exercice.create',
  'ecriture.create',
  'ecriture.update',
  'ecriture.validate',
  'ecriture.delete',
  'piece.upload',
  'periode.ferme',
  'periode.ouvert',
  'export.csv',
  'export.backup',
];

/** Résumé lisible des détails techniques d'une ligne d'audit. */
function resumeDetails(details: Record<string, unknown> | null | undefined): string {
  if (!details) return '—';
  const parts: string[] = [];
  const libelle = details.libelle ?? details.raisonSociale;
  if (libelle) parts.push(String(libelle));
  if (details.journal) parts.push(String(details.journal));
  if (details.numero) parts.push(`n° ${String(details.numero)}`);
  if (details.mois) parts.push(String(details.mois));
  if (details.statut) parts.push(String(details.statut));
  return parts.length > 0 ? parts.join(' · ') : '—';
}

export default function ComptabilitePage() {
  const { lang } = useLanguage();
  const txt = accText(lang);
  const isAr = lang === 'ar';

  const [state, setState] = useState<Etat | null>(null);
  const [tab, setTab] = useState<Tab>('saisie');
  const [ecritures, setEcritures] = useState<Ecriture[]>([]);
  const [rapport, setRapport] = useState<Rapport | null>(null);
  const [historique, setHistorique] = useState<HistoriqueLigne[]>([]);
  const [histoFiltres, setHistoFiltres] = useState({ from: '', to: '', action: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'ko'; text: string } | null>(null);

  const [dossierForm, setDossierForm] = useState({ raisonSociale: '', nif: '', adresse: '' });
  const [exerciceForm, setExerciceForm] = useState({
    libelle: `Exercice ${new Date().getFullYear()}`,
    dateDebut: `${new Date().getFullYear()}-01-01`,
    dateFin: `${new Date().getFullYear()}-12-31`,
  });

  const [form, setForm] = useState({
    journalCode: 'VE',
    date: today(),
    libelle: '',
    reference: '',
    lignes: [
      { ...emptyLigne(), compte: '411' },
      { ...emptyLigne(), compte: '701' },
    ] as Ligne[],
  });

  const [proposition, setProposition] = useState<Proposition | null>(null);
  const [propositionForm, setPropositionForm] = useState({
    type: 'achat',
    tiers: '',
    montantHT: 100000,
    tauxTva: 19,
    date: today(),
    libelle: '',
  });
  const [filtres, setFiltres] = useState({ from: '', to: '', compte: '' });

  const dossierId = state?.dossier?.id ?? '';
  const exerciceId = state?.exercice?.id ?? '';

  const call = useCallback(async (path: string, init?: RequestInit) => {
    const response = await fetch(path, init);
    const isJson = (response.headers.get('content-type') ?? '').includes('application/json');
    const body = isJson ? await response.json() : null;
    if (!response.ok) {
      const detail = body?.errors?.[0]?.messageFr ?? body?.message ?? `HTTP ${response.status}`;
      throw new Error(detail);
    }
    return body;
  }, []);

  const loadState = useCallback(async () => {
    try {
      const data = await call('/api/acc/state');
      setState(data);
      if (data.exercice) {
        setForm((prev) => ({
          ...prev,
          date:
            prev.date >= data.exercice.date_debut && prev.date <= data.exercice.date_fin
              ? prev.date
              : data.exercice.date_debut,
        }));
      }
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    }
  }, [call]);

  const loadEcritures = useCallback(async () => {
    if (!dossierId || !exerciceId) return;
    try {
      const data = await call(`/api/acc/ecritures?dossierId=${dossierId}&exerciceId=${exerciceId}`);
      setEcritures(data.ecritures ?? []);
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    }
  }, [call, dossierId, exerciceId]);

  const loadRapport = useCallback(
    async (view: string) => {
      if (!dossierId || !exerciceId) return;
      const params = new URLSearchParams({ dossierId, exerciceId });
      if (filtres.from) params.set('from', filtres.from);
      if (filtres.to) params.set('to', filtres.to);
      if (view === 'grand-livre' && filtres.compte) params.set('compte', filtres.compte);
      try {
        const data = await call(`/api/acc/${view}?${params.toString()}`);
        setRapport(data);
      } catch (error) {
        setMessage({ type: 'ko', text: (error as Error).message });
      }
    },
    [call, dossierId, exerciceId, filtres]
  );

  useEffect(() => {
    void loadState();
  }, [loadState]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 8000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const loadHistorique = useCallback(async () => {
    if (!dossierId) return;
    try {
      const params = new URLSearchParams({ dossierId });
      if (histoFiltres.from) params.set('from', histoFiltres.from);
      if (histoFiltres.to) params.set('to', histoFiltres.to);
      if (histoFiltres.action) params.set('action', histoFiltres.action);
      const data = await call(`/api/acc/historique?${params.toString()}`);
      setHistorique(data.historique ?? []);
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    }
  }, [call, dossierId, histoFiltres]);

  useEffect(() => {
    if (!dossierId || !exerciceId) return;
    if (tab === 'saisie') void loadEcritures();
    else if (tab === 'periodes' || tab === 'export') void loadState();
    else if (tab === 'historique') void loadHistorique();
    else void loadRapport(tab);
  }, [tab, dossierId, exerciceId, loadEcritures, loadHistorique, loadRapport, loadState]);

  const totaux = useMemo(() => {
    const debit = form.lignes.reduce((acc, l) => acc + Number(l.debit || 0), 0);
    const credit = form.lignes.reduce((acc, l) => acc + Number(l.credit || 0), 0);
    return { debit, credit, ecart: Math.round((debit - credit) * 100) / 100 };
  }, [form.lignes]);

  const updateLigne = (index: number, patch: Partial<Ligne>) => {
    setForm((prev) => ({
      ...prev,
      lignes: prev.lignes.map((ligne, i) => (i === index ? { ...ligne, ...patch } : ligne)),
    }));
  };

  const submitDossier = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await call('/api/acc/dossier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dossierForm),
      });
      setDossierForm({ raisonSociale: '', nif: '', adresse: '' });
      await loadState();
      setMessage({ type: 'ok', text: txt.createDossier });
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const submitExercice = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await call('/api/acc/exercice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...exerciceForm, dossierId }),
      });
      await loadState();
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const submitEcriture = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const lignes = form.lignes.filter(
        (ligne) => ligne.compte.trim() !== '' || Number(ligne.debit) > 0 || Number(ligne.credit) > 0
      );
      const data = await call('/api/acc/ecriture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, lignes, dossierId, exerciceId }),
      });
      setForm((prev) => ({ ...prev, libelle: '', reference: '', lignes: [{ ...emptyLigne(), compte: '411' }, { ...emptyLigne(), compte: '701' }] }));
      await loadEcritures();
      setMessage({
        type: 'ok',
        text: `${txt.draft} ${data.ecriture.journalCode} · ${formatDZD(data.totaux.debit, lang)}`,
      });
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const validateEcriture = async (ecriture: Ecriture) => {
    setBusy(true);
    setMessage(null);
    try {
      const data = await call('/api/acc/ecriture-validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ecriture.id, dossierId }),
      });
      await loadEcritures();
      setMessage({ type: 'ok', text: `${txt.numero} ${data.ecriture.journalCode}-${data.ecriture.numero}` });
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const removeEcriture = async (ecriture: Ecriture) => {
    setBusy(true);
    try {
      await call('/api/acc/ecriture-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ecriture.id, dossierId }),
      });
      await loadEcritures();
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const uploadPiece = async (ecriture: Ecriture, file: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append('dossierId', dossierId);
      body.append('ecritureId', ecriture.id);
      body.append('file', file);
      const response = await fetch('/api/acc/piece', { method: 'POST', body });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.message ?? 'HTTP ' + response.status);
      await loadEcritures();
      setMessage({ type: 'ok', text: `${txt.piece} : ${data.piece.nom_fichier}` });
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const propose = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const data = await call('/api/acc/propose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...propositionForm, dossierId, exerciceId }),
      });
      setProposition(data.proposition);
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const acceptProposition = async () => {
    if (!proposition) return;
    setBusy(true);
    try {
      await call('/api/acc/ecriture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dossierId,
          exerciceId,
          journalCode: proposition.journalCode,
          date: proposition.date,
          libelle: proposition.libelle,
          origine: 'ia',
          lignes: proposition.lignes,
        }),
      });
      setProposition(null);
      await loadEcritures();
      setMessage({ type: 'ok', text: txt.draft });
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const togglePeriode = async (mois: string, statut: string) => {
    setBusy(true);
    try {
      await call('/api/acc/periode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dossierId, exerciceId, mois, statut: statut === 'ferme' ? 'ouvert' : 'ferme' }),
      });
      await loadState();
      setMessage({ type: 'ok', text: `${moisLabel(mois, lang)} · ${statut === 'ferme' ? txt.open : txt.closed}` });
    } catch (error) {
      setMessage({ type: 'ko', text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const card = 'rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900';
  const label = 'block text-sm font-semibold text-slate-600 dark:text-slate-300';
  const input =
    'mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50';
  const btn =
    'inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50';
  const btnGhost =
    'inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800';
  const th = 'px-3 py-2 text-start text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400';
  const td = 'px-3 py-2 text-sm text-slate-800 dark:text-slate-200';

  if (!state) {
    return <div className="p-8 text-slate-500">{txt.loading}</div>;
  }

  const rapportVide =
    tab === 'grand-livre'
      ? (rapport?.comptes ?? []).length === 0
      : tab === 'balance'
        ? (rapport?.lignes ?? []).length === 0
        : tab === 'auxiliaire'
          ? (rapport?.comptes ?? []).length === 0
          : false;

  const etatVide = (
    <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-400">
      {txt.emptyReport}
    </div>
  );

  const moisDeExercice = (() => {
    if (!state.exercice) return [];
    const months: string[] = [];
    const [sy, sm] = state.exercice.date_debut.split('-').map(Number);
    const [ey, em] = state.exercice.date_fin.split('-').map(Number);
    let year = sy;
    let month = sm;
    while (year < ey || (year === ey && month <= em)) {
      months.push(`${year}-${String(month).padStart(2, '0')}`);
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    return months;
  })();

  return (
    <div className="space-y-6" dir={isAr ? 'rtl' : 'ltr'}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">{txt.title}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{txt.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 font-semibold text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300">
            {txt.planComptable} · {state.plan.comptes} {txt.comptes}
          </span>
          {state.dossier ? (
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {state.dossier.raison_sociale}
            </span>
          ) : null}
          {state.exercice ? (
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {state.exercice.libelle}
            </span>
          ) : null}
        </div>
      </header>

      {message ? (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold ${
            message.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
          }`}
        >
          <span>{message.text}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            aria-label={txt.dismiss}
            className="shrink-0 rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {!state.dossier ? (
        <section className={card}>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{txt.createDossier}</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{txt.noDossier}</p>
          <form onSubmit={submitDossier} className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className={label}>{txt.raisonSociale}</label>
              <input
                className={input}
                value={dossierForm.raisonSociale}
                onChange={(e) => setDossierForm({ ...dossierForm, raisonSociale: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={label}>{txt.nif}</label>
              <input
                className={input}
                value={dossierForm.nif}
                onChange={(e) => setDossierForm({ ...dossierForm, nif: e.target.value })}
              />
            </div>
            <div>
              <label className={label}>{txt.adresse}</label>
              <input
                className={input}
                value={dossierForm.adresse}
                onChange={(e) => setDossierForm({ ...dossierForm, adresse: e.target.value })}
              />
            </div>
            <div className="sm:col-span-3">
              <button className={btn} type="submit" disabled={busy}>
                <Plus className="h-4 w-4" /> {txt.createDossier}
              </button>
            </div>
          </form>
        </section>
      ) : !state.exercice ? (
        <section className={card}>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{txt.createExercice}</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{txt.noExercice}</p>
          <form onSubmit={submitExercice} className="mt-4 grid gap-3 sm:grid-cols-4">
            <div>
              <label className={label}>{txt.libelleExercice}</label>
              <input
                className={input}
                value={exerciceForm.libelle}
                onChange={(e) => setExerciceForm({ ...exerciceForm, libelle: e.target.value })}
              />
            </div>
            <div>
              <label className={label}>{txt.dateDebut}</label>
              <input
                type="date"
                className={input}
                value={exerciceForm.dateDebut}
                onChange={(e) => setExerciceForm({ ...exerciceForm, dateDebut: e.target.value })}
              />
            </div>
            <div>
              <label className={label}>{txt.dateFin}</label>
              <input
                type="date"
                className={input}
                value={exerciceForm.dateFin}
                onChange={(e) => setExerciceForm({ ...exerciceForm, dateFin: e.target.value })}
              />
            </div>
            <div className="flex items-end">
              <button className={btn} type="submit" disabled={busy}>
                <Plus className="h-4 w-4" /> {txt.createExercice}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <>
          <nav className="flex flex-nowrap gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                ['saisie', txt.tabs.saisie, FileText],
                ['grand-livre', txt.tabs.grandLivre, BookOpen],
                ['balance', txt.tabs.balance, Scale],
                ['auxiliaire', txt.tabs.auxiliaire, Landmark],
                ['tva', txt.tabs.tva, CheckCircle2],
                ['periodes', txt.tabs.periodes, Lock],
                ['historique', txt.tabs.historique, History],
                ['export', txt.tabs.export, Download],
              ] as Array<[Tab, string, React.ComponentType<{ className?: string }>]>
            ).map(([id, libelle, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setRapport(null);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold transition-colors ${
                  tab === id
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" /> {libelle}
              </button>
            ))}
          </nav>

          {tab === 'saisie' ? (
            <div className="grid gap-6 xl:grid-cols-12">
              <section className={`${card} xl:col-span-7`}>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{txt.newEcriture}</h2>
                <form onSubmit={submitEcriture} className="mt-4 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div>
                      <label className={label}>{txt.journal}</label>
                      <select
                        className={input}
                        value={form.journalCode}
                        onChange={(e) => setForm({ ...form, journalCode: e.target.value })}
                      >
                        {state.journaux.map((j) => (
                          <option key={j.code} value={j.code}>
                            {j.code} · {isAr ? j.libelle_ar || j.libelle_fr : j.libelle_fr}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={label}>{txt.date}</label>
                      <input
                        type="date"
                        className={input}
                        value={form.date}
                        min={state.exercice.date_debut}
                        max={state.exercice.date_fin}
                        onChange={(e) => setForm({ ...form, date: e.target.value })}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={label}>{txt.libelle}</label>
                      <input
                        className={input}
                        value={form.libelle}
                        onChange={(e) => setForm({ ...form, libelle: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className={label}>{txt.reference}</label>
                    <input
                      className={input}
                      value={form.reference}
                      onChange={(e) => setForm({ ...form, reference: e.target.value })}
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="grid grid-cols-[84px_minmax(0,1fr)_104px_104px_36px] items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                      <span>{txt.compte}</span>
                      <span>{txt.tiers}</span>
                      <span className="text-end">{txt.debit}</span>
                      <span className="text-end">{txt.credit}</span>
                      <span />
                    </div>
                    {form.lignes.map((ligne, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-[84px_minmax(0,1fr)_104px_104px_36px] items-center gap-2 border-b border-slate-100 px-3 py-1.5 last:border-0 dark:border-slate-800"
                      >
                        <input
                          className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-center font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                          value={ligne.compte}
                          onChange={(e) => updateLigne(index, { compte: e.target.value })}
                          placeholder="411"
                          aria-label={txt.compte}
                        />
                        <input
                          className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                          value={ligne.tiers}
                          onChange={(e) => updateLigne(index, { tiers: e.target.value })}
                          placeholder={txt.tiers}
                          aria-label={txt.tiers}
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-end text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                          value={ligne.debit || ''}
                          onChange={(e) => updateLigne(index, { debit: Number(e.target.value), credit: 0 })}
                          aria-label={txt.debit}
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-end text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                          value={ligne.credit || ''}
                          onChange={(e) => updateLigne(index, { credit: Number(e.target.value), debit: 0 })}
                          aria-label={txt.credit}
                        />
                        <button
                          type="button"
                          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, lignes: prev.lignes.filter((_, i) => i !== index) }))
                          }
                          aria-label={txt.removeLine}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    <div className="grid grid-cols-[84px_minmax(0,1fr)_104px_104px_36px] items-center gap-2 bg-slate-50 px-3 py-2 dark:bg-slate-950/60">
                      <span className="col-span-2 text-sm font-bold text-slate-700 dark:text-slate-200">{txt.total}</span>
                      <span className="text-end text-sm font-bold tabular-nums text-slate-900 dark:text-slate-50">
                        {formatDZD(totaux.debit, lang)}
                      </span>
                      <span className="text-end text-sm font-bold tabular-nums text-slate-900 dark:text-slate-50">
                        {formatDZD(totaux.credit, lang)}
                      </span>
                      <span />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => setForm((prev) => ({ ...prev, lignes: [...prev.lignes, emptyLigne()] }))}
                    >
                      <Plus className="h-4 w-4" /> {txt.addLine}
                    </button>
                    <span
                      className={`rounded-lg border px-3 py-1.5 text-sm font-bold ${
                        totaux.ecart === 0 && totaux.debit > 0
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                          : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                      }`}
                    >
                      {totaux.ecart === 0 && totaux.debit > 0 ? txt.balanced : `${txt.unbalanced} · ${formatDZD(totaux.ecart, lang)}`}
                    </span>
                    <button className={btn} type="submit" disabled={busy}>
                      {busy ? txt.saving : txt.saveDraft}
                    </button>
                  </div>
                </form>
              </section>

              <section className={`${card} xl:col-span-5`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                    {txt.proposal}
                  </h2>
                  <Sparkles className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                </div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{txt.proposalHelp}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={label}>{txt.typeFacture}</label>
                    <select
                      className={input}
                      value={propositionForm.type}
                      onChange={(e) => setPropositionForm({ ...propositionForm, type: e.target.value })}
                    >
                      <option value="achat">{txt.achat}</option>
                      <option value="vente">{txt.vente}</option>
                      <option value="immobilisation">{txt.immobilisation}</option>
                    </select>
                  </div>
                  <div>
                    <label className={label}>{txt.fournisseur}</label>
                    <input
                      className={input}
                      value={propositionForm.tiers}
                      onChange={(e) => setPropositionForm({ ...propositionForm, tiers: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={label}>{txt.montantHT}</label>
                    <input
                      type="number"
                      className={input}
                      value={propositionForm.montantHT}
                      onChange={(e) => setPropositionForm({ ...propositionForm, montantHT: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className={label}>{txt.tauxTva}</label>
                    <select
                      className={input}
                      value={propositionForm.tauxTva}
                      onChange={(e) => setPropositionForm({ ...propositionForm, tauxTva: Number(e.target.value) })}
                    >
                      <option value={19}>19 %</option>
                      <option value={9}>9 %</option>
                      <option value={0}>0 %</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={label}>{txt.date}</label>
                    <input
                      type="date"
                      className={input}
                      value={propositionForm.date}
                      onChange={(e) => setPropositionForm({ ...propositionForm, date: e.target.value })}
                    />
                  </div>
                </div>
                <button className={`${btn} mt-3 w-full justify-center`} type="button" onClick={propose} disabled={busy}>
                  <Sparkles className="h-4 w-4" /> {txt.propose}
                </button>

                {proposition ? (
                  <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/50 p-3 dark:border-teal-500/30 dark:bg-teal-500/10">
                    <p className="text-sm font-bold text-teal-900 dark:text-teal-200">
                      {proposition.journalCode} · {proposition.libelle}
                    </p>
                    <table className="mt-2 w-full text-sm">
                      <tbody>
                        {proposition.lignes?.map((l: Ligne, i: number) => (
                          <tr key={i}>
                            <td className="py-0.5 font-mono">{l.compte}</td>
                            <td className="py-0.5">{l.tiers || '—'}</td>
                            <td className="py-0.5 text-end tabular-nums">{l.debit ? formatDZD(l.debit, lang) : ''}</td>
                            <td className="py-0.5 text-end tabular-nums">{l.credit ? formatDZD(l.credit, lang) : ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-2 text-xs font-semibold text-teal-900 dark:text-teal-200">
                      {proposition.controle?.ok ? txt.balanced : txt.unbalanced} · {txt.montantHT} {formatDZD(proposition.montantHT ?? 0, lang)} · {txt.tvaNet} {formatDZD(proposition.tva ?? 0, lang)}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button className={btn} type="button" onClick={acceptProposition} disabled={busy}>
                        {txt.acceptProposal}
                      </button>
                      <button className={btnGhost} type="button" onClick={() => setProposition(null)}>
                        {txt.rejectProposal}
                      </button>
                    </div>
                  </div>
                ) : null}
              </section>

              <section className={`${card} xl:col-span-12`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{txt.tabs.saisie}</h2>
                  <button className={btnGhost} type="button" onClick={() => void loadEcritures()} disabled={busy}>
                    <RefreshCw className="h-4 w-4" /> {txt.tabs.saisie}
                  </button>
                </div>
                {ecritures.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{txt.noEcritures}</p>
                ) : (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full min-w-[780px] text-start">
                      <thead className="bg-slate-50 dark:bg-slate-950/60">
                        <tr>
                          <th className={th}>{txt.date}</th>
                          <th className={th}>{txt.journal}</th>
                          <th className={th}>{txt.numero}</th>
                          <th className={th}>{txt.libelle}</th>
                          <th className={th}>{txt.debit}</th>
                          <th className={th}>{txt.statut}</th>
                          <th className={th}>{txt.piece}</th>
                          <th className={th} />
                        </tr>
                      </thead>
                      <tbody>
                        {ecritures.map((ecriture) => (
                          <tr key={ecriture.id} className="border-t border-slate-100 dark:border-slate-800">
                            <td className={`${td} tabular-nums`}>{ecriture.date}</td>
                            <td className={td}>{ecriture.journalCode}</td>
                            <td className={`${td} tabular-nums`}>
                              {ecriture.numero ?? '—'}
                              {ecriture.origine === 'ia' ? <span className="ms-2 text-xs text-teal-700">IA</span> : null}
                            </td>
                            <td className={td}>{ecriture.libelle}</td>
                            <td className={`${td} tabular-nums`}>
                              {formatDZD(ecriture.lignes.reduce((a, l) => a + Number(l.debit), 0), lang)}
                            </td>
                            <td className={td}>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-xs font-bold ${
                                  ecriture.statut === 'validee'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                                    : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
                                }`}
                              >
                                {ecriture.statut === 'validee' ? txt.validated : txt.draft}
                              </span>
                            </td>
                            <td className={td}>
                              {ecriture.pieces > 0 ? (
                                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                  {ecriture.pieces} {txt.pieces}
                                </span>
                              ) : (
                                <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                  {txt.pieceMissing}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <label className={`${btnGhost} cursor-pointer`}>
                                  <Upload className="h-3.5 w-3.5" /> {txt.addPiece}
                                  <input
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => void uploadPiece(ecriture, e.target.files?.[0] ?? null)}
                                  />
                                </label>
                                {ecriture.statut === 'brouillon' ? (
                                  <>
                                    <button
                                      className={btnGhost}
                                      type="button"
                                      onClick={() => void validateEcriture(ecriture)}
                                      disabled={busy}
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" /> {txt.validate}
                                    </button>
                                    <button
                                      className={btnGhost}
                                      type="button"
                                      onClick={() => void removeEcriture(ecriture)}
                                      disabled={busy}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" /> {txt.delete}
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {tab !== 'saisie' && tab !== 'periodes' && tab !== 'export' && tab !== 'historique' ? (
            <section className={card}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{txt.tabs[tab === 'grand-livre' ? 'grandLivre' : tab === 'auxiliaire' ? 'auxiliaire' : tab]}</h2>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label className={label}>{txt.from}</label>
                    <input
                      type="date"
                      className={input}
                      value={filtres.from}
                      onChange={(e) => setFiltres({ ...filtres, from: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={label}>{txt.to}</label>
                    <input
                      type="date"
                      className={input}
                      value={filtres.to}
                      onChange={(e) => setFiltres({ ...filtres, to: e.target.value })}
                    />
                  </div>
                  {tab === 'grand-livre' ? (
                    <div>
                      <label className={label}>{txt.compteFilter}</label>
                      <input
                        className={input}
                        value={filtres.compte}
                        onChange={(e) => setFiltres({ ...filtres, compte: e.target.value })}
                        placeholder="411"
                      />
                    </div>
                  ) : null}
                  <button className={btn} type="button" onClick={() => void loadRapport(tab)} disabled={busy}>
                    <RefreshCw className="h-4 w-4" /> {txt.tabs.saisie}
                  </button>
                </div>
              </div>

              {!rapport ? (
                <p className="mt-4 text-sm text-slate-500">{txt.loading}</p>
              ) : rapportVide ? (
                etatVide
              ) : tab === 'grand-livre' ? (
                <div className="mt-4 space-y-4">
                  {(rapport.comptes ?? []).length === 0 ? (
                    <p className="text-sm text-slate-500">{txt.noEcritures}</p>
                  ) : (
                    rapport.comptes?.map((compte) => (
                      <div key={compte.compte} className="rounded-xl border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center justify-between bg-slate-50 px-3 py-2 dark:bg-slate-950/60">
                          <span className="font-mono text-sm font-bold">{compte.compte}</span>
                          <span className="text-sm text-slate-600 dark:text-slate-300">{compte.libelle}</span>
                          <span className="text-sm font-bold tabular-nums">{formatDZD(compte.solde, lang)}</span>
                        </div>
                        <table className="w-full text-start">
                          <tbody>
                            {compte.mouvements?.map((m, i) => (
                              <tr key={i} className="border-t border-slate-100 text-sm dark:border-slate-800">
                                <td className="px-3 py-1.5 tabular-nums">{m.date}</td>
                                <td className="px-3 py-1.5">{m.journalCode}</td>
                                <td className="px-3 py-1.5 tabular-nums">{m.numero}</td>
                                <td className="px-3 py-1.5">{m.libelle}</td>
                                <td className="px-3 py-1.5">{m.tiers || ''}</td>
                                <td className="px-3 py-1.5 text-end tabular-nums">{m.debit ? formatDZD(m.debit, lang) : ''}</td>
                                <td className="px-3 py-1.5 text-end tabular-nums">{m.credit ? formatDZD(m.credit, lang) : ''}</td>
                                <td className="px-3 py-1.5 text-end font-semibold tabular-nums">{formatDZD(m.solde, lang)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))
                  )}
                </div>
              ) : tab === 'balance' ? (
                <div className="mt-4">
                  <div className="mb-3 flex flex-wrap gap-2">
                    <span
                      className={`rounded-lg border px-3 py-1.5 text-sm font-bold ${
                        rapport.equilibre
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                          : 'border-rose-200 bg-rose-50 text-rose-800'
                      }`}
                    >
                      {rapport.equilibre ? txt.balanceOk : txt.balanceKo}
                    </span>
                    <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold tabular-nums">
                      {txt.totalDebit} {formatDZD(rapport.totaux.debit, lang)} · {txt.totalCredit}{' '}
                      {formatDZD(rapport.totaux.credit, lang)}
                    </span>
                  </div>
                  <table className="w-full min-w-[640px] text-start">
                    <thead className="bg-slate-50 dark:bg-slate-950/60">
                      <tr>
                        <th className={th}>{txt.compte}</th>
                        <th className={th}>{txt.classe}</th>
                        <th className={th}>{txt.debit}</th>
                        <th className={th}>{txt.credit}</th>
                        <th className={th}>{txt.soldeDebit}</th>
                        <th className={th}>{txt.soldeCredit}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rapport.lignes?.map((l) => (
                        <tr key={l.compte} className="border-t border-slate-100 dark:border-slate-800">
                          <td className={`${td} font-mono`}>{l.compte}</td>
                          <td className={td}>{l.classe}</td>
                          <td className={`${td} text-end tabular-nums`}>{l.debit ? formatDZD(l.debit, lang) : ''}</td>
                          <td className={`${td} text-end tabular-nums`}>{l.credit ? formatDZD(l.credit, lang) : ''}</td>
                          <td className={`${td} text-end tabular-nums`}>{l.soldeDebit ? formatDZD(l.soldeDebit, lang) : ''}</td>
                          <td className={`${td} text-end tabular-nums`}>{l.soldeCredit ? formatDZD(l.soldeCredit, lang) : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50 font-bold dark:bg-slate-950/60">
                      <tr>
                        <td className={td} colSpan={2}>
                          {txt.total}
                        </td>
                        <td className={`${td} text-end tabular-nums`}>{formatDZD(rapport.totaux.debit, lang)}</td>
                        <td className={`${td} text-end tabular-nums`}>{formatDZD(rapport.totaux.credit, lang)}</td>
                        <td className={`${td} text-end tabular-nums`}>{formatDZD(rapport.totaux.soldeDebit, lang)}</td>
                        <td className={`${td} text-end tabular-nums`}>{formatDZD(rapport.totaux.soldeCredit, lang)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : tab === 'auxiliaire' ? (
                <div className="mt-4 space-y-4">
                  <div
                    className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                      rapport.equilibre
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                        : 'border-rose-200 bg-rose-50 text-rose-800'
                    }`}
                  >
                    {rapport.equilibre ? txt.auxOk : txt.auxKo}
                  </div>
                  {rapport.comptes?.map((compte) => (
                    <div key={compte.compte} className="rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2 dark:bg-slate-950/60">
                        <span className="font-mono text-sm font-bold">{compte.compte}</span>
                        <span className="text-sm text-slate-600 dark:text-slate-300">{compte.libelle}</span>
                        <span className="text-sm font-bold tabular-nums">
                          {txt.sommeTiers} {formatDZD(compte.sommeTiers, lang)} · {txt.collectif}{' '}
                          {formatDZD(compte.solde, lang)}
                        </span>
                        <span
                          className={`text-xs font-bold ${compte.equilibre ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}
                        >
                          {txt.ecart} {formatDZD(compte.ecart, lang)}
                        </span>
                      </div>
                      <table className="w-full text-start">
                        <tbody>
                          {compte.tiers?.map((tiers) => (
                            <tr key={tiers.tiers} className="border-t border-slate-100 text-sm dark:border-slate-800">
                              <td className="px-3 py-1.5">{tiers.tiers}</td>
                              <td className="px-3 py-1.5 text-end tabular-nums">{formatDZD(tiers.debit, lang)}</td>
                              <td className="px-3 py-1.5 text-end tabular-nums">{formatDZD(tiers.credit, lang)}</td>
                              <td className="px-3 py-1.5 text-end font-semibold tabular-nums">
                                {formatDZD(tiers.solde, lang)}
                              </td>
                            </tr>
                          ))}
                          {compte.nonAffecte ? (
                            <tr className="border-t border-slate-100 text-sm text-rose-700 dark:border-slate-800 dark:text-rose-400">
                              <td className="px-3 py-1.5">{txt.nonAffecte}</td>
                              <td className="px-3 py-1.5" colSpan={2} />
                              <td className="px-3 py-1.5 text-end font-semibold tabular-nums">
                                {formatDZD(compte.nonAffecte, lang)}
                              </td>
                            </tr>
                          ) : null}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              ) : tab === 'tva' ? (
                <div className="mt-4 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {([
                      [txt.tvaCollectee, rapport.collectee],
                      [txt.tvaDeductible, rapport.deductible],
                      [txt.tvaAPayer, rapport.aPayer],
                      [txt.tvaCredit, rapport.credit],
                    ] as Array<[string, number]>).map(([libelle, valeur]) => (
                      <div key={libelle} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{libelle}</p>
                        <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                          {formatDZD(valeur, lang)}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">{txt.g50}</h3>
                    <table className="mt-2 w-full text-start text-sm">
                      <tbody>
                        <tr className="border-t border-slate-100 dark:border-slate-800">
                          <td className="py-1.5">{txt.chiffreAffaires}</td>
                          <td className="py-1.5 text-end tabular-nums">{formatDZD(rapport.g50.chiffreAffaires, lang)}</td>
                        </tr>
                        <tr className="border-t border-slate-100 dark:border-slate-800">
                          <td className="py-1.5">{txt.tvaCollectee}</td>
                          <td className="py-1.5 text-end tabular-nums">{formatDZD(rapport.g50.tvaCollectee, lang)}</td>
                        </tr>
                        <tr className="border-t border-slate-100 dark:border-slate-800">
                          <td className="py-1.5">
                            {txt.tvaDeductible} ({txt.tvaImmo} {formatDZD(rapport.deductibleImmo, lang)})
                          </td>
                          <td className="py-1.5 text-end tabular-nums">{formatDZD(rapport.g50.tvaDeductible, lang)}</td>
                        </tr>
                        <tr className="border-t border-slate-100 font-bold dark:border-slate-800">
                          <td className="py-1.5">{txt.tvaNet}</td>
                          <td className="py-1.5 text-end tabular-nums">{formatDZD(rapport.g50.tvaNette, lang)}</td>
                        </tr>
                      </tbody>
                    </table>
                    {rapport.collectee === 0 && rapport.deductible === 0 ? (
                      <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{txt.emptyTva}</p>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {tab === 'periodes' ? (
            <section className={card}>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{txt.tabs.periodes}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{txt.periodesHelp}</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {moisDeExercice.map((mois) => {
                  const periode = state.periodes.find((p) => p.mois === mois);
                  const ferme = periode?.statut === 'ferme';
                  return (
                    <div
                      key={mois}
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800"
                    >
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{moisLabel(mois, lang)}</span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-xs font-bold ${
                            ferme
                              ? 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                          }`}
                        >
                          {ferme ? txt.closed : txt.open}
                        </span>
                        <button className={btnGhost} type="button" onClick={() => void togglePeriode(mois, periode?.statut ?? 'ouvert')} disabled={busy}>
                          {ferme ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                          {ferme ? txt.unlock : txt.lock}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {tab === 'historique' ? (
            <section className={card}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{txt.tabs.historique}</h2>
                  <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{txt.historiqueHelp}</p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label className={label} htmlFor="histo-from">{txt.historiqueFrom}</label>
                    <input
                      id="histo-from"
                      type="date"
                      className={input}
                      value={histoFiltres.from}
                      onChange={(e) => setHistoFiltres({ ...histoFiltres, from: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={label} htmlFor="histo-to">{txt.historiqueTo}</label>
                    <input
                      id="histo-to"
                      type="date"
                      className={input}
                      value={histoFiltres.to}
                      onChange={(e) => setHistoFiltres({ ...histoFiltres, to: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={label} htmlFor="histo-action">{txt.historiqueAction}</label>
                    <select
                      id="histo-action"
                      className={input}
                      value={histoFiltres.action}
                      onChange={(e) => setHistoFiltres({ ...histoFiltres, action: e.target.value })}
                    >
                      <option value="">{txt.historiqueAll}</option>
                      {HISTORIQUE_ACTIONS.map((action) => (
                        <option key={action} value={action}>{actionLabel(action, lang)}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {historique.length === 0 ? (
                <p className="mt-6 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  {txt.historiqueEmpty}
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="min-w-full">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800">
                        <th className={th}>{txt.historiqueColDate}</th>
                        <th className={th}>{txt.historiqueColAction}</th>
                        <th className={th}>{txt.historiqueColUser}</th>
                        <th className={th}>{txt.historiqueColDetails}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historique.map((ligne) => (
                        <tr key={ligne.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                          <td className={`${td} whitespace-nowrap tabular-nums`}>
                            {new Date(ligne.at).toLocaleString(lang === 'ar' ? 'ar-DZ' : 'fr-DZ', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </td>
                          <td className={td}>{actionLabel(ligne.action, lang)}</td>
                          <td className={td}>{ligne.utilisateur ?? '—'}</td>
                          <td className={`${td} text-slate-500 dark:text-slate-400`}>{resumeDetails(ligne.details)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}

          {tab === 'export' ? (
            <section className={card}>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{txt.tabs.export}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{txt.exportHelp}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  className={btn}
                  href={`/api/acc/export?dossierId=${dossierId}&exerciceId=${exerciceId}&format=csv`}
                >
                  <Download className="h-4 w-4" /> {txt.exportCsv}
                </a>
                <a
                  className={btnGhost}
                  href={`/api/acc/export?dossierId=${dossierId}&exerciceId=${exerciceId}&format=backup`}
                >
                  <Download className="h-4 w-4" /> {txt.exportBackup}
                </a>
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
