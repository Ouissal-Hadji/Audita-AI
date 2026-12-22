'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  FileCheck2,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import { AuditaLogo } from '@/components/AuditaLogo';
import { useFinance } from '@/context/FinanceContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const { theme, setTheme, toggleTheme } = useTheme();
  const { user, logout } = useFinance();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  if (pathname === '/auth') {
    return (
      <div
        className={`min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50 ${
          lang === 'ar' ? 'font-arabic' : 'font-sans'
        }`}
      >
        {children}
      </div>
    );
  }

  const navItems = [
    { href: '/', label: t.nav.overview, icon: LayoutDashboard },
    {
      href: '/comptabilite',
      label: lang === 'ar' ? 'المحاسبة' : 'Comptabilité',
      icon: BookOpen,
    },
    { href: '/scanner', label: t.nav.scanner, icon: FileCheck2 },
    { href: '/diagnostic', label: t.nav.diagnostic, icon: Gauge },
    {
      href: '/settings',
      label: lang === 'ar' ? 'الأمان' : 'Sécurité',
      icon: ShieldCheck,
    },
  ];

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      router.replace('/auth');
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const renderNavContent = () => (
    <>
      <div>
        <Link
          href="/"
          className="inline-block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
        >
          <AuditaLogo lang={lang} />
        </Link>

        <nav className="mt-8 space-y-2" aria-label="Navigation principale">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3.5 rounded-xl border px-4 py-3 text-base font-semibold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  isActive
                    ? 'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300'
                    : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        {user ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <User
                className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {user.fullName}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {user.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isLoggingOut ? t.nav.loggingOut : t.nav.logout}</span>
            </button>
          </div>
        ) : null}

        {/* Theme Switcher */}
        <div
          className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
          role="group"
          aria-label={t.nav.themeLabel}
        >
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              theme === 'light'
                ? 'border border-slate-200 bg-white font-semibold text-teal-800'
                : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Sun className="h-4 w-4" aria-hidden="true" />
            <span>{t.nav.themeLight}</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              theme === 'dark'
                ? 'border border-slate-700 bg-slate-900 font-semibold text-teal-300'
                : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Moon className="h-4 w-4" aria-hidden="true" />
            <span>{t.nav.themeDark}</span>
          </button>
        </div>

        {/* Language Switcher */}
        <div
          className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
          role="group"
          aria-label={t.nav.languageLabel}
        >
          <button
            type="button"
            onClick={() => setLang('fr')}
            className={`rounded-lg py-2 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              lang === 'fr'
                ? 'border border-slate-200 bg-white font-semibold text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300'
                : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            FR
          </button>
          <button
            type="button"
            onClick={() => setLang('ar')}
            className={`rounded-lg py-2 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              lang === 'ar'
                ? 'border border-slate-200 bg-white font-semibold text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300'
                : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            العربية
          </button>
        </div>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          {t.brand.complianceFooter}
        </p>
      </div>
    </>
  );

  return (
    <div
      className={`min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50 flex flex-col lg:flex-row ${
        lang === 'ar' ? 'font-arabic' : 'font-sans'
      }`}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 shrink-0 flex-col justify-between border-e border-slate-200 bg-white p-5 sticky top-0 h-screen dark:border-slate-800 dark:bg-slate-900">
        {renderNavContent()}
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
        <Link
          href="/"
          className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
        >
          <AuditaLogo lang={lang} compact />
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t.nav.themeLight : t.nav.themeDark}
            className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setLang(lang === 'fr' ? 'ar' : 'fr')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            {lang === 'fr' ? 'العربية' : 'FR'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label={t.nav.openMenu}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label={t.nav.closeMenu}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-900/50"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between border-e border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label={t.nav.closeMenu}
              className="absolute top-4 end-4 rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {renderNavContent()}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-[1280px]">{children}</div>
      </main>
    </div>
  );
}
