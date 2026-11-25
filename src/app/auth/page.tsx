'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Lock, Mail, Moon, Sun, User } from 'lucide-react';
import { AuditaLogo } from '@/components/AuditaLogo';
import { useFinance } from '@/context/FinanceContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';

type AuthMode = 'login' | 'register';

export default function AuthPage() {
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { refreshData } = useFinance();

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('admin@gmail.com');
  const [password, setPassword] = useState('Admin123');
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
    if (password.length < 6) {
      setErrorMsg(t.auth.errors.WEAK_PASSWORD);
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint =
        mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { fullName: fullName.trim(), email: email.trim(), password }
          : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(mapErrorCode(data.error));
        return;
      }

      await refreshData();
      router.replace('/');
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
            aria-label={
              theme === 'dark' ? t.nav.themeLight : t.nav.themeDark
            }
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
          className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              if (!email) setEmail('admin@gmail.com');
              if (!password) setPassword('Admin123');
            }}
            className={`rounded-lg py-2.5 text-base font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              mode === 'login'
                ? 'border border-slate-200 bg-white text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {t.auth.tabSignIn}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
              if (email === 'admin@gmail.com') setEmail('');
              if (password === 'Admin123') setPassword('');
            }}
            className={`rounded-lg py-2.5 text-base font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
              mode === 'register'
                ? 'border border-slate-200 bg-white text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {t.auth.tabRegister}
          </button>
        </div>

        <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
          {mode === 'login' ? t.auth.titleSignIn : t.auth.titleRegister}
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
                htmlFor="auth-fullname"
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
                  id="auth-fullname"
                  type="text"
                  required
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
                minLength={6}
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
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
              : mode === 'login'
              ? t.auth.submitSignIn
              : t.auth.submitRegister}
          </button>
        </form>
      </div>

      <p className="text-center text-xs font-medium text-slate-500 dark:text-slate-400">
        {t.brand.complianceFooter}
      </p>
    </div>
  );
}
