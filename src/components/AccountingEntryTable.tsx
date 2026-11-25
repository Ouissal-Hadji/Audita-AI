'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { findScfAccount, SCF_ACCOUNTS } from '@/data/scfAccounts';
import {
  formatDZD,
  type JournalEntryLine,
  type Lang,
  type ValidationResult,
} from '@/lib/scfValidator';
import { TRANSLATIONS } from '@/lib/translations';

interface AccountingEntryTableProps {
  entries: JournalEntryLine[];
  lang: Lang;
  validation: ValidationResult;
  onChange: (nextEntries: JournalEntryLine[]) => void;
}

export function AccountingEntryTable({
  entries,
  lang,
  validation,
  onChange,
}: AccountingEntryTableProps) {
  const t = TRANSLATIONS[lang];

  const handleAccountChange = (index: number, rawAccount: string) => {
    const matched = findScfAccount(rawAccount);
    const next = entries.map((line, i) => {
      if (i !== index) return line;
      return {
        ...line,
        account: rawAccount,
        labelFr: matched ? matched.labelFr : line.labelFr,
        labelAr: matched ? matched.labelAr : line.labelAr,
      };
    });
    onChange(next);
  };

  const handleLabelChange = (index: number, value: string) => {
    const next = entries.map((line, i) => {
      if (i !== index) return line;
      return lang === 'ar' ? { ...line, labelAr: value } : { ...line, labelFr: value };
    });
    onChange(next);
  };

  const handleAmountChange = (
    index: number,
    field: 'debit' | 'credit',
    rawValue: string
  ) => {
    const numeric = Math.max(0, Number(rawValue) || 0);
    const next = entries.map((line, i) => {
      if (i !== index) return line;
      if (field === 'debit') {
        return { ...line, debit: numeric, credit: numeric > 0 ? 0 : line.credit };
      }
      return { ...line, credit: numeric, debit: numeric > 0 ? 0 : line.debit };
    });
    onChange(next);
  };

  const handleAddLine = () => {
    onChange([
      ...entries,
      { account: '', labelFr: '', labelAr: '', debit: 0, credit: 0 },
    ]);
  };

  const handleDeleteLine = (index: number) => {
    if (entries.length <= 1) return;
    onChange(entries.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
          {t.scanner.journalTitle}
        </h3>
        <button
          type="button"
          onClick={handleAddLine}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t.scanner.addLine}</span>
        </button>
      </div>

      <datalist id="scf-accounts-datalist">
        {SCF_ACCOUNTS.map((acc) => (
          <option
            key={acc.code}
            value={acc.code}
            label={`${acc.code} · ${lang === 'ar' ? acc.labelAr : acc.labelFr}`}
          />
        ))}
      </datalist>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full min-w-[620px] border-collapse text-start text-[15px]">
          <thead className="border-b border-slate-200 bg-slate-50 text-sm font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
            <tr>
              <th className="px-3.5 py-3 text-start w-28">{t.scanner.colAccount}</th>
              <th className="px-3.5 py-3 text-start">{t.scanner.colLabel}</th>
              <th className="px-3.5 py-3 text-end w-36">{t.scanner.colDebit}</th>
              <th className="px-3.5 py-3 text-end w-36">{t.scanner.colCredit}</th>
              <th className="px-2 py-3 w-12" aria-label={t.overview.colAction} />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
            {entries.map((line, index) => (
              <tr key={index} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-3 py-2.5">
                  <input
                    type="text"
                    list="scf-accounts-datalist"
                    value={line.account}
                    onChange={(e) => handleAccountChange(index, e.target.value)}
                    placeholder="380"
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                  />
                </td>
                <td className="px-3 py-2.5">
                  <input
                    type="text"
                    value={lang === 'ar' ? line.labelAr : line.labelFr}
                    onChange={(e) => handleLabelChange(index, e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100"
                  />
                </td>
                <td className="px-3 py-2.5">
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={line.debit}
                    onChange={(e) => handleAmountChange(index, 'debit', e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-end text-sm font-semibold text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                  />
                </td>
                <td className="px-3 py-2.5">
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={line.credit}
                    onChange={(e) => handleAmountChange(index, 'credit', e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-end text-sm font-semibold text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                  />
                </td>
                <td className="px-2 py-2.5 text-center">
                  <button
                    type="button"
                    disabled={entries.length <= 1}
                    onClick={() => handleDeleteLine(index)}
                    aria-label={t.overview.deleteConfirmTitle}
                    className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-slate-200 bg-slate-50 text-sm font-semibold dark:border-slate-800 dark:bg-slate-950/60">
            <tr>
              <td
                colSpan={2}
                className="px-3.5 py-3 text-start text-slate-700 dark:text-slate-200"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    {validation.isBalanced
                      ? t.scanner.balancedBadge
                      : t.scanner.unbalancedBadge}
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
                      validation.isBalanced
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                    }`}
                  >
                    {t.scanner.difference} : {formatDZD(Math.abs(validation.balanceDiff), lang)}
                  </span>
                </div>
              </td>
              <td className="px-3.5 py-3 text-end text-slate-900 dark:text-slate-50 tabular-nums">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.scanner.totalDebit}
                </div>
                <div>{formatDZD(validation.totalDebit, lang)}</div>
              </td>
              <td className="px-3.5 py-3 text-end text-slate-900 dark:text-slate-50 tabular-nums">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.scanner.totalCredit}
                </div>
                <div>{formatDZD(validation.totalCredit, lang)}</div>
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
