'use client';

import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: LucideIcon;
  tone?: 'neutral' | 'positive' | 'negative' | 'warning' | 'accent';
  badgeText?: string;
}

const TONE_ICON_CLASS: Record<NonNullable<KpiCardProps['tone']>, string> = {
  neutral: 'text-slate-600 dark:text-slate-400',
  accent: 'text-teal-700 dark:text-teal-400',
  positive: 'text-emerald-700 dark:text-emerald-400',
  negative: 'text-rose-700 dark:text-rose-400',
  warning: 'text-amber-700 dark:text-amber-400',
};

const TONE_BADGE_CLASS: Record<NonNullable<KpiCardProps['tone']>, string> = {
  neutral:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  accent:
    'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30',
  positive:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  negative:
    'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  warning:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
};

export function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'neutral',
  badgeText,
}: KpiCardProps) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          {title}
        </h2>
        <Icon className={`h-5 w-5 shrink-0 ${TONE_ICON_CLASS[tone]}`} aria-hidden="true" />
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
        {value}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {subtitle}
        </span>
        {badgeText ? (
          <span
            className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${TONE_BADGE_CLASS[tone]}`}
          >
            {badgeText}
          </span>
        ) : null}
      </div>
    </article>
  );
}
