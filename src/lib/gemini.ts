import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { SCAN_PRESETS } from '@/data/demoData';
import { findScfAccount, SCF_ACCOUNTS } from '@/data/scfAccounts';
import type { FinancialAnalysisResult, RatioStatus } from '@/lib/ratios';
import {
  formatDZD,
  normalizeTvaRate,
  type DiagnosticReport,
  type JournalEntryLine,
  type Lang,
  type ScannedInvoicePayload,
} from '@/lib/scfValidator';

export const GEMINI_MODEL = 'gemini-2.5-flash';

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

export function buildScfSystemInstruction(): string {
  const accountsDictionary = SCF_ACCOUNTS.map(
    (acc) => `- ${acc.code} (Classe ${acc.accountClass}): ${acc.labelFr} | ${acc.labelAr}`
  ).join('\n');

  return `Tu es un expert-comptable algérien auditeur spécialisé dans le Système Comptable Financier (SCF, Loi 07-11).
Tu dois extraire les données d'une facture en DZD (DA) et générer des écritures comptables strictement conformes au SCF algérien.

RÈGLES OBLIGATOIRES DU SCF ALGÉRIEN (ne jamais confondre avec le PCG français) :
1. Achats de marchandises stockées (380 + 30) : L'achat de marchandises destinées à la revente DOIT débiter 380 (HT) et 4456 (TVA déductible), créditer 401 (Fournisseurs de stocks et services, TTC), ET inclure obligatoirement l'écriture d'entrée en stock : Débit 30 (HT) / Crédit 380 (HT). Ne JAMAIS débiter 600 lors d'un achat.
2. Achats non stockés (607) : Eau, électricité, fournitures consommées immédiatement -> Débit 607 (HT) + 4456 (TVA) / Crédit 401 (ou 512/53 si payé comptant).
3. Immobilisations (Classe 2 -> 404 & 44562) : L'achat de matériel IT (218), équipements (215), constructions (213) ou logiciels (204) DOIT débiter le compte de Classe 2 (HT) + 44562 (TVA déductible sur immobilisations) et créditer 404 (Fournisseurs d'immobilisations), JAMAIS 401.
4. Services et charges externes (61x/62x) : Loyer (613), maintenance (615), assurance (616), honoraires (622), publicité (623), transport (624), télécoms (626), frais bancaires (627) -> Débit 61x/62x + 4456 / Crédit 401 (ou 512/53).
5. Ventes et prestations (700/701/706) : Débit 411 Clients (ou 512/53) TTC / Crédit 700 (marchandises), 701 (produits finis) ou 706 (services) HT + 4457 (TVA collectée).
6. Remises et escomptes : Rabais/remises/ristournes déduits directement du HT. Escomptes financiers en 768 (acheteur) ou 668 (vendeur).
7. Taux légaux de TVA en Algérie UNIQUEMENT : 19, 9 ou 0.
8. Partie double stricte : Sum(debit) === Sum(credit) et amountHT + tvaAmount === amountTTC.

NOMENCLATURE SCF FERMÉE AUTORISÉE (utiliser uniquement ces codes) :
${accountsDictionary}`;
}

export const INVOICE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    vendor: { type: Type.STRING },
    date: { type: Type.STRING, description: 'ISO date YYYY-MM-DD' },
    type: { type: Type.STRING, enum: ['depense', 'revenu'] },
    category: { type: Type.STRING },
    amountHT: { type: Type.NUMBER },
    tvaRate: { type: Type.NUMBER },
    tvaAmount: { type: Type.NUMBER },
    amountTTC: { type: Type.NUMBER },
    currency: { type: Type.STRING, enum: ['DZD'] },
    scfRuleNoteFr: { type: Type.STRING },
    scfRuleNoteAr: { type: Type.STRING },
    journalEntries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          account: { type: Type.STRING },
          labelFr: { type: Type.STRING },
          labelAr: { type: Type.STRING },
          debit: { type: Type.NUMBER },
          credit: { type: Type.NUMBER },
        },
        required: ['account', 'labelFr', 'labelAr', 'debit', 'credit'],
      },
    },
  },
  required: [
    'vendor',
    'date',
    'type',
    'category',
    'amountHT',
    'tvaRate',
    'tvaAmount',
    'amountTTC',
    'currency',
    'scfRuleNoteFr',
    'scfRuleNoteAr',
    'journalEntries',
  ],
};

export const DIAGNOSTIC_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    healthScore: { type: Type.INTEGER },
    status: { type: Type.STRING, enum: ['sain', 'modere', 'critique'] },
    summary: { type: Type.STRING },
    strengths: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    risks: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    recommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'healthScore',
    'status',
    'summary',
    'strengths',
    'risks',
    'recommendations',
  ],
};

