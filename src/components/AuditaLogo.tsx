'use client';

import React from 'react';
import type { Lang } from '@/lib/scfValidator';
import { TRANSLATIONS } from '@/lib/translations';

interface AuditaLogoProps {
  lang?: Lang;
  compact?: boolean;
  size?: 'md' | 'lg';
}

export function AuditaLogo({
  lang = 'fr',
  compact = false,
  size = 'md',
}: AuditaLogoProps) {
  const t = TRANSLATIONS[lang];
  const boxSize = size === 'lg' ? 'h-14 w-14 rounded-xl' : 'h-11 w-11 rounded-xl';
  const svgSize = size === 'lg' ? 'h-9 w-9' : 'h-7 w-7';

  return (
    <div className="flex items-center gap-3.5 select-none">
      <div
        className={`relative flex ${boxSize} shrink-0 items-center justify-center bg-teal-700 ring-1 ring-teal-900/15`}
      >
        <svg
          viewBox="0 0 48 48"
          className={svgSize}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M24 7L38 12.5V23.5C38 32.2 31.9 39.2 24 41.5C16.1 39.2 10 32.2 10 23.5V12.5L24 7Z"
            fill="white"
            fillOpacity="0.16"
            stroke="white"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 20.5H31.5"
            stroke="#A7F3D0"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M17.5 25.5L22.2 30.2L31.5 19.5"
            stroke="#FFFFFF"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {!compact ? (
        <div className="flex flex-col leading-tight">
          <div className="flex items-center gap-2">
            <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {t.brand.name}
            </span>
            <span className="rounded-lg bg-teal-700 px-2 py-0.5 text-xs font-bold tracking-wide text-white">
              {t.brand.aiBadge}
            </span>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t.brand.tagline}
          </span>
        </div>
      ) : null}
    </div>
  );
}
