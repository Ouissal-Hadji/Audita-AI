import { analyzeBalanceSheet, BalanceSheetInput } from '@/lib/ratios';
import {
  DiagnosticReport,
  InvoiceRecord,
  ScannedInvoicePayload,
  validateInvoiceResult,
} from '@/lib/scfValidator';

export interface ScanPreset {
  id: string;
  badgeFr: string;
  badgeAr: string;
  titleFr: string;
  titleAr: string;
  subtitleFr: string;
  subtitleAr: string;
  payload: ScannedInvoicePayload;
}

export interface BalanceSheetPreset {
  id: 'saine' | 'tension';
  labelFr: string;
  labelAr: string;
  tagFr: string;
  tagAr: string;
  input: BalanceSheetInput;
}

const makeInitialInvoice = (
  id: string,
  createdAt: string,
  payload: ScannedInvoicePayload
): InvoiceRecord => ({
  ...payload,
  id,
  createdAt,
  source: 'demo',
  validation: validateInvoiceResult(payload),
});

export const INITIAL_INVOICES: InvoiceRecord[] = [
  makeInitialInvoice('inv-demo-1', '2026-07-18T10:15:00.000Z', {
    vendor: 'SPA Tassili Distribution',
    date: '2026-07-18',
    type: 'revenu',
    category: 'Ventes de marchandises',
    amountHT: 420000,
    tvaRate: 19,
    tvaAmount: 79800,
    amountTTC: 499800,
    currency: 'DZD',
    scfRuleNoteFr:
      'SCF Algérie : Vente de marchandises comptabilisée au crédit du compte 700 et TVA collectée au 4457.',
    scfRuleNoteAr:
      'النظام المحاسبي المالي: تسجل مبيعات البضائع في دائن الحساب 700 والرسم المحصل في الحساب 4457.',
    journalEntries: [
      { account: '411', labelFr: 'Clients', labelAr: 'الزبائن', debit: 499800, credit: 0 },
      { account: '700', labelFr: 'Ventes de marchandises', labelAr: 'المبيعات من البضائع', debit: 0, credit: 420000 },
      { account: '4457', labelFr: 'TVA collectée', labelAr: 'الرسم على القيمة المضافة المحصل', debit: 0, credit: 79800 },
    ],
  }),
  makeInitialInvoice('inv-demo-2', '2026-08-12T14:20:00.000Z', {
    vendor: 'SARL El-Wiam Import',
    date: '2026-08-12',
    type: 'depense',
    category: 'Marchandises stockées',
    amountHT: 210000,
    tvaRate: 19,
    tvaAmount: 39900,
    amountTTC: 249900,
    currency: 'DZD',
    scfRuleNoteFr:
      'SCF Algérie : Achat stocké enregistré via le compte transitoire 380 puis entré en stock au compte 30.',
    scfRuleNoteAr:
      'النظام المحاسبي المالي: يسجل الشراء المخزن عبر الحساب الوسيط 380 ثم يدخل إلى المخزون في الحساب 30.',
    journalEntries: [
      { account: '380', labelFr: 'Achats de marchandises stockées', labelAr: 'مشتريات البضائع المخزنة', debit: 210000, credit: 0 },
      { account: '4456', labelFr: 'TVA déductible sur biens et services', labelAr: 'الرسم على القيمة المضافة القابل للاسترجاع', debit: 39900, credit: 0 },
      { account: '401', labelFr: 'Fournisseurs de stocks et services', labelAr: 'موردو المخزونات والخدمات', debit: 0, credit: 249900 },
      { account: '30', labelFr: 'Stocks de marchandises', labelAr: 'مخزونات البضائع', debit: 210000, credit: 0 },
      { account: '380', labelFr: 'Achats de marchandises stockées (mise en stock)', labelAr: 'ترصيد مشتريات البضائع المخزنة', debit: 0, credit: 210000 },
    ],
  }),
  makeInitialInvoice('inv-demo-3', '2026-09-05T09:00:00.000Z', {
    vendor: 'Immobilière Zighoud Youcef',
    date: '2026-09-05',
    type: 'depense',
    category: 'Locations',
    amountHT: 95000,
    tvaRate: 19,
    tvaAmount: 18050,
    amountTTC: 113050,
    currency: 'DZD',
    scfRuleNoteFr:
      'SCF Algérie : Charge locative imputée au compte 613 avec TVA déductible 4456 et dette fournisseur 401.',
    scfRuleNoteAr:
      'النظام المحاسبي المالي: يسجل عبء الإيجار في الحساب 613 مع الرسم القابل للاسترجاع 4456 ودائن المورد 401.',
    journalEntries: [
      { account: '613', labelFr: 'Locations', labelAr: 'الإيجارات', debit: 95000, credit: 0 },
      { account: '4456', labelFr: 'TVA déductible sur biens et services', labelAr: 'الرسم على القيمة المضافة القابل للاسترجاع', debit: 18050, credit: 0 },
      { account: '401', labelFr: 'Fournisseurs de stocks et services', labelAr: 'موردو المخزونات والخدمات', debit: 0, credit: 113050 },
    ],
  }),
  makeInitialInvoice('inv-demo-4', '2026-10-14T16:40:00.000Z', {
    vendor: 'EURL Aurès Engineering',
    date: '2026-10-14',
    type: 'revenu',
    category: 'Prestations de services',
    amountHT: 310000,
    tvaRate: 19,
    tvaAmount: 58900,
    amountTTC: 368900,
    currency: 'DZD',
    scfRuleNoteFr:
      'SCF Algérie : Prestation facturée au client (411) avec produit au compte 706 et TVA collectée 4457.',
    scfRuleNoteAr:
      'النظام المحاسبي المالي: تسجل الخدمة المفوترة للزبون (411) في دائن الحساب 706 مع الرسم المحصل 4457.',
    journalEntries: [
      { account: '411', labelFr: 'Clients', labelAr: 'الزبائن', debit: 368900, credit: 0 },
      { account: '706', labelFr: 'Autres prestations de services', labelAr: 'تقديم خدمات أخرى', debit: 0, credit: 310000 },
      { account: '4457', labelFr: 'TVA collectée', labelAr: 'الرسم على القيمة المضافة المحصل', debit: 0, credit: 58900 },
    ],
  }),
  makeInitialInvoice('inv-demo-5', '2026-11-08T11:10:00.000Z', {
    vendor: 'Algérie Télécom Entreprises',
    date: '2026-11-08',
    type: 'depense',
    category: 'Télécommunications',
    amountHT: 18000,
    tvaRate: 19,
    tvaAmount: 3420,
    amountTTC: 21420,
    currency: 'DZD',
    scfRuleNoteFr:
      'SCF Algérie : Frais de télécommunications imputés au 626 et réglés par banque via le compte 512.',
    scfRuleNoteAr:
      'النظام المحاسبي المالي: تسجل مصاريف الاتصالات في الحساب 626 وتسدد عبر البنك في الحساب 512.',
    journalEntries: [
      { account: '626', labelFr: 'Frais postaux et télécommunications', labelAr: 'مصاريف البريد والاتصالات السلكية واللاسلكية', debit: 18000, credit: 0 },
      { account: '4456', labelFr: 'TVA déductible sur biens et services', labelAr: 'الرسم على القيمة المضافة القابل للاسترجاع', debit: 3420, credit: 0 },
      { account: '512', labelFr: 'Banques comptes courants', labelAr: 'البنوك الحسابات الجارية', debit: 0, credit: 21420 },
    ],
  }),
];