export function sanitizeInvoicePayload(raw: Partial<ScannedInvoicePayload>): ScannedInvoicePayload {
  const amountHT = Math.max(0, Math.round(Number(raw.amountHT) || 0));
  const tvaRate = normalizeTvaRate(Number(raw.tvaRate) || 0);
  const tvaAmount = Math.max(
    0,
    Math.round(
      Number.isFinite(Number(raw.tvaAmount))
        ? Number(raw.tvaAmount)
        : (amountHT * tvaRate) / 100
    )
  );
  const amountTTC = Math.max(
    0,
    Math.round(
      Number.isFinite(Number(raw.amountTTC)) && Number(raw.amountTTC) > 0
        ? Number(raw.amountTTC)
        : amountHT + tvaAmount
    )
  );

  const rawEntries = Array.isArray(raw.journalEntries) ? raw.journalEntries : [];
  const journalEntries: JournalEntryLine[] = rawEntries.map((entry) => {
    const code = String(entry.account ?? '').trim();
    const matched = findScfAccount(code);
    return {
      account: code,
      labelFr: String(entry.labelFr || matched?.labelFr || `Compte ${code}`),
      labelAr: String(entry.labelAr || matched?.labelAr || `حساب ${code}`),
      debit: Math.max(0, Math.round(Number(entry.debit) || 0)),
      credit: Math.max(0, Math.round(Number(entry.credit) || 0)),
    };
  });

  return {
    vendor: String(raw.vendor || 'Fournisseur Algérie'),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || ''))
      ? String(raw.date)
      : new Date().toISOString().slice(0, 10),
    type: raw.type === 'revenu' ? 'revenu' : 'depense',
    category: String(raw.category || 'Achats et services'),
    amountHT,
    tvaRate,
    tvaAmount,
    amountTTC,
    currency: 'DZD',
    scfRuleNoteFr: String(
      raw.scfRuleNoteFr ||
        'Écriture imputée selon la nomenclature du Système Comptable Financier algérien (Loi 07-11).'
    ),
    scfRuleNoteAr: String(
      raw.scfRuleNoteAr ||
        'تم تسجيل القيد المحاسبي وفق مدونة النظام المحاسبي المالي الجزائري (قانون 07-11).'
    ),
    journalEntries,
  };
}

export function buildFallbackInvoice(): ScannedInvoicePayload {
  const preset = SCAN_PRESETS[0].payload;
  return {
    ...preset,
    journalEntries: preset.journalEntries.map((line) => ({ ...line })),
  };
}

