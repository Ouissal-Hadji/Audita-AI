'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileCheck2,
  Info,
  RefreshCw,
} from 'lucide-react';
import { AccountingEntryTable } from '@/components/AccountingEntryTable';
import { InvoiceUploader } from '@/components/InvoiceUploader';
import { useFinance } from '@/context/FinanceContext';
import { useLanguage } from '@/context/LanguageContext';
import type { ScanPreset } from '@/data/demoData';
import {
  formatDZD,
  normalizeTvaRate,
  recalculateInvoiceTotals,
  type InvoiceType,
  type JournalEntryLine,
  type ScannedInvoicePayload,
  type TvaRate,
  validateInvoiceResult,
} from '@/lib/scfValidator';

interface ScanApiResponse {
  invoice: ScannedInvoicePayload;
  source: 'ai' | 'fallback';
  fallbackReason?: string;
}

export default function ScannerPage() {
  const { lang, t } = useLanguage();
  const { addInvoice } = useFinance();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/png');
  const [isScanning, setIsScanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ScannedInvoicePayload | null>(null);
  const [scanSource, setScanSource] = useState<'preset' | 'ai' | 'fallback'>('preset');
  const [overrideWarnings, setOverrideWarnings] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const validation = useMemo(() => {
    if (!draft) return null;
    return validateInvoiceResult(draft);
  }, [draft]);

  const runApiScan = async (base64Data: string, mime: string) => {
    setIsScanning(true);
    setErrorMessage(null);
    setSaveError(null);
    setSavedNotice(false);
    setOverrideWarnings(false);

    try {
      const response = await fetch('/api/scan-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Data,
          mimeType: mime,
          lang,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as ScanApiResponse;
      setDraft(data.invoice);
      setScanSource(data.source);
    } catch {
      setErrorMessage(t.scanner.errorInvalidFile);
    } finally {
      setIsScanning(false);
    }
  };

  const handleSelectFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage(t.scanner.errorInvalidFile);
      return;
    }

    setErrorMessage(null);
    setSaveError(null);
    setSavedNotice(false);

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      setPreviewUrl(result);
      const commaIndex = result.indexOf(',');
      const pureBase64 = commaIndex >= 0 ? result.slice(commaIndex + 1) : result;
      setImageBase64(pureBase64);
      setMimeType(file.type || 'image/jpeg');
      void runApiScan(pureBase64, file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeCurrent = () => {
    if (!imageBase64) return;
    void runApiScan(imageBase64, mimeType);
  };

  const handleSelectPreset = (preset: ScanPreset) => {
    setIsScanning(true);
    setErrorMessage(null);
    setSaveError(null);
    setSavedNotice(false);
    setOverrideWarnings(false);
    setPreviewUrl(null);
    setImageBase64(null);

    window.setTimeout(() => {
      setDraft({
        ...preset.payload,
        journalEntries: preset.payload.journalEntries.map((line) => ({ ...line })),
      });
      setScanSource('preset');
      setIsScanning(false);
    }, 900);
  };

  const updateDraftField = <K extends keyof ScannedInvoicePayload>(
    key: K,
    value: ScannedInvoicePayload[K]
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return { ...prev, [key]: value };
    });
    setSavedNotice(false);
  };

  const handleHtOrRateChange = (nextHT: number, nextRate: TvaRate) => {
    const recalculated = recalculateInvoiceTotals(nextHT, nextRate);
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        amountHT: recalculated.amountHT,
        tvaRate: nextRate,
        tvaAmount: recalculated.tvaAmount,
        amountTTC: recalculated.amountTTC,
      };
    });
    setSavedNotice(false);
  };

  const handleRecalcTva = () => {
    if (!draft) return;
    handleHtOrRateChange(draft.amountHT, normalizeTvaRate(draft.tvaRate));
  };

  const handleEntriesChange = (nextEntries: JournalEntryLine[]) => {
    updateDraftField('journalEntries', nextEntries);
  };

  const hasBlockingError = !validation || !validation.isValid;
  const hasScfWarnings = Boolean(validation && validation.warnings.length > 0);
  const canSubmit = !hasBlockingError && (!hasScfWarnings || overrideWarnings);

  const handleValidateAndSave = async () => {
    if (!draft || !validation || !canSubmit || isSaving) return;
    setIsSaving(true);
    setSaveError(null);

    try {
      await addInvoice(draft);
      setSavedNotice(true);
    } catch {
      setSaveError(t.scanner.errorSaveFailed);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl">
          {t.scanner.title}
        </h1>
        <p className="mt-1.5 max-w-[70ch] text-base text-slate-600 dark:text-slate-300">
          {t.scanner.subtitle}
        </p>
      </div>

      {scanSource === 'fallback' && draft ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
            aria-hidden="true"
          />
          <span>{t.scanner.fallbackBanner}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Column: Uploader & Optional Algerian Presets */}
        <div className="xl:col-span-5">
          <InvoiceUploader
            lang={lang}
            isScanning={isScanning}
            previewUrl={previewUrl}
            errorMessage={errorMessage}
            onSelectFile={handleSelectFile}
            onAnalyzeCurrent={handleAnalyzeCurrent}
            onSelectPreset={handleSelectPreset}
          />
        </div>

        {/* Right Column: Audit Result & Editable SCF Journal */}
        <div className="xl:col-span-7">
          {!draft || !validation ? (
            <section className="flex h-full min-h-[440px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <FileCheck2
                className="h-6 w-6 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-slate-50">
                {t.scanner.emptyTitle}
              </h2>
              <p className="mt-2 max-w-md text-base text-slate-600 dark:text-slate-300">
                {t.scanner.emptyDescription}
              </p>

              <ul className="mt-6 w-full max-w-md space-y-2.5 text-start">
                {[t.scanner.emptyStep1, t.scanner.emptyStep2, t.scanner.emptyStep3].map(
                  (step) => (
                    <li
                      key={step}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200"
                    >
                      {step}
                    </li>
                  )
                )}
              </ul>
            </section>
          ) : (
            <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              {/* Live Guardrail Banner */}
              <div
                className={`rounded-xl border p-4 text-sm ${
                  validation.isValid && validation.warnings.length === 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200'
                    : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200'
                }`}
              >
                <div className="flex items-start gap-2.5 font-semibold">
                  {validation.isValid && validation.warnings.length === 0 ? (
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {validation.isValid && validation.warnings.length === 0
                      ? t.scanner.guardrailOk(formatDZD(validation.totalDebit, lang))
                      : t.scanner.guardrailError}
                  </span>
                </div>

                {validation.warnings.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 ps-7 text-xs">
                    {validation.warnings.map((w) => (
                      <li key={w.code}>
                        {lang === 'ar' ? w.messageAr : w.messageFr}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              {/* SCF Rule Insight Box */}
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-sm text-teal-900 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-200">
                <p className="font-semibold">{t.scanner.scfNoteTitle}</p>
                <p className="mt-1">
                  {lang === 'ar' ? draft.scfRuleNoteAr : draft.scfRuleNoteFr}
                </p>
              </div>

              {/* Editable Invoice Metadata */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                    {t.scanner.metadataTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={handleRecalcTva}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>{t.scanner.recalcTva}</span>
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t.scanner.vendorLabel}
                    </label>
                    <input
                      type="text"
                      value={draft.vendor}
                      onChange={(e) => updateDraftField('vendor', e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t.scanner.dateLabel}
                    </label>
                    <input
                      type="date"
                      value={draft.date}
                      onChange={(e) => updateDraftField('date', e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t.scanner.typeLabel}
                    </label>
                    <select
                      value={draft.type}
                      onChange={(e) =>
                        updateDraftField('type', e.target.value as InvoiceType)
                      }
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                    >
                      <option value="depense">{t.overview.typeExpense}</option>
                      <option value="revenu">{t.overview.typeRevenue}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t.scanner.categoryLabel}
                    </label>
                    <input
                      type="text"
                      value={draft.category}
                      onChange={(e) => updateDraftField('category', e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t.scanner.htLabel}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draft.amountHT}
                      onChange={(e) =>
                        handleHtOrRateChange(
                          Math.max(0, Number(e.target.value) || 0),
                          draft.tvaRate
                        )
                      }
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t.scanner.tvaRateLabel}
                    </label>
                    <select
                      value={draft.tvaRate}
                      onChange={(e) =>
                        handleHtOrRateChange(
                          draft.amountHT,
                          normalizeTvaRate(Number(e.target.value))
                        )
                      }
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                    >
                      <option value={19}>19%</option>
                      <option value={9}>9%</option>
                      <option value={0}>0%</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t.scanner.tvaAmountLabel}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draft.tvaAmount}
                      onChange={(e) =>
                        updateDraftField(
                          'tvaAmount',
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t.scanner.ttcLabel}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draft.amountTTC}
                      onChange={(e) =>
                        updateDraftField(
                          'amountTTC',
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                    />
                  </div>
                </div>
              </div>

              {/* Editable SCF Journal Table */}
              <AccountingEntryTable
                entries={draft.journalEntries}
                lang={lang}
                validation={validation}
                onChange={handleEntriesChange}
              />

              {!hasBlockingError && hasScfWarnings ? (
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={overrideWarnings}
                    onChange={(e) => setOverrideWarnings(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  <span>{t.scanner.overrideConfirm}</span>
                </label>
              ) : null}

              {saveError ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
                  {saveError}
                </p>
              ) : null}

              {/* Footer Save CTA + Confirmation */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  disabled={!canSubmit || isSaving}
                  onClick={handleValidateAndSave}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-teal-700 px-5 text-base font-semibold text-white transition-colors duration-150 hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    {isSaving ? t.scanner.savingText : t.scanner.validateSave}
                  </span>
                </button>

                {savedNotice ? (
                  <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-emerald-800 dark:text-emerald-300">
                    <span>{t.scanner.savedSuccess}</span>
                    <Link
                      href="/"
                      className="font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-900 dark:text-teal-300 dark:hover:text-teal-200"
                    >
                      {t.scanner.viewOnDashboard}
                    </Link>
                  </div>
                ) : null}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