export const SCAN_PRESETS: ScanPreset[] = [
  {
    id: 'preset-merchandise',
    badgeFr: 'Classe 3 • 380 / 30',
    badgeAr: 'الصنف 3 • 380 / 30',
    titleFr: 'Achat Marchandises Stockées',
    titleAr: 'شراء بضائع مخزنة',
    subtitleFr: 'SARL El-Baraka Distribution • 50 000 DA HT (TVA 19%)',
    subtitleAr: 'ش.ذ.م.م البركة للتوزيع • 50 000 دج خارج الرسم (19%)',
    payload: {
      vendor: 'SARL El-Baraka Distribution',
      date: '2026-11-20',
      type: 'depense',
      category: 'Marchandises stockées',
      amountHT: 50000,
      tvaRate: 19,
      tvaAmount: 9500,
      amountTTC: 59500,
      currency: 'DZD',
      scfRuleNoteFr:
        'SCF Algérie : Utilisation obligatoire du compte 380 à l’achat suivi de la mise en stock (Débit 30 / Crédit 380), jamais 600.',
      scfRuleNoteAr:
        'النظام المحاسبي المالي: يستعمل الحساب 380 عند الشراء متبوعاً بقيد الإدخال للمخزون (مدين 30 / دائن 380) وليس 600.',
      journalEntries: [
        { account: '380', labelFr: 'Achats de marchandises stockées', labelAr: 'مشتريات البضائع المخزنة', debit: 50000, credit: 0 },
        { account: '4456', labelFr: 'TVA déductible sur biens et services', labelAr: 'الرسم على القيمة المضافة القابل للاسترجاع', debit: 9500, credit: 0 },
        { account: '401', labelFr: 'Fournisseurs de stocks et services', labelAr: 'موردو المخزونات والخدمات', debit: 0, credit: 59500 },
        { account: '30', labelFr: 'Stocks de marchandises', labelAr: 'مخزونات البضائع', debit: 50000, credit: 0 },
        { account: '380', labelFr: 'Achats de marchandises stockées (entrée stock)', labelAr: 'ترصيد مشتريات البضائع المخزنة', debit: 0, credit: 50000 },
      ],
    },
  },
  {
    id: 'preset-asset',
    badgeFr: 'Classe 2 • 404 / 44562',
    badgeAr: 'الصنف 2 • 404 / 44562',
    titleFr: 'Immobilisation Informatique',
    titleAr: 'تثبيت عيني (معدات إعلام آلي)',
    subtitleFr: 'EURL TechDZ Solutions • 180 000 DA HT (TVA 19%)',
    subtitleAr: 'م.ش.و.ذ.م.م تيك ديزاد • 180 000 دج خارج الرسم (19%)',
    payload: {
      vendor: 'EURL TechDZ Solutions',
      date: '2026-11-22',
      type: 'depense',
      category: 'Immobilisations IT',
      amountHT: 180000,
      tvaRate: 19,
      tvaAmount: 34200,
      amountTTC: 214200,
      currency: 'DZD',
      scfRuleNoteFr:
        "SCF Algérie : Compte 404 utilisé pour les fournisseurs d'immobilisations (Classe 2) et 44562 pour la TVA sur immobilisations.",
      scfRuleNoteAr:
        'النظام المحاسبي المالي: تم استخدام الحساب 404 لموردي التثبيتات (الصنف 2) والحساب 44562 للرسم على التثبيتات.',
      journalEntries: [
        { account: '218', labelFr: 'Autres immobilisations corporelles (Matériel IT)', labelAr: 'تثبيتات عينية أخرى (معدات إعلام آلي)', debit: 180000, credit: 0 },
        { account: '44562', labelFr: 'TVA déductible sur immobilisations', labelAr: 'الرسم على القيمة المضافة القابل للاسترجاع على التثبيتات', debit: 34200, credit: 0 },
        { account: '404', labelFr: "Fournisseurs d'immobilisations", labelAr: 'موردو التثبيتات', debit: 0, credit: 214200 },
      ],
    },
  },
  {
    id: 'preset-service-sale',
    badgeFr: 'Classe 7 • 706 / 4457',
    badgeAr: 'الصنف 7 • 706 / 4457',
    titleFr: 'Prestation de Services (Vente)',
    titleAr: 'تقديم خدمات (فاتورة بيع)',
    subtitleFr: 'SPA Numidia Telecom • 120 000 DA HT (TVA 19%)',
    subtitleAr: 'ش.ذ.أ نوميديا تيليكوم • 120 000 دج خارج الرسم (19%)',
    payload: {
      vendor: 'SPA Numidia Telecom',
      date: '2026-11-24',
      type: 'revenu',
      category: 'Prestations de services',
      amountHT: 120000,
      tvaRate: 19,
      tvaAmount: 22800,
      amountTTC: 142800,
      currency: 'DZD',
      scfRuleNoteFr:
        'SCF Algérie : Facturation client enregistrée au débit du 411, produit au crédit du 706 et TVA collectée au 4457.',
      scfRuleNoteAr:
        'النظام المحاسبي المالي: تسجل فاتورة الزبون في مدين 411، الإيراد في دائن 706 والرسم المحصل في 4457.',
      journalEntries: [
        { account: '411', labelFr: 'Clients', labelAr: 'الزبائن', debit: 142800, credit: 0 },
        { account: '706', labelFr: 'Autres prestations de services', labelAr: 'تقديم خدمات أخرى', debit: 0, credit: 120000 },
        { account: '4457', labelFr: 'TVA collectée', labelAr: 'الرسم على القيمة المضافة المحصل', debit: 0, credit: 22800 },
      ],
    },
  },
];

