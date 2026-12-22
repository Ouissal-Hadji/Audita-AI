'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FileCheck2,
  Gauge,
  Scale,
  ScanLine,
  Search,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '@/components/KpiCard';
import { useFinance } from '@/context/FinanceContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { formatDZD, type InvoiceType } from '@/lib/scfValidator';

const DONUT_COLORS = ['#0F766E', '#14B8A6', '#334155', '#64748B', '#94A3B8'];

const MONTH_LABELS_FR = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];
const MONTH_LABELS_AR = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function formatMonthLabel(ym: string, lang: 'fr' | 'ar'): string {
  const parts = ym.split('-');
  if (parts.length !== 2) return ym;
  const monthIdx = Number(parts[1]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return ym;
  const names = lang === 'ar' ? MONTH_LABELS_AR : MONTH_LABELS_FR;
  return `${names[monthIdx]} ${parts[0].slice(2)}`;
}

interface LedgerTotals {
  produits: number;
  charges: number;
  resultat: number;
  tva: { collectee: number; deductible: number; net: number; aPayer: number; credit: number };
  equilibre: boolean;
  ecritures: number;
  brouillons: number;
  produitsCount?: number;
  chargesCount?: number;
  series: Array<{ mois: string; produits: number; charges: number }>;
  chargesParCompte?: Array<{ compte: string; libelle: string; montant: number }>;
  dossier?: { id: string; raison_sociale: string } | null;
  exercice?: { id: string; libelle: string } | null;
}

export default function DashboardPage() {
  const { lang, t } = useLanguage();
  const { theme } = useTheme();
  const { invoices, diagnostics, activeDiagnostic, isLoading, hydrated, deleteInvoice } =
    useFinance();

  const [typeFilter, setTypeFilter] = useState<'all' | InvoiceType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [ledger, setLedger] = useState<LedgerTotals | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/acc/dashboard')
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!cancelled && data) setLedger(data as LedgerTotals);
      })
      .catch(() => {
        // Le tableau de bord retombe sur des zéros si la comptabilité n'est pas encore ouverte.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isDark = theme === 'dark';

  const stats = useMemo(() => {
    // Les chiffres du tableau de bord viennent du grand livre, pas des factures.
    const totalRevenues = ledger?.produits ?? 0;
    const totalExpenses = ledger?.charges ?? 0;
    const tvaCollectee = ledger?.tva?.collectee ?? 0;
    const tvaDeductible = ledger?.tva?.deductible ?? 0;
    const netTva = ledger?.tva?.net ?? 0;
    return {
      totalRevenues,
      totalExpenses,
      revenueCount: ledger?.produitsCount ?? 0,
      expenseCount: ledger?.chargesCount ?? 0,
      tvaCollectee,
      tvaDeductible,
      netTva,
    };
  }, [ledger]);

  const monthlyData = useMemo(() => {
    const series: Array<{ mois: string; produits: number; charges: number }> = ledger?.series ?? [];
    return series.map((item) => ({
      monthKey: item.mois,
      revenus: item.produits,
      depenses: item.charges,
      label: formatMonthLabel(item.mois, lang),
    }));
  }, [ledger, lang]);

  const expenseBreakdown = useMemo(() => {
    const rows: Array<{ compte: string; libelle: string; montant: number }> =
      ledger?.chargesParCompte ?? [];
    const sum = rows.reduce((acc, row) => acc + row.montant, 0);
    return rows.map((row) => ({
      name: row.libelle || row.compte,
      value: row.montant,
      percent: sum > 0 ? Math.round((row.montant / sum) * 100) : 0,
    }));
  }, [ledger]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (typeFilter !== 'all' && inv.type !== typeFilter) return false;
      if (!q) return true;
      const inVendor = inv.vendor.toLowerCase().includes(q);
      const inCategory = inv.category.toLowerCase().includes(q);
      const inAccounts = inv.journalEntries.some((entry) =>
        entry.account.toLowerCase().includes(q)
      );
      return inVendor || inCategory || inAccounts;
    });
  }, [invoices, typeFilter, searchQuery]);

  const handleDeleteInvoice = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteInvoice(id);
    } finally {
      setDeletingId(null);
    }
  };

  const vatTone =
    stats.netTva > 0 ? 'warning' : stats.netTva < 0 ? 'positive' : 'neutral';
  const vatBadge =
    stats.netTva > 0
      ? t.overview.vatToPay
      : stats.netTva < 0
      ? t.overview.vatCredit
      : t.overview.vatBalanced;

  // Le score de santé ne s'affiche que si le diagnostic porte sur le dossier courant :
  // un bilan d'une autre société n'a rien à faire sur ce tableau de bord.
  const dossierNom = ledger?.dossier?.raison_sociale?.trim() ?? '';
  const diagnosticDuDossier = Boolean(
    activeDiagnostic &&
      dossierNom &&
      activeDiagnostic.companyName.trim().toLowerCase() === dossierNom.toLowerCase()
  );

  const healthTone = !activeDiagnostic
    ? 'neutral'
    : activeDiagnostic.status === 'sain'
    ? 'positive'
    : activeDiagnostic.status === 'modere'
    ? 'warning'
    : 'negative';

  const isBrandNewUser =
    !isLoading &&
    invoices.length === 0 &&
    diagnostics.length === 0 &&
    (ledger?.ecritures ?? 0) === 0;

  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
    borderRadius: '10px',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.06)',
    color: isDark ? '#F8FAFC' : '#0F172A',
    fontSize: '13px',
  };

  return (
    <div className="space-y-6">
      {/* Top Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl">
            {t.overview.title}
          </h1>
          <p className="mt-1.5 max-w-[70ch] text-base text-slate-600 dark:text-slate-300">
            {t.overview.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/scanner"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 text-base font-semibold text-white transition-colors duration-150 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <FileCheck2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.overview.ctaScan}</span>
          </Link>
          <Link
            href="/diagnostic"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <Gauge className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.overview.ctaDiagnostic}</span>
          </Link>
        </div>
      </div>

      {/* Welcome Onboarding Empty State for New Users */}
      {isBrandNewUser ? (
        <section className="rounded-xl border border-teal-200 bg-white p-6 dark:border-teal-500/30 dark:bg-slate-900 sm:p-8">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            {t.overview.welcomeTitle}
          </h2>
          <p className="mt-1.5 max-w-[70ch] text-base text-slate-600 dark:text-slate-300">
            {t.overview.welcomeSubtitle}
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Link
              href="/scanner"
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-6 transition-colors duration-150 hover:border-teal-600 hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-teal-500 dark:hover:bg-teal-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <div className="flex items-center gap-3">
                <ScanLine
                  className="h-6 w-6 shrink-0 text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                  {t.overview.welcomeScanTitle}
                </h3>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {t.overview.welcomeScanDesc}
              </p>
            </Link>

            <Link
              href="/diagnostic"
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-6 transition-colors duration-150 hover:border-teal-600 hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-teal-500 dark:hover:bg-teal-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <div className="flex items-center gap-3">
                <Gauge
                  className="h-6 w-6 shrink-0 text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                  {t.overview.welcomeDiagTitle}
                </h3>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {t.overview.welcomeDiagDesc}
              </p>
            </Link>
          </div>
        </section>
      ) : null}

      {/* 4-Column KPI Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={t.overview.kpiRevenues}
          value={formatDZD(stats.totalRevenues, lang)}
          subtitle={t.overview.entriesCount(stats.revenueCount)}
          icon={TrendingUp}
          tone="positive"
        />
        <KpiCard
          title={t.overview.kpiExpenses}
          value={formatDZD(stats.totalExpenses, lang)}
          subtitle={t.overview.entriesCount(stats.expenseCount)}
          icon={TrendingDown}
          tone="negative"
        />
        <KpiCard
          title={t.overview.kpiVat}
          value={formatDZD(Math.abs(stats.netTva), lang)}
          subtitle={`${t.overview.vatCollectedSub} ${formatDZD(stats.tvaCollectee, lang)} · ${t.overview.vatDeductibleSub} ${formatDZD(stats.tvaDeductible, lang)}`}
          icon={Scale}
          tone={vatTone}
          badgeText={vatBadge}
        />
        <KpiCard
          title={t.overview.kpiHealth}
          value={
            diagnosticDuDossier && activeDiagnostic
              ? `${activeDiagnostic.healthScore} / 100`
              : t.overview.noHealthScore
          }
          subtitle={
            diagnosticDuDossier && activeDiagnostic
              ? dossierNom || t.overview.noHealthSub
              : [dossierNom, t.overview.noHealthSub].filter(Boolean).join(' · ')
          }
          icon={ShieldCheck}
          tone={diagnosticDuDossier ? healthTone : 'neutral'}
          badgeText={
            diagnosticDuDossier && activeDiagnostic
              ? t.status[activeDiagnostic.status]
              : undefined
          }
        />
      </section>

      {/* 2-Column Charts Grid */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Monthly Bar Chart */}
        <article className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                {t.overview.cashflowTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {lang === 'ar'
                  ? 'المبالغ خارج الرسم من دفتر الأستاذ، شهرياً'
                  : 'Montants HT du grand livre, mois par mois'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-sm font-medium text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-emerald-500" aria-hidden="true" />
                {t.overview.cashflowLegendRev}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-rose-500" aria-hidden="true" />
                {t.overview.cashflowLegendExp}
              </span>
            </div>
          </div>

          {monthlyData.length === 0 ? (
            <div className="mt-6 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-base text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              {isLoading ? t.overview.loadingData : t.overview.emptyCashflowHint}
            </div>
          ) : (
            <div className="mt-5 h-72 w-full" dir="ltr">
              {hydrated ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData} barGap={6}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={isDark ? '#1E293B' : '#E2E8F0'}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: isDark ? '#94A3B8' : '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: isDark ? '#94A3B8' : '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(val: number) =>
                        val >= 1000 ? `${Math.round(val / 1000)}k` : `${val}`
                      }
                    />
                    <Tooltip
                      formatter={(value) => formatDZD(Number(value ?? 0), lang)}
                      contentStyle={tooltipStyle}
                    />
                    <Bar
                      dataKey="revenus"
                      name={t.overview.cashflowLegendRev}
                      fill="#10B981"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                    <Bar
                      dataKey="depenses"
                      name={t.overview.cashflowLegendExp}
                      fill="#F43F5E"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full rounded-xl bg-slate-50 dark:bg-slate-950" />
              )}
            </div>
          )}
        </article>

        {/* Right: Expenses Breakdown Donut */}
        <article className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              {t.overview.expensesChartTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {lang === 'ar'
                ? 'توزيع الأعباء حسب الحساب من دفتر الأستاذ'
                : 'Ventilation des charges par compte, issue du grand livre'}
            </p>
          </div>

          {expenseBreakdown.length === 0 ? (
            <div className="mt-6 flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-base text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              {isLoading ? t.overview.loadingData : t.overview.noExpensesChart}
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="h-52 w-full" dir="ltr">
                {hydrated ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expenseBreakdown}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={86}
                        paddingAngle={3}
                      >
                        {expenseBreakdown.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => formatDZD(Number(value ?? 0), lang)}
                        contentStyle={tooltipStyle}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full w-full rounded-xl bg-slate-50 dark:bg-slate-950" />
                )}
              </div>

              <ul className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                {expenseBreakdown.map((item, idx) => (
                  <li
                    key={item.name}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-3 w-3 shrink-0 rounded-sm"
                        style={{
                          backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                        }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-slate-50">
                        {formatDZD(item.value, lang)}
                      </span>
                      <span className="w-10 text-end text-slate-500 dark:text-slate-400">
                        {item.percent}%
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      </section>

      {/* Bottom Card: Recent SCF Journal */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              {t.overview.journalTitle}
            </h2>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-sm font-semibold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {filteredInvoices.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
              role="group"
              aria-label={t.overview.colType}
            >
              {(
                [
                  { id: 'all', label: t.overview.filterAll },
                  { id: 'depense', label: t.overview.filterExpenses },
                  { id: 'revenu', label: t.overview.filterRevenues },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    typeFilter === tab.id
                      ? 'border border-slate-200 bg-white font-semibold text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300'
                      : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.overview.searchPlaceholder}
                className="h-11 w-full sm:w-72 rounded-xl border border-slate-300 bg-white ps-10 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[780px] border-collapse text-start text-[15px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-sm font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3.5 text-start">{t.overview.colDate}</th>
                <th className="px-4 py-3.5 text-start">{t.overview.colParty}</th>
                <th className="px-4 py-3.5 text-start">{t.overview.colCategory}</th>
                <th className="px-4 py-3.5 text-start">{t.overview.colType}</th>
                <th className="px-4 py-3.5 text-end">{t.overview.colHT}</th>
                <th className="px-4 py-3.5 text-end">{t.overview.colTVA}</th>
                <th className="px-4 py-3.5 text-end">{t.overview.colTTC}</th>
                <th className="px-4 py-3.5 text-start">{t.overview.colAccounts}</th>
                <th className="px-3 py-3.5 text-center">{t.overview.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-base text-slate-500 dark:text-slate-400"
                  >
                    {isLoading ? t.overview.loadingData : t.overview.emptyJournal}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const uniqueCodes = Array.from(
                    new Set(
                      inv.journalEntries.map((entry) => entry.account).filter(Boolean)
                    )
                  );
                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {inv.date}
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-900 dark:text-slate-100">
                        {inv.vendor}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-300">
                        {inv.category}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
                            inv.type === 'revenu'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                          }`}
                        >
                          {inv.type === 'revenu'
                            ? t.overview.typeRevenue
                            : t.overview.typeExpense}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-end text-sm text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
                        {formatDZD(inv.amountHT, lang)}
                      </td>
                      <td className="px-4 py-4 text-end text-sm text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {formatDZD(inv.tvaAmount, lang)}
                      </td>
                      <td className="px-4 py-4 text-end text-sm font-bold text-slate-900 dark:text-slate-50 tabular-nums whitespace-nowrap">
                        {formatDZD(inv.amountTTC, lang)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {uniqueCodes.map((code) => (
                            <span
                              key={code}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              {code}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-4 text-center">
                        <button
                          type="button"
                          disabled={deletingId === inv.id}
                          onClick={() => handleDeleteInvoice(inv.id)}
                          title={t.overview.deleteConfirmTitle}
                          aria-label={`${t.overview.deleteConfirmTitle} : ${inv.vendor}`}
                          className="rounded-xl p-2 text-slate-400 transition-colors duration-150 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
