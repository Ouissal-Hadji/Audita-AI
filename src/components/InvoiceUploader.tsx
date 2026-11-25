'use client';

import React, { useRef, useState } from 'react';
import { FileImage, ScanLine, UploadCloud } from 'lucide-react';
import { SCAN_PRESETS, type ScanPreset } from '@/data/demoData';
import type { Lang } from '@/lib/scfValidator';
import { TRANSLATIONS } from '@/lib/translations';

interface InvoiceUploaderProps {
  lang: Lang;
  isScanning: boolean;
  previewUrl: string | null;
  errorMessage: string | null;
  onSelectFile: (file: File) => void;
  onAnalyzeCurrent: () => void;
  onSelectPreset: (preset: ScanPreset) => void;
}

export function InvoiceUploader({
  lang,
  isScanning,
  previewUrl,
  errorMessage,
  onSelectFile,
  onAnalyzeCurrent,
  onSelectPreset,
}: InvoiceUploaderProps) {
  const t = TRANSLATIONS[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onSelectFile(file);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
          {t.scanner.uploadCardTitle}
        </h2>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-4 rounded-xl border-2 border-dashed p-6 text-center transition-colors duration-150 ${
            isDragging
              ? 'border-teal-600 bg-teal-50/60 dark:border-teal-400 dark:bg-teal-500/10'
              : 'border-slate-300 bg-slate-50/70 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-teal-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="sr-only"
            id="invoice-file-input"
          />

          {previewUrl ? (
            <div className="space-y-4">
              <div className="relative mx-auto max-h-64 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={t.scanner.uploadCardTitle}
                  className="mx-auto max-h-64 w-auto object-contain"
                />
                {isScanning ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/60 px-4 text-white">
                    <div className="animate-scan-beam absolute inset-x-0 h-1 bg-teal-400" />
                    <ScanLine className="h-6 w-6 text-teal-300" aria-hidden="true" />
                    <p className="mt-2 text-sm font-semibold">{t.scanner.scanningText}</p>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <FileImage className="h-5 w-5" aria-hidden="true" />
                  <span>{t.scanner.changeImage}</span>
                </button>
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={onAnalyzeCurrent}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <ScanLine className="h-5 w-5" aria-hidden="true" />
                  <span>{t.scanner.analyzeUploaded}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="relative py-6">
              {isScanning ? (
                <div className="py-6">
                  <ScanLine
                    className="mx-auto h-6 w-6 text-teal-700 dark:text-teal-400"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-base font-semibold text-teal-800 dark:text-teal-300">
                    {t.scanner.scanningText}
                  </p>
                </div>
              ) : (
                <label
                  htmlFor="invoice-file-input"
                  className="flex cursor-pointer flex-col items-center gap-2.5 focus-within:outline-none"
                >
                  <UploadCloud
                    className="h-6 w-6 text-teal-700 dark:text-teal-400"
                    aria-hidden="true"
                  />
                  <span className="text-base font-semibold text-slate-800 dark:text-slate-100">
                    {t.scanner.uploadPrompt}
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    {t.scanner.uploadHint}
                  </span>
                </label>
              )}
            </div>
          )}
        </div>

        {errorMessage ? (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
            {errorMessage}
          </p>
        ) : null}
      </section>

      {/* Optional Algerian Sample Invoices */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
          {t.scanner.presetsTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.scanner.presetsSubtitle}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3">
          {SCAN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isScanning}
              onClick={() => onSelectPreset(preset)}
              className="w-full rounded-xl border border-slate-200 bg-white p-4 text-start transition-colors duration-150 hover:border-teal-600 hover:bg-teal-50/40 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-teal-500 dark:hover:bg-teal-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ar' ? preset.titleAr : preset.titleFr}
                </span>
                <span className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300">
                  {lang === 'ar' ? preset.badgeAr : preset.badgeFr}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                {lang === 'ar' ? preset.subtitleAr : preset.subtitleFr}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