export const BALANCE_SHEET_PRESETS: BalanceSheetPreset[] = [
  {
    id: 'saine',
    labelFr: 'PME Saine',
    labelAr: 'مؤسسة سليمة',
    tagFr: 'SARL Atlas Distribution',
    tagAr: 'ش.ذ.م.م أطلس للتوزيع',
    input: {
      companyName: 'SARL Atlas Distribution',
      actifNonCourant: 4500000,
      stocks: 1800000,
      creances: 1400000,
      disponibilites: 1300000,
      capitauxPropres: 4800000,
      passifNonCourant: 2200000,
      passifCourant: 2000000,
      resultatNet: 820000,
    },
  },
  {
    id: 'tension',
    labelFr: 'PME en Tension',
    labelAr: 'مؤسسة في حالة توتر',
    tagFr: 'EURL El-Amel Services',
    tagAr: 'م.ش.و.ذ.م.م الأمل للخدمات',
    input: {
      companyName: 'EURL El-Amel Services',
      actifNonCourant: 5200000,
      stocks: 1900000,
      creances: 1100000,
      disponibilites: 200000,
      capitauxPropres: 1500000,
      passifNonCourant: 2900000,
      passifCourant: 4000000,
      resultatNet: 35000,
    },
  },
];

const INITIAL_METRICS = analyzeBalanceSheet(BALANCE_SHEET_PRESETS[0].input);

