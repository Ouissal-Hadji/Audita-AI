import type { Metadata } from 'next';
import { Cairo, Inter } from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import { FinanceProvider } from '@/context/FinanceContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  variable: '--font-cairo',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Audita AI | أوديتا AI : Auditeur Financier SCF',
  description:
    'Assistant bilingue (FR/AR) d’audit comptable et de diagnostic financier conforme au SCF algérien (Loi 07-11).',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      dir="ltr"
      className={`${inter.variable} ${cairo.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
        <ThemeProvider>
          <LanguageProvider>
            <FinanceProvider>
              <AppShell>{children}</AppShell>
            </FinanceProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
