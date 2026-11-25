'use client';

import React from 'react';
import type { ComputedRatio, RatioStatus } from '@/lib/ratios';
import type { Lang } from '@/lib/scfValidator';
import { TRANSLATIONS } from '@/lib/translations';

interface RatioCardProps {
  ratio: ComputedRatio;
  lang: Lang;
}

const STATUS_BADGE_CLASS: Record<RatioStatus, string> = {
  sain: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  modere:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  critique:
    'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
};

const STATUS_BAR_CLASS: Record<RatioStatus, string> = {
  sain: 'bg-emerald-600 dark:bg-emerald-500',
  modere: 'bg-amber-500',
  critique: 'bg-rose-600 dark:bg-rose-500',
};

export function RatioCard({ ratio, lang }: RatioCardProps) {
  const t = TRANSLATIONS[lang];
  const meta = t.diagnostic.ratioMeta[ratio.id];
  const norm = lang === 'ar' ? ratio.normAr : ratio.normFr;
  const formattedValue =
    ratio.unit === '%' ? `${ratio.value}%` : `${ratio.value}x`;

  return (
    <article className="print-card flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              {meta.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {meta.formula}
            </p>
          </div>
          <span
            className={`inline-flex shrink-0 items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASS[ratio.status]}`}
          >
            {t.status[ratio.status]}
          </span>
        </div>

        <div className="mt-4 flex items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {formattedValue}
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {norm}
          </span>
        </div>
      </div>

      <div className="mt-4">
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          role="progressbar"
          aria-valuenow={ratio.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={meta.name}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ease-out motion-reduce:transition-none ${STATUS_BAR_CLASS[ratio.status]}`}
            style={{ width: `${ratio.progress}%` }}
          />
        </div>
      </div>
    </article>
  );
}