export const INITIAL_DIAGNOSTIC_BY_LANG: Record<'fr' | 'ar', DiagnosticReport> = {
  fr: {
    companyName: BALANCE_SHEET_PRESETS[0].input.companyName,
    generatedAt: '2026-11-25T08:30:00.000Z',
    lang: 'fr',
    source: 'demo',
    healthScore: INITIAL_METRICS.baseHealthScore,
    status: INITIAL_METRICS.overallStatus,
    summary:
      'SARL Atlas Distribution présente une structure financière équilibrée selon les normes SCF. Les ressources stables financent intégralement les immobilisations (FRNG positif de 2 500 000 DA) et dégagent une trésorerie nette excédentaire de 1 300 000 DA.',
    strengths: [
      'Fonds de Roulement Net Global positif (2 500 000 DA) couvrant largement le BFR de 1 200 000 DA.',
      'Autonomie financière solide à 53,3%, nettement supérieure au seuil prudentiel de 30%.',
      'Liquidité générale (2,25x) et rentabilité des capitaux propres (ROE 17,1%) conformes aux standards sectoriels.',
    ],
    risks: [
      'Rotation des stocks (1 800 000 DA) à surveiller afin de prévenir une immobilisation excessive du cash.',
      'Exposition modérée aux délais de recouvrement des créances clients (1 400 000 DA).',
    ],
    recommendations: [
      'Négocier un escompte de règlement ou réduire les délais clients sous 45 jours pour accélérer la conversion en trésorerie.',
      'Optimiser le niveau de stock de sécurité par analyse ABC afin de libérer 15% à 20% de BFR supplémentaire.',
      'Placer une fraction de la trésorerie excédentaire (1 300 000 DA) sur des comptes à terme bancaires rémunérés.',
    ],
    metrics: INITIAL_METRICS,
  },
  ar: {
    companyName: BALANCE_SHEET_PRESETS[0].input.companyName,
    generatedAt: '2026-11-25T08:30:00.000Z',
    lang: 'ar',
    source: 'demo',
    healthScore: INITIAL_METRICS.baseHealthScore,
    status: INITIAL_METRICS.overallStatus,
    summary:
      'تظهر مؤسسة أطلس للتوزيع بنية مالية متوازنة وفق معايير النظام المحاسبي المالي. تغطي الموارد الدائمة الأصول غير الجارية بالكامل برأس مال عامل إيجابي قدره 2 500 000 دج مع خزينة صافية مريحة تبلغ 1 300 000 دج.',
    strengths: [
      'رأس المال العامل الصافي الإجمالي موجب (2 500 000 دج) ويغطي احتياج رأس المال العامل البالغ 1 200 000 دج.',
      'استقلالية مالية قوية بنسبة 53.3% تتجاوز العتبة المرجعية البالغة 30%.',
      'سيولة عامة (2.25) ومردودية أموال خاصة (17.1%) في مستويات مريحة مقارنة بمعايير القطاع.',
    ],
    risks: [
      'مستوى المخزونات (1 800 000 دج) يستوجب متابعة دورية لتفادي تجميد السيولة.',
      'تأثير محتمل لآجال تحصيل مستحقات الزبائن (1 400 000 دج) على دورة الخزينة.',
    ],
    recommendations: [
      'تقليص آجال تحصيل الزبائن إلى أقل من 45 يوماً لتعزيز التدفقات النقدية التشغيلية.',
      'مراجعة مستويات المخزون وفق تصنيف ABC لتحرير 15% إلى 20% من احتياج رأس المال العامل.',
      'توجيه جزء من فائض الخزينة (1 300 000 دج) نحو ودائع لأجل أو استثمارات قصيرة المدى آمنة.',
    ],
    metrics: INITIAL_METRICS,
  },
};
