'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Lock, Mail, Moon, Sun, User } from 'lucide-react';
import { AuditaLogo } from '@/components/AuditaLogo';
import { useFinance } from '@/context/FinanceContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';

const NOTE = {
  fr: 'Chaque compte a son propre espace : vos dossiers, vos écritures et vos pièces ne sont visibles que par vous.',
  ar: 'لكل حساب مساحته الخاصة: ملفاتك وقيودك ومستنداتك لا يراها غيرك.',
} as const;

type AuthMode = 'signin' | 'register';

export default function AuthPage() {
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { refreshData } = useFinance();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const mapErrorCode = (code?: string): string => {
    const errors = t.auth.errors;
    if (code && code in errors) {
      return errors[code as keyof typeof errors];
    }
    return errors.GENERIC_ERROR;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    if (mode === 'register' && fullName.trim().length < 2) {
      setErrorMsg(t.auth.errors.INVALID_NAME);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg(t.auth.errors.INVALID_EMAIL);
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setErrorMsg(t.auth.errors.WEAK_PASSWORD);
      return;
    }
    if (mode === 'signin' && password.length === 0) {
      setErrorMsg(t.auth.errors.INVALID_CREDENTIALS);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(
        mode === 'register' ? '/api/auth/register' : '/api/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            mode === 'register'
              ? { fullName: fullName.trim(), email: email.trim(), password }
              : { email: email.trim(), password }
          ),
        }
      );

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(mapErrorCode(data.error));
        return;
      }

      await refreshData();
      // Un compte neuf n'a pas encore de dossier : la comptabilité ouvre
      // directement le formulaire de création du premier dossier.
      router.replace(mode === 'register' ? '/comptabilite' : '/');
      router.refresh();
    } catch {
      setErrorMsg(t.auth.errors.GENERIC_ERROR);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-6 dark:bg-slate-950 sm:px-6 lg:px-8">
      {/* Top Controls */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
        <AuditaLogo lang={lang} size="lg" />

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t.nav.themeLight : t.nav.themeDark}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5 text-slate-600" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {theme === 'dark' ? t.nav.themeLight : t.nav.themeDark}
            </span>
          </button>

          <div
            className="grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800"
            role="group"
            aria-label={t.nav.languageLabel}
          >
            <button
              type="button"
              onClick={() => setLang('fr')}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                lang === 'fr'
                  ? 'bg-white font-semibold text-teal-800 dark:bg-slate-900 dark:text-teal-300'
                  : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                lang === 'ar'
                  ? 'bg-white font-semibold text-teal-800 dark:bg-slate-900 dark:text-teal-300'
                  : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              العربية
            </button>
          </div>
        </div>
      </div>

      {/* Centered Auth Card */}
      <div className="mx-auto my-8 w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div
          className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
          role="tablist"
        >
          {(['signin', 'register'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => {
                setMode(value);
                setErrorMsg(null);
              }}
              className={`h-10 rounded-lg text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                mode === value
                  ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {value === 'signin' ? t.auth.tabSignIn : t.auth.tabRegister}
            </button>
          ))}
        </div>

        <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
          {mode === 'signin' ? t.auth.titleSignIn : t.auth.titleRegister}
        </h1>
        <p className="mt-2 text-base text-slate-600 dark:text-slate-300">
          {t.auth.subtitle}
        </p>

        {errorMsg ? (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' ? (
            <div>
              <label
                htmlFor="auth-full-name"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                {t.auth.fullNameLabel}
              </label>
              <div className="relative mt-1.5">
                <User
                  className="pointer-events-none absolute top-1/2 start-3.5 h-5 w-5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-full-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.auth.fullNamePlaceholder}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white ps-11 pe-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
                />
              </div>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.auth.emailLabel}
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute top-1/2 start-3.5 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white ps-11 pe-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.auth.passwordLabel}
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="pointer-events-none absolute top-1/2 start-3.5 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="auth-password"
                type="password"
                required
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white ps-11 pe-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 h-12 w-full rounded-xl bg-teal-700 px-5 text-base font-semibold text-white transition-colors duration-150 hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            {isSubmitting
              ? t.auth.submitting
              : mode === 'signin'
                ? t.auth.submitSignIn
                : t.auth.submitRegister}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === 'signin' ? 'register' : 'signin');
            setErrorMsg(null);
          }}
          className="mt-4 w-full text-sm font-semibold text-teal-800 underline-offset-4 hover:underline dark:text-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
        >
          {mode === 'signin' ? t.auth.tabRegister : t.auth.tabSignIn}
        </button>

        <p className="mt-5 border-t border-slate-200 pt-4 text-sm font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {lang === 'ar' ? NOTE.ar : NOTE.fr}
        </p>
      </div>

      <p className="text-center text-xs font-medium text-slate-500 dark:text-slate-400">
        {t.brand.complianceFooter}
      </p>
    </div>
  );
}
