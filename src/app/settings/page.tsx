'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useFinance } from '@/context/FinanceContext';
import { useLanguage } from '@/context/LanguageContext';

const COPY = {
  fr: {
    title: 'Sécurité du compte',
    subtitle:
      'Changez votre mot de passe. Le compte reste le même : votre historique de factures et de diagnostics est conservé.',
    cardTitle: 'Changer le mot de passe',
    current: 'Mot de passe actuel',
    newPassword: 'Nouveau mot de passe',
    confirm: 'Confirmer le nouveau mot de passe',
    rules:
      'Au moins 12 caractères. Les mots de passe par défaut connus (Admin123, password, changeme...) sont refusés.',
    submit: 'Mettre à jour le mot de passe',
    submitting: 'Mise à jour...',
    success:
      'Mot de passe mis à jour. C’est désormais le seul mot de passe valide pour ce compte.',
    mismatch: 'Les deux nouveaux mots de passe ne correspondent pas.',
    account: 'Compte connecté',
    errors: {
      UNAUTHENTICATED: 'Votre session a expiré. Reconnectez-vous.',
      INVALID_CURRENT_PASSWORD: 'Le mot de passe actuel est incorrect.',
      WEAK_PASSWORD: 'Le nouveau mot de passe doit contenir au moins 12 caractères.',
      PASSWORD_TOO_LONG: 'Le nouveau mot de passe est trop long (72 octets maximum).',
      DEFAULT_PASSWORD:
        'Ce mot de passe fait partie des mots de passe par défaut connus. Choisissez-en un autre.',
      PASSWORD_UNCHANGED: 'Le nouveau mot de passe doit être différent de l’actuel.',
      GENERIC_ERROR: 'La mise à jour a échoué. Réessayez dans un instant.',
    },
  },
  ar: {
    title: 'أمان الحساب',
    subtitle:
      'غيّر كلمة المرور. يبقى الحساب نفسه: يُحفظ سجل الفواتير والتشخيصات.',
    cardTitle: 'تغيير كلمة المرور',
    current: 'كلمة المرور الحالية',
    newPassword: 'كلمة المرور الجديدة',
    confirm: 'تأكيد كلمة المرور الجديدة',
    rules:
      '12 حرفًا على الأقل. تُرفض كلمات المرور الافتراضية المعروفة (Admin123، password، changeme...).',
    submit: 'تحديث كلمة المرور',
    submitting: 'جارٍ التحديث...',
    success: 'تم تحديث كلمة المرور. أصبحت الآن كلمة المرور الوحيدة الصالحة لهذا الحساب.',
    mismatch: 'كلمتا المرور الجديدتان غير متطابقتين.',
    account: 'الحساب المتصل',
    errors: {
      UNAUTHENTICATED: 'انتهت صلاحية الجلسة. سجّل الدخول من جديد.',
      INVALID_CURRENT_PASSWORD: 'كلمة المرور الحالية غير صحيحة.',
      WEAK_PASSWORD: 'يجب أن تتكون كلمة المرور الجديدة من 12 حرفًا على الأقل.',
      PASSWORD_TOO_LONG: 'كلمة المرور الجديدة طويلة جدًا (72 بايت كحد أقصى).',
      DEFAULT_PASSWORD: 'كلمة المرور هذه من كلمات المرور الافتراضية المعروفة. اختر غيرها.',
      PASSWORD_UNCHANGED: 'يجب أن تختلف كلمة المرور الجديدة عن الحالية.',
      GENERIC_ERROR: 'فشل التحديث. أعد المحاولة بعد قليل.',
    },
  },
} as const;

export default function SettingsPage() {
  const { lang } = useLanguage();
  const { user } = useFinance();
  const copy = COPY[lang === 'ar' ? 'ar' : 'fr'];

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword !== confirmPassword) {
      setErrorMsg(copy.mismatch);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        const key = (data.error ?? 'GENERIC_ERROR') as keyof typeof copy.errors;
        setErrorMsg(copy.errors[key] ?? copy.errors.GENERIC_ERROR);
        return;
      }

      setSuccessMsg(copy.success);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setErrorMsg(copy.errors.GENERIC_ERROR);
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldClass =
    'h-12 w-full rounded-xl border border-slate-300 bg-white ps-11 pe-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-50';

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            {copy.title}
          </h1>
          <p className="mt-1.5 text-base text-slate-600 dark:text-slate-300">
            {copy.subtitle}
          </p>
        </div>
      </header>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <h2 className="flex items-center gap-2.5 text-lg font-bold text-slate-900 dark:text-slate-50">
          <KeyRound
            className="h-5 w-5 text-teal-700 dark:text-teal-400"
            aria-hidden="true"
          />
          {copy.cardTitle}
        </h2>

        {user ? (
          <p className="mt-2 text-sm font-medium text-slate-500 dark:text-slate-400">
            {copy.account} : {user.email}
          </p>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {successMsg ? (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
          >
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            <span>{successMsg}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="settings-current-password"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {copy.current}
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="pointer-events-none absolute top-1/2 start-3.5 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="settings-current-password"
                name="currentPassword"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="settings-new-password"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {copy.newPassword}
            </label>
            <div className="relative mt-1.5">
              <KeyRound
                className="pointer-events-none absolute top-1/2 start-3.5 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="settings-new-password"
                name="newPassword"
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={fieldClass}
              />
            </div>
            <p className="mt-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              {copy.rules}
            </p>
          </div>

          <div>
            <label
              htmlFor="settings-confirm-password"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {copy.confirm}
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="pointer-events-none absolute top-1/2 start-3.5 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="settings-confirm-password"
                name="confirmPassword"
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 h-12 w-full rounded-xl bg-teal-700 px-5 text-base font-semibold text-white transition-colors duration-150 hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            {isSubmitting ? copy.submitting : copy.submit}
          </button>
        </form>
      </section>
    </div>
  );
}
