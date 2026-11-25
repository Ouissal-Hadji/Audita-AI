import { findScfAccount } from '@/data/scfAccounts';
import type {
  BalanceSheetInput,
  ComputedRatio,
  FinancialAnalysisResult,
  RatioStatus,
} from '@/lib/ratios';

export type Lang = 'fr' | 'ar';
export type InvoiceType = 'depense' | 'revenu';
export type TvaRate = 19 | 9 | 0;

export interface JournalEntryLine {
  account: string;
  labelFr: string;
  labelAr: string;
  debit: number;
  credit: number;
}

export interface ScannedInvoicePayload {
  vendor: string;
  date: string;
  type: InvoiceType;
  category: string;
  amountHT: number;
  tvaRate: TvaRate;
  tvaAmount: number;
  amountTTC: number;
  currency: 'DZD';
  scfRuleNoteFr: string;
  scfRuleNoteAr: string;
  journalEntries: JournalEntryLine[];
}

export interface ValidationWarning {
  code:
    | 'UNBALANCED_JOURNAL'
    | 'INVALID_AMOUNTS'
    | 'TVA_RATE_MISMATCH'
    | 'SCF_600_ON_PURCHASE'
    | 'SCF_MISSING_STOCK_30'
    | 'SCF_IMMOB_REQUIRES_404'
    | 'SCF_IMMOB_REQUIRES_44562'
    | 'UNKNOWN_SCF_ACCOUNT';
  messageFr: string;
  messageAr: string;
}

export interface ValidationResult {
  isBalanced: boolean;
  isAmountsValid: boolean;
  isValid: boolean;
  totalDebit: number;
  totalCredit: number;
  balanceDiff: number;
  warnings: ValidationWarning[];
}

export interface InvoiceRecord extends ScannedInvoicePayload {
  id: string;
  createdAt: string;
  source: 'demo' | 'preset' | 'ai' | 'fallback';
  validation: ValidationResult;
}

export interface DiagnosticReport {
  companyName: string;
  generatedAt: string;
  lang: Lang;
  source: 'demo' | 'ai' | 'fallback';
  healthScore: number;
  status: RatioStatus;
  summary: string;
  strengths: string[];
  risks: string[];
  recommendations: string[];
  metrics: FinancialAnalysisResult;
}

export interface SavedDiagnosticRecord extends DiagnosticReport {
  id: string;
  balanceInput: BalanceSheetInput;
  createdAt: string;
}

export function formatDZD(amount: number, lang: Lang): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absStr = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sign = safe < 0 ? '-' : '';
  return lang === 'ar' ? `${sign}${absStr} دج` : `${sign}${absStr} DA`;
}

export function formatPlainNumber(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absStr = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return safe < 0 ? `-${absStr}` : absStr;
}

export function normalizeTvaRate(rate: number): TvaRate {
  if (rate >= 14) return 19;
  if (rate >= 4) return 9;
  return 0;
}

export function recalculateInvoiceTotals(amountHT: number, tvaRate: TvaRate): {
  amountHT: number;
  tvaAmount: number;
  amountTTC: number;
} {
  const cleanHT = Math.max(0, Math.round(amountHT));
  const tvaAmount = Math.round((cleanHT * tvaRate) / 100);
  return {
    amountHT: cleanHT,
    tvaAmount,
    amountTTC: cleanHT + tvaAmount,
  };
}

