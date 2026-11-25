'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  History,
  Info,
  Printer,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AuditaLogo } from '@/components/AuditaLogo';
import { HealthScoreRing } from '@/components/HealthScoreRing';
import { RatioCard } from '@/components/RatioCard';
import { useFinance } from '@/context/FinanceContext';
import { useLanguage } from '@/context/LanguageContext';
import { BALANCE_SHEET_PRESETS, type BalanceSheetPreset } from '@/data/demoData';
import { analyzeBalanceSheet, type BalanceSheetInput } from '@/lib/ratios';
import { type DiagnosticReport, formatDZD } from '@/lib/scfValidator';

interface DiagnoseApiResponse {
  report: DiagnosticReport;
}

export default function DiagnosticPage() {
  const { lang, t } = useLanguage();
  const {
    balanceSheetInput,
    setBalanceSheetInput,
    diagnostics,
    activeDiagnostic,
    saveDiagnostic,
    deleteDiagnostic,
    loadDiagnosticIntoView,
  } = useFinance();

  const [isAuditing, setIsAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const metrics = useMemo(
    () => analyzeBalanceSheet(balanceSheetInput),
    [balanceSheetInput]
  );

  const needsLanguageRefresh = Boolean(
    activeDiagnostic && activeDiagnostic.lang !== lang
  );

  const updateField = (field: keyof BalanceSheetInput, rawValue: string) => {
    setSavedNotice(false);
    if (field === 'companyName') {
      setBalanceSheetInput({ ...balanceSheetInput, companyName: rawValue });
      return;
    }
    const numeric = Number(rawValue);
    setBalanceSheetInput({
      ...balanceSheetInput,
      [field]: Number.isFinite(numeric) ? numeric : 0,
    });
  };

  const handleLoadPreset = (preset: BalanceSheetPreset) => {
    setBalanceSheetInput({ ...preset.input });
    setAuditError(null);
    setSavedNotice(false);
  };

  const handleRunAudit = async () => {
    setIsAuditing(true);
    setAuditError(null);
    setSavedNotice(false);

    try {
      const response = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: balanceSheetInput.companyName,
          metrics,
          lang,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as DiagnoseApiResponse;
      await saveDiagnostic(balanceSheetInput, data.report);
      setSavedNotice(true);
    } catch {
      setAuditError(t.diagnostic.fallbackBanner);
    } finally {
      setIsAuditing(false);
    }
  };

  const handleDeleteHistory = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteDiagnostic(id);
    } finally {
      setDeletingId(null);
    }
  };

  const todayFormatted = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Print-Only Executive Header */}
      <div className="hidden print:flex items-center justify-between border-b border-slate-300 pb-4">
        <AuditaLogo lang={lang} />
        <div className="text-end">
          <p className="text-base font-bold text-slate-900">
            {t.diagnostic.printHeaderTitle}
          </p>
          <p className="text-xs text-slate-600">
            {balanceSheetInput.companyName || '-'} · {t.diagnostic.printDatePrefix}{' '}
            {todayFormatted}
          </p>
        </div>
      </div>

      {/* Top Action Bar */}
      <div className="no-print flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl">
            {t.diagnostic.title}
          </h1>
          <p className="mt-1.5 max-w-[70ch] text-base text-slate-600 dark:text-slate-300">
            {t.diagnostic.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {t.diagnostic.optionalSamplesLabel}
          </span>
          {BALANCE_SHEET_PRESETS.map((preset) => {
            const isSelected =
              balanceSheetInput.companyName === preset.input.companyName &&
              balanceSheetInput.capitauxPropres === preset.input.capitauxPropres;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleLoadPreset(preset)}
                className={`h-11 rounded-xl border px-3.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  isSelected
                    ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-500/15 dark:text-teal-300'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {lang === 'ar' ? preset.labelAr : preset.labelFr}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <Printer className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.diagnostic.exportPdf}</span>
          </button>
        </div>
      </div>

      {/* Section 1: Saisie du Bilan Comptable */}
      <section className="print-card rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 max-w-md">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              {t.diagnostic.balanceSheetTitle}
            </h2>
            <label className="mt-3 block text-sm font-semibold text-slate-600 dark:text-slate-300">
              {t.diagnostic.companyNameLabel}
            </label>
            <input
              type="text"
              value={balanceSheetInput.companyName}
              onChange={(e) => updateField('companyName', e.target.value)}
              placeholder={t.diagnostic.companyNamePlaceholder}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
            />
          </div>

          <div className="no-print flex flex-wrap items-center gap-3">
            {savedNotice ? (
              <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                {t.diagnostic.savedNotice}
              </span>
            ) : null}
            <button
              type="button"
              disabled={isAuditing}
              onClick={handleRunAudit}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-teal-700 px-5 text-base font-semibold text-white transition-colors duration-150 hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {isAuditing ? t.diagnostic.runningAuditBtn : t.diagnostic.runAuditBtn}
              </span>
            </button>
          </div>
        </div>

        {/* 2-Column Assets & Liabilities Form */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* ACTIF */}
          <div className="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/60">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {t.diagnostic.assetsTitle}
            </h3>

            {(
              [
                { key: 'actifNonCourant', label: t.diagnostic.actifNonCourant },
                { key: 'stocks', label: t.diagnostic.stocks },
                { key: 'creances', label: t.diagnostic.creances },
                { key: 'disponibilites', label: t.diagnostic.disponibilites },
              ] as const
            ).map((field) => (
              <div
                key={field.key}
                className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {field.label}
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={balanceSheetInput[field.key]}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  className="h-11 w-full sm:w-48 rounded-xl border border-slate-300 bg-white px-3.5 text-end text-sm font-semibold text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>
            ))}
          </div>

          {/* PASSIF */}
          <div className="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/60">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {t.diagnostic.liabilitiesTitle}
            </h3>

            {(
              [
                { key: 'capitauxPropres', label: t.diagnostic.capitauxPropres },
                { key: 'passifNonCourant', label: t.diagnostic.passifNonCourant },
                { key: 'passifCourant', label: t.diagnostic.passifCourant },
                { key: 'resultatNet', label: t.diagnostic.resultatNet },
              ] as const
            ).map((field) => (
              <div
                key={field.key}
                className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {field.label}
                </label>
                <input
                  type="number"
                  step={1000}
                  value={balanceSheetInput[field.key]}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  className="h-11 w-full sm:w-48 rounded-xl border border-slate-300 bg-white px-3.5 text-end text-sm font-semibold text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Live Equilibrium Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-6 tabular-nums">
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                {t.diagnostic.totalActif} :{' '}
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-50">
                {formatDZD(metrics.totalActif, lang)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                {t.diagnostic.totalPassif} :{' '}
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-50">
                {formatDZD(metrics.totalPassif, lang)}
              </span>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-semibold tabular-nums ${
              metrics.isBalanced
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
            }`}
          >
            {metrics.isBalanced ? (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {metrics.isBalanced
                ? t.diagnostic.balancedSheet
                : t.diagnostic.unbalancedSheet(
                    formatDZD(Math.abs(metrics.balanceDiff), lang)
                  )}
            </span>
          </span>
        </div>
      </section>

      {/* Section 2: 3 Financial Equilibrium Aggregates */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
          {t.diagnostic.aggregatesTitle}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              key: 'frng',
              label: t.diagnostic.frngLabel,
              formula: t.diagnostic.frngFormula,
              value: metrics.frng,
            },
            {
              key: 'bfr',
              label: t.diagnostic.bfrLabel,
              formula: t.diagnostic.bfrFormula,
              value: metrics.bfr,
            },
            {
              key: 'tn',
              label: t.diagnostic.tnLabel,
              formula: t.diagnostic.tnFormula,
              value: metrics.tn,
            },
          ].map((agg) => {
            const isPositive = agg.value >= 0;
            return (
              <article
                key={agg.key}
                className="print-card rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  {agg.label}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {agg.formula}
                </p>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                    {formatDZD(agg.value, lang)}
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
                      isPositive
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                    }`}
                  >
                    {isPositive ? t.diagnostic.positiveLabel : t.diagnostic.negativeLabel}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 3: 6 Key Ratios */}
      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            {t.diagnostic.ratiosTitle}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {t.diagnostic.ratiosSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {metrics.ratios.map((ratio) => (
            <RatioCard key={ratio.id} ratio={ratio} lang={lang} />
          ))}
        </div>
      </section>

      {/* Section 4: AI Executive Audit Report */}
      <section className="print-card rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              {t.diagnostic.aiReportTitle}
            </h2>
            {activeDiagnostic ? (
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {activeDiagnostic.source === 'ai'
                  ? t.diagnostic.sourceAi
                  : activeDiagnostic.source === 'demo'
                  ? t.diagnostic.sourceDemo
                  : t.diagnostic.sourceFallback}
              </span>
            ) : null}
          </div>

          {needsLanguageRefresh ? (
            <button
              type="button"
              disabled={isAuditing}
              onClick={handleRunAudit}
              className="no-print rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              {t.diagnostic.refreshInLang}
            </button>
          ) : null}
        </div>

        {auditError || activeDiagnostic?.source === 'fallback' ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
            <Info
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
              aria-hidden="true"
            />
            <span>{auditError ?? t.diagnostic.fallbackBanner}</span>
          </div>
        ) : null}

        {!activeDiagnostic ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center dark:border-slate-800 dark:bg-slate-950/60">
            <ShieldCheck
              className="h-6 w-6 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-slate-50">
              {t.diagnostic.emptyReportTitle}
            </h3>
            <p className="mt-1.5 max-w-lg text-base text-slate-600 dark:text-slate-300">
              {t.diagnostic.emptyReportHint}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Panel: Score Ring */}
            <div className="lg:col-span-4 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-950/60">
              <HealthScoreRing
                score={activeDiagnostic.healthScore}
                status={activeDiagnostic.status}
                label={t.diagnostic.scoreLabel}
              />
              <p className="mt-3 text-base font-bold text-slate-900 dark:text-slate-50">
                {activeDiagnostic.companyName}
              </p>
              <span
                className={`mt-2 inline-flex rounded-lg border px-3 py-0.5 text-xs font-semibold ${
                  activeDiagnostic.status === 'sain'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : activeDiagnostic.status === 'modere'
                    ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                }`}
              >
                {t.status[activeDiagnostic.status]}
              </span>
            </div>

            {/* Right Panel: Summary, Strengths, Risks, Recommendations */}
            <div className="lg:col-span-8 space-y-5">
              <p className="max-w-[70ch] text-base leading-relaxed text-slate-700 dark:text-slate-200">
                {activeDiagnostic.summary}
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-700 dark:text-emerald-300"
                      aria-hidden="true"
                    />
                    <span>{t.diagnostic.strengthsTitle}</span>
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-slate-700 dark:text-slate-200">
                    {activeDiagnostic.strengths.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-rose-900 dark:text-rose-200">
                    <AlertCircle
                      className="h-4 w-4 text-rose-700 dark:text-rose-300"
                      aria-hidden="true"
                    />
                    <span>{t.diagnostic.risksTitle}</span>
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-slate-700 dark:text-slate-200">
                    {activeDiagnostic.risks.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  {t.diagnostic.recommendationsTitle}
                </h3>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {activeDiagnostic.recommendations.map((rec, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                        {rec}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Section 5: Saved Neon Diagnostic History */}
      <section className="no-print rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <History
              className="h-5 w-5 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                {t.diagnostic.historyTitle}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t.diagnostic.historySubtitle}
              </p>
            </div>
          </div>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-sm font-semibold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {diagnostics.length}
          </span>
        </div>

        {diagnostics.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-base text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
            {t.diagnostic.historyEmpty}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {diagnostics.map((item) => {
              const isActive = activeDiagnostic?.id === item.id;
              return (
                <article
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors duration-150 ${
                    isActive
                      ? 'border-teal-600 bg-teal-50/40 dark:border-teal-500 dark:bg-teal-500/10'
                      : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                        {item.companyName}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.createdAt.slice(0, 10)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                        item.status === 'sain'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : item.status === 'modere'
                          ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                          : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                      }`}
                    >
                      {item.healthScore} / 100 · {t.status[item.status]}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
                    <div className="flex flex-wrap gap-3 font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                      <span>FRNG: {formatDZD(item.metrics.frng, lang)}</span>
                      <span>TN: {formatDZD(item.metrics.tn, lang)}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => loadDiagnosticIntoView(item)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.diagnostic.reloadBtn}</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDeleteHistory(item.id)}
                        aria-label={`${t.diagnostic.deleteBtn} : ${item.companyName}`}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.diagnostic.deleteBtn}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