export function buildFallbackDiagnostic(
  companyName: string,
  metrics: FinancialAnalysisResult,
  lang: Lang
): DiagnosticReport {
  const cleanName = companyName.trim() || (lang === 'ar' ? 'المؤسسة' : 'Entreprise');
  const status: RatioStatus = metrics.overallStatus;
  const frngTxt = formatDZD(metrics.frng, lang);
  const bfrTxt = formatDZD(metrics.bfr, lang);
  const tnTxt = formatDZD(metrics.tn, lang);

  const healthyRatios = metrics.ratios.filter((r) => r.status === 'sain');
  const weakRatios = metrics.ratios.filter((r) => r.status !== 'sain');

  if (lang === 'ar') {
    const summary =
      status === 'sain'
        ? `تظهر ${cleanName} توازناً مالياً مريحاً بتقييم ${metrics.baseHealthScore}/100. رأس المال العامل (FRNG = ${frngTxt}) يغطي احتياج الاستغلال (BFR = ${bfrTxt}) ويحقق خزينة صافية قدرها ${tnTxt}.`
        : status === 'modere'
        ? `تسجل ${cleanName} وضعاً مالياً متوسطاً (${metrics.baseHealthScore}/100). يبلغ رأس المال العامل ${frngTxt} مقابل احتياج رأس مال عامل ${bfrTxt} وخزينة صافية ${tnTxt}، مما يستوجب تحسين دورة السيولة.`
        : `تواجه ${cleanName} ضغطاً هيكلياً على السيولة والتمويل (${metrics.baseHealthScore}/100). مع رأس مال عامل ${frngTxt} وخزينة صافية ${tnTxt}، تتطلب البنية المالية إعادة هيكلة عاجلة.`;

    const strengths: string[] = [];
    if (metrics.frng > 0) {
      strengths.push(`رأس مال عامل إيجابي (${frngTxt}) يساهم في تمويل جزء من دورة الاستغلال.`);
    }
    if (metrics.tn > 0) {
      strengths.push(`خزينة صافية موجبة (${tnTxt}) توفر هامش أمان للالتزامات القصيرة.`);
    }
    if (healthyRatios.length > 0) {
      strengths.push(
        `${healthyRatios.length} من أصل 6 نسب مالية تقع ضمن النطاق السليم حسب المعايير المرجعية.`
      );
    }
    if (strengths.length === 0) {
      strengths.push('توفر محاسبة منتظمة وفق النظام المحاسبي المالي تسمح بمتابعة الفوارق بدقة.');
    }

    const risks: string[] = [];
    if (metrics.frng < 0) {
      risks.push(`رأس مال عامل سلبي (${frngTxt}): جزء من الأصول غير الجارية ممول بديون قصيرة الأجل.`);
    }
    if (metrics.tn < 0) {
      risks.push(`عجز في الخزينة الصافية (${tnTxt}) قد يؤدي إلى صعوبات في سداد الموردين.`);
    }
    if (weakRatios.length > 0) {
      risks.push(
        `وجود ${weakRatios.length} نسب مالية دون العتبة المرجعية خاصة في السيولة أو المديونية.`
      );
    }
    if (risks.length === 0) {
      risks.push('ضرورة مراقبة آجال تحصيل الزبائن ودوران المخزون للحفاظ على الاستقرار.');
    }

    const recommendations =
      status === 'sain'
        ? [
            'الحفاظ على توازن الموارد الدائمة وتفادي تمويل التثبيتات الجديدة بقروض قصيرة الأجل.',
            'تحسين دوران المخزون وتقليص آجال تحصيل مستحقات الزبائن لتعزيز الخزينة.',
            'توجيه فائض السيولة نحو استثمارات إنتاجية أو ودائع آمنة قصيرة المدى.',
          ]
        : [
            'إعادة جدولة جزء من الديون قصيرة الأجل نحو تمويل متوسط الأجل لرفع رأس المال العامل.',
            'تسريع تحصيل مستحقات الزبائن وتخفيض المخزون الراكد لتوليد سيولة فورية.',
            'تعزيز رؤوس الأموال الخاصة عبر احتجاز الأرباح أو مساهمات الشركاء لتقليص المديونية.',
          ];

    return {
      companyName: cleanName,
      generatedAt: new Date().toISOString(),
      lang,
      source: 'fallback',
      healthScore: metrics.baseHealthScore,
      status,
      summary,
      strengths: strengths.slice(0, 3),
      risks: risks.slice(0, 3),
      recommendations,
      metrics,
    };
  }

  const summary =
    status === 'sain'
      ? `${cleanName} affiche un équilibre financier solide avec un score de ${metrics.baseHealthScore}/100. Le FRNG (${frngTxt}) finance le BFR (${bfrTxt}) et dégage une trésorerie nette de ${tnTxt}.`
      : status === 'modere'
      ? `${cleanName} présente une situation financière intermédiaire (${metrics.baseHealthScore}/100). Avec un FRNG de ${frngTxt}, un BFR de ${bfrTxt} et une trésorerie nette de ${tnTxt}, la gestion du cycle d'exploitation reste à optimiser.`
      : `${cleanName} révèle une tension financière marquée (${metrics.baseHealthScore}/100). Le FRNG (${frngTxt}) et la trésorerie nette (${tnTxt}) signalent un déséquilibre structurel nécessitant des mesures correctives rapides.`;

  const strengths: string[] = [];
  if (metrics.frng > 0) {
    strengths.push(`FRNG positif (${frngTxt}) couvrant intégralement les actifs immobilisés.`);
  }
  if (metrics.tn > 0) {
    strengths.push(`Trésorerie nette positive (${tnTxt}) assurant une marge de sécurité à court terme.`);
  }
  if (healthyRatios.length > 0) {
    strengths.push(
      `${healthyRatios.length} des 6 ratios financiers clés respectent les normes prudentielles SCF.`
    );
  }
  if (strengths.length === 0) {
    strengths.push("Structure comptable conforme au SCF permettant un pilotage mensuel des postes critiques.");
  }

  const risks: string[] = [];
  if (metrics.frng < 0) {
    risks.push(`FRNG négatif (${frngTxt}) : une partie des immobilisations est financée par des dettes à court terme.`);
  }
  if (metrics.tn < 0) {
    risks.push(`Trésorerie nette déficitaire (${tnTxt}) exposant l'entreprise à un risque d'illiquidité.`);
  }
  if (weakRatios.length > 0) {
    risks.push(
      `${weakRatios.length} ratio(s) sous le seuil normatif, notamment sur la liquidité ou l'endettement.`
    );
  }
  if (risks.length === 0) {
    risks.push('Surveiller les délais de règlement clients et la rotation des stocks pour préserver la trésorerie.');
  }

  const recommendations =
    status === 'sain'
      ? [
          'Maintenir la couverture des immobilisations par des capitaux permanents lors des prochains investissements.',
          'Réduire les délais de recouvrement clients sous 45 jours afin de consolider la trésorerie nette.',
          'Optimiser la gestion des stocks pour libérer du BFR et placer les excédents de trésorerie.',
        ]
      : [
          'Consolider les dettes à court terme en financements à moyen terme afin de restaurer un FRNG positif.',
          'Accélérer le recouvrement des créances clients et déstocker les références à faible rotation.',
          'Renforcer les capitaux propres par mise en réserve ou apport en compte courant associé.',
        ];

  return {
    companyName: cleanName,
    generatedAt: new Date().toISOString(),
    lang,
    source: 'fallback',
    healthScore: metrics.baseHealthScore,
    status,
    summary,
    strengths: strengths.slice(0, 3),
    risks: risks.slice(0, 3),
    recommendations,
    metrics,
  };
}