export function validateInvoiceResult(payload: ScannedInvoicePayload): ValidationResult {
  const warnings: ValidationWarning[] = [];

  const totalDebit = payload.journalEntries.reduce(
    (sum, line) => sum + (Number.isFinite(line.debit) ? Math.max(0, line.debit) : 0),
    0
  );
  const totalCredit = payload.journalEntries.reduce(
    (sum, line) => sum + (Number.isFinite(line.credit) ? Math.max(0, line.credit) : 0),
    0
  );
  const balanceDiff = Math.round(totalDebit - totalCredit);
  const isBalanced =
    payload.journalEntries.length >= 2 &&
    totalDebit > 0 &&
    Math.abs(totalDebit - totalCredit) <= 1;

  if (!isBalanced) {
    warnings.push({
      code: 'UNBALANCED_JOURNAL',
      messageFr: `Équilibre Débit/Crédit rompu (écart de ${Math.abs(balanceDiff)} DA).`,
      messageAr: `اختلال توازن المدين والدائن (فارق قدره ${Math.abs(balanceDiff)} دج).`,
    });
  }

  const expectedTTC = payload.amountHT + payload.tvaAmount;
  const isAmountsValid =
    payload.amountHT >= 0 &&
    payload.tvaAmount >= 0 &&
    payload.amountTTC > 0 &&
    Math.abs(expectedTTC - payload.amountTTC) <= 1;

  if (!isAmountsValid) {
    warnings.push({
      code: 'INVALID_AMOUNTS',
      messageFr: 'Incohérence détectée : HT + TVA doit être égal au Total TTC.',
      messageAr: 'عدم تطابق المبالغ: يجب أن يساوي المبلغ خارج الرسم + الرسم المبلغ الإجمالي.',
    });
  }

  const expectedTva = Math.round((payload.amountHT * payload.tvaRate) / 100);
  if (payload.amountHT > 0 && Math.abs(expectedTva - payload.tvaAmount) > 2) {
    warnings.push({
      code: 'TVA_RATE_MISMATCH',
      messageFr: `Le montant TVA (${payload.tvaAmount} DA) diffère du taux légal ${payload.tvaRate}%.`,
      messageAr: `مبلغ الرسم (${payload.tvaAmount} دج) يختلف عن النسبة القانونية ${payload.tvaRate}%.`,
    });
  }

  const accounts = payload.journalEntries.map((line) => line.account.trim());
  const hasDebited = (prefix: string) =>
    payload.journalEntries.some(
      (line) => line.account.trim().startsWith(prefix) && line.debit > 0
    );
  const hasCredited = (prefix: string) =>
    payload.journalEntries.some(
      (line) => line.account.trim().startsWith(prefix) && line.credit > 0
    );

  // Rule 1: Never debit 600 on purchase; use 380 + 30
  if (payload.type === 'depense' && hasDebited('600')) {
    warnings.push({
      code: 'SCF_600_ON_PURCHASE',
      messageFr:
        'Règle SCF : utilisez le compte 380 (+ entrée en stock 30/380) à la place de 600 lors d’un achat.',
      messageAr:
        'قاعدة النظام المحاسبي المالي: استعمل الحساب 380 (مع إدخال المخزون 30/380) بدلاً من 600 عند الشراء.',
    });
  }

  if (payload.type === 'depense' && hasDebited('380')) {
    const hasStock30 = hasDebited('30') && hasCredited('380');
    if (!hasStock30) {
      warnings.push({
        code: 'SCF_MISSING_STOCK_30',
        messageFr:
          'Règle SCF : un achat stocké (380) nécessite l’écriture de mise en stock (Débit 30 / Crédit 380).',
        messageAr:
          'قاعدة النظام المحاسبي المالي: يتطلب الشراء المخزن (380) قيد الإدخال إلى المخزون (مدين 30 / دائن 380).',
      });
    }
  }

  // Rule 3: Class 2 immobilisation requires 404 and 44562 (when TVA > 0)
  const hasClass2Debit = payload.journalEntries.some(
    (line) => line.account.trim().startsWith('2') && line.debit > 0
  );
  if (hasClass2Debit) {
    if (hasCredited('401') && !hasCredited('404')) {
      warnings.push({
        code: 'SCF_IMMOB_REQUIRES_404',
        messageFr:
          "Règle SCF : une immobilisation (Classe 2) doit créditer le compte 404 (Fournisseurs d'immobilisations), jamais 401.",
        messageAr:
          'قاعدة النظام المحاسبي المالي: التثبيتات (الصنف 2) تستوجب دائن 404 (موردو التثبيتات) وليس 401.',
      });
    }
    if (payload.tvaAmount > 0 && hasDebited('4456') && !accounts.includes('44562')) {
      warnings.push({
        code: 'SCF_IMMOB_REQUIRES_44562',
        messageFr:
          'Règle SCF : utilisez le compte 44562 (TVA déductible sur immobilisations) pour la Classe 2.',
        messageAr:
          'قاعدة النظام المحاسبي المالي: استعمل الحساب 44562 (الرسم القابل للاسترجاع على التثبيتات) للصنف 2.',
      });
    }
  }

  // Unknown account check
  const unknownCodes = accounts.filter((code) => code.length > 0 && !findScfAccount(code));
  if (unknownCodes.length > 0) {
    warnings.push({
      code: 'UNKNOWN_SCF_ACCOUNT',
      messageFr: `Compte(s) hors nomenclature simplifiée : ${unknownCodes.join(', ')}.`,
      messageAr: `حسابات خارج القائمة المرجعية المبسطة: ${unknownCodes.join('، ')}.`,
    });
  }

  return {
    isBalanced,
    isAmountsValid,
    isValid: isBalanced && isAmountsValid,
    totalDebit,
    totalCredit,
    balanceDiff,
    warnings,
  };
}

export function buildRatioTextList(ratios: ComputedRatio[], lang: Lang): string {
  return ratios
    .map((r) => `${r.id}: ${r.value}${r.unit} (${r.status}) [${lang === 'ar' ? r.normAr : r.normFr}]`)
    .join('; ');
}
