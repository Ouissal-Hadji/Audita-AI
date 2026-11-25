'use client';

import React from 'react';
import type { RatioStatus } from '@/lib/ratios';

export function HealthScoreRing({
  score,
  status,
  label,
}: {
  score: number;
  status: RatioStatus;
  label: string;
}) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.min(100, Math.max(0, score));
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;
  const strokeColor =
    status === 'sain' ? '#059669' : status === 'modere' ? '#D97706' : '#E11D48';

  return (
    <div className="relative flex h-40 w-40 items-center justify-center">
      <svg className="h-40 w-40 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          className="stroke-slate-200 dark:stroke-slate-800"
          strokeWidth="10"
        />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-300 ease-out motion-reduce:transition-none"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
          {clampedScore}
        </span>
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          / 100
        </span>
        <span className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          {label}
        </span>
      </div>
    </div>
  );
}
