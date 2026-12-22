import type { ComputedRatio, RatioStatus } from '@/lib/ratios';
import type { Lang } from '@/lib/scfValidator';

export interface TranslationDictionary {
  brand: {
    name: string;
    tagline: string;
    aiBadge: string;
    complianceFooter: string;
  };
  auth: {
    titleSignIn: string;
    titleRegister: string;
    subtitle: string;
    tabSignIn: string;
    tabRegister: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    submitSignIn: string;
    submitRegister: string;
    submitting: string;
    errors: Record<
      | 'INVALID_NAME'
      | 'INVALID_EMAIL'
      | 'WEAK_PASSWORD'
      | 'EMAIL_EXISTS'
      | 'INVALID_CREDENTIALS'
      | 'GENERIC_ERROR',
      string
    >;
  };
  nav: {
    overview: string;
    scanner: string;
    diagnostic: string;
    openMenu: string;
    closeMenu: string;
    languageLabel: string;
    themeLabel: string;
    themeLight: string;
    themeDark: string;
    logout: string;
    loggingOut: string;
  };
  status: Record<RatioStatus, string>;
  overview: {
    title: string;
    subtitle: string;
    ctaScan: string;
    ctaDiagnostic: string;
    kpiRevenues: string;
    kpiExpenses: string;
    kpiVat: string;
    kpiHealth: string;
    entriesCount: (count: number) => string;
    vatToPay: string;
    vatCredit: string;
    vatBalanced: string;
    vatCollectedSub: string;
    vatDeductibleSub: string;
    noHealthScore: string;
    noHealthSub: string;
    welcomeTitle: string;
    welcomeSubtitle: string;
    welcomeScanTitle: string;
    welcomeScanDesc: string;
    welcomeDiagTitle: string;
    welcomeDiagDesc: string;
    cashflowTitle: string;
    cashflowSubtitle: string;
    cashflowLegendRev: string;
    cashflowLegendExp: string;
    emptyCashflowHint: string;
    expensesChartTitle: string;
    expensesChartSubtitle: string;
    noExpensesChart: string;
    journalTitle: string;
    filterAll: string;
    filterExpenses: string;
    filterRevenues: string;
    searchPlaceholder: string;
    colDate: string;
    colParty: string;
    colCategory: string;
    colType: string;
    colHT: string;
    colTVA: string;
    colTTC: string;
    colAccounts: string;
    colAction: string;
    typeExpense: string;
    typeRevenue: string;
    emptyJournal: string;
    loadingData: string;
    deleteConfirmTitle: string;
  };
  scanner: {
    title: string;
    subtitle: string;
    uploadCardTitle: string;
    uploadPrompt: string;
    uploadHint: string;
    changeImage: string;
    analyzeUploaded: string;
    scanningText: string;
    presetsTitle: string;
    presetsSubtitle: string;
    testSampleBtn: string;
    emptyTitle: string;
    emptyDescription: string;
    emptyStep1: string;
    emptyStep2: string;
    emptyStep3: string;
    fallbackBanner: string;
    errorInvalidFile: string;
    errorUnreadableDocument: string;
    errorOcrNotConfigured: string;
    errorOcrFailed: string;
    errorSaveFailed: string;
    guardrailOk: (total: string) => string;
    guardrailError: string;
    scfNoteTitle: string;
    metadataTitle: string;
    vendorLabel: string;
    dateLabel: string;
    typeLabel: string;
    categoryLabel: string;
    htLabel: string;
    tvaRateLabel: string;
    tvaAmountLabel: string;
    ttcLabel: string;
    recalcTva: string;
    journalTitle: string;
    addLine: string;
    colAccount: string;
    colLabel: string;
    colDebit: string;
    colCredit: string;
    totalDebit: string;
    totalCredit: string;
    difference: string;
    balancedBadge: string;
    unbalancedBadge: string;
    validateSave: string;
    savingText: string;
    savedSuccess: string;
    viewOnDashboard: string;
    overrideConfirm: string;
  };
  diagnostic: {
    title: string;
    subtitle: string;
    optionalSamplesLabel: string;
    presetHealthy: string;
    presetStressed: string;
    exportPdf: string;
    printHeaderTitle: string;
    printDatePrefix: string;
    balanceSheetTitle: string;
    companyNameLabel: string;
    companyNamePlaceholder: string;
    assetsTitle: string;
    liabilitiesTitle: string;
    actifNonCourant: string;
    stocks: string;
    creances: string;
    disponibilites: string;
    capitauxPropres: string;
    passifNonCourant: string;
    passifCourant: string;
    resultatNet: string;
    totalActif: string;
    totalPassif: string;
    balancedSheet: string;
    unbalancedSheet: (diff: string) => string;
    runAuditBtn: string;
    runningAuditBtn: string;
    aggregatesTitle: string;
    frngLabel: string;
    frngFormula: string;
    bfrLabel: string;
    bfrFormula: string;
    tnLabel: string;
    tnFormula: string;
    positiveLabel: string;
    negativeLabel: string;
    ratiosTitle: string;
    ratiosSubtitle: string;
    ratioMeta: Record<ComputedRatio['id'], { name: string; formula: string }>;
    aiReportTitle: string;
    emptyReportTitle: string;
    emptyReportHint: string;
    scoreLabel: string;
    strengthsTitle: string;
    risksTitle: string;
    recommendationsTitle: string;
    refreshInLang: string;
    fallbackBanner: string;
    sourceAi: string;
    sourceDemo: string;
    sourceFallback: string;
    historyTitle: string;
    historySubtitle: string;
    historyEmpty: string;
    reloadBtn: string;
    deleteBtn: string;
    savedNotice: string;
  };
}

export const TRANSLATIONS: Record<Lang, TranslationDictionary> = {
  fr: {
    brand: {
      name: 'Audita',
      tagline: 'Auditeur Financier SCF',
      aiBadge: 'AI',
      complianceFooter: 'SCF Algérie · Loi 07-11 · DZD',
    },
    auth: {
      titleSignIn: 'Connexion à votre espace Audita AI',
      titleRegister: 'Créer un compte Audita AI',
      subtitle:
        'Votre historique de factures SCF et diagnostics financiers est sauvegardé en toute sécurité dans Neon PostgreSQL.',
      tabSignIn: 'Se connecter',
      tabRegister: 'Créer un compte',
      fullNameLabel: 'Nom complet ou entreprise',
      fullNamePlaceholder: 'Ex. SARL Atlas Distribution',
      emailLabel: 'Adresse e-mail',
      emailPlaceholder: 'nom@entreprise.dz',
      passwordLabel: 'Mot de passe',
      passwordPlaceholder: 'Minimum 8 caractères',
      submitSignIn: 'Accéder au tableau de bord',
      submitRegister: 'Créer mon espace',
      submitting: 'Vérification en cours...',
      errors: {
        INVALID_NAME: 'Veuillez saisir un nom complet (au moins 2 caractères).',
        INVALID_EMAIL: 'Veuillez saisir une adresse e-mail valide.',
        WEAK_PASSWORD: 'Le mot de passe doit contenir au moins 8 caractères.',
        EMAIL_EXISTS: 'Un compte existe déjà avec cette adresse e-mail.',
        INVALID_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
        GENERIC_ERROR: 'Impossible de finaliser la connexion. Veuillez réessayer.',
      },
    },
    nav: {
      overview: "Vue d'Ensemble",
      scanner: 'Audit Factures & SCF',
      diagnostic: 'Diagnostic Financier',
      openMenu: 'Ouvrir le menu',
      closeMenu: 'Fermer le menu',
      languageLabel: 'Langue de l’interface',
      themeLabel: 'Thème d’affichage',
      themeLight: 'Clair',
      themeDark: 'Sombre',
      logout: 'Déconnexion',
      loggingOut: 'Déconnexion...',
    },
    status: {
      sain: 'Sain',
      modere: 'À surveiller',
      critique: 'Critique',
    },
    overview: {
      title: "Vue d'Ensemble",
      subtitle: 'Pilotage comptable SCF et indicateurs financiers en dinar algérien (DZD)',
      ctaScan: 'Audit Factures & SCF',
      ctaDiagnostic: 'Diagnostic Financier',
      kpiRevenues: 'Revenus totaux (HT)',
      kpiExpenses: 'Dépenses totales (HT)',
      kpiVat: 'Solde TVA net',
      kpiHealth: 'Score de santé financière',
      entriesCount: (count: number) =>
        `${count} ${count > 1 ? 'écritures enregistrées' : 'écriture enregistrée'}`,
      vatToPay: 'TVA à reverser',
      vatCredit: 'Crédit de TVA',
      vatBalanced: 'TVA équilibrée',
      vatCollectedSub: 'Collectée',
      vatDeductibleSub: 'Déductible',
      noHealthScore: '-- / 100',
      noHealthSub: 'Aucun bilan audité pour le moment',
      welcomeTitle: 'Bienvenue sur votre espace Audita AI',
      welcomeSubtitle:
        'Votre journal comptable et votre historique de diagnostics sont vierges. Choisissez une première action pour démarrer votre suivi conforme au SCF algérien.',
      welcomeScanTitle: 'Scanner votre première facture',
      welcomeScanDesc:
        'Importez une facture ou testez un exemple pour générer automatiquement les écritures Débit / Crédit conformes au SCF.',
      welcomeDiagTitle: 'Lancer votre premier diagnostic',
      welcomeDiagDesc:
        'Saisissez votre bilan comptable (Actif / Passif) pour calculer FRNG, BFR, Trésorerie Nette et 6 ratios clés.',
      cashflowTitle: 'Revenus vs Dépenses par mois',
      cashflowSubtitle: 'Montants hors taxes (HT) issus de vos factures enregistrées',
      cashflowLegendRev: 'Revenus',
      cashflowLegendExp: 'Dépenses',
      emptyCashflowHint:
        'Les barres mensuelles apparaîtront automatiquement après l’enregistrement de votre première facture.',
      expensesChartTitle: 'Répartition des dépenses',
      expensesChartSubtitle: 'Ventilation par catégorie de charge ou immobilisation',
      noExpensesChart:
        'Aucune dépense enregistrée pour le moment. Enregistrez une facture de dépense pour afficher ce graphique.',
      journalTitle: 'Journal comptable',
      filterAll: 'Tous',
      filterExpenses: 'Dépenses',
      filterRevenues: 'Revenus',
      searchPlaceholder: 'Rechercher un tiers, compte SCF ou catégorie...',
      colDate: 'Date',
      colParty: 'Tiers / Fournisseur',
      colCategory: 'Catégorie',
      colType: 'Nature',
      colHT: 'Montant HT',
      colTVA: 'TVA',
      colTTC: 'Total TTC',
      colAccounts: 'Comptes SCF',
      colAction: 'Action',
      typeExpense: 'Dépense',
      typeRevenue: 'Revenu',
      emptyJournal: 'Aucune écriture enregistrée dans votre journal.',
      loadingData: 'Chargement de vos données comptables...',
      deleteConfirmTitle: 'Supprimer cette écriture du journal',
    },
    scanner: {
      title: 'Audit Factures & SCF',
      subtitle:
        'Extraction OCR par vision IA, imputation sur le plan SCF (Loi 07-11) et contrôle de la partie double.',
      uploadCardTitle: 'Importer une facture',
      uploadPrompt: 'Déposez une image de facture ou cliquez pour sélectionner',
      uploadHint: 'Formats acceptés : PNG, JPG, WEBP',
      changeImage: 'Changer l’image',
      analyzeUploaded: 'Analyser cette facture',
      scanningText: 'Analyse OCR et règles SCF en cours...',
      presetsTitle: 'Tester un exemple algérien',
      presetsSubtitle:
        'Ces exemples optionnels permettent de tester les règles SCF (380/30, 404/44562, 706/4457) sans rien enregistrer automatiquement.',
      testSampleBtn: 'Tester cet exemple',
      emptyTitle: 'Prêt pour l’audit comptable SCF',
      emptyDescription:
        'Importez une facture fournisseur ou client, ou essayez un exemple optionnel pour générer les écritures SCF.',
      emptyStep1: '1. Lecture OCR des montants HT, TVA (19%, 9%, 0%) et TTC',
      emptyStep2: '2. Génération des écritures Débit / Crédit conformes au SCF',
      emptyStep3: '3. Contrôle d’équilibre puis sauvegarde dans votre base Neon',
      fallbackBanner:
        'Mode démonstration local actif (clé Gemini non configurée ou indisponible). Les règles SCF locales ont été appliquées.',
      errorInvalidFile: 'Veuillez sélectionner un fichier image valide (PNG, JPG ou WEBP).',
      errorUnreadableDocument:
        'Document illisible : aucun fournisseur ni montant n’a pu être lu. Aucune écriture n’a été créée. Réessayez avec une photo plus nette, ou saisissez la facture manuellement.',
      errorOcrNotConfigured:
        'La lecture automatique n’est pas configurée sur ce déploiement (clé Gemini absente). Aucune écriture n’a été créée.',
      errorOcrFailed:
        'La lecture automatique a échoué. Aucune écriture n’a été créée. Réessayez dans un instant.',
      errorSaveFailed: 'Impossible d’enregistrer la facture dans la base de données.',
      guardrailOk: (total: string) =>
        `Équilibre Débit = Crédit vérifié (${total}) · HT + TVA = TTC`,
      guardrailError: 'Écart détecté : vérifiez les montants et la partie double avant validation.',
      scfNoteTitle: 'Note de conformité SCF (Loi 07-11)',
      metadataTitle: 'Données de la pièce justificative',
      vendorLabel: 'Tiers (Fournisseur / Client)',
      dateLabel: 'Date facture',
      typeLabel: 'Type d’opération',
      categoryLabel: 'Catégorie',
      htLabel: 'Montant HT (DA)',
      tvaRateLabel: 'Taux TVA',
      tvaAmountLabel: 'Montant TVA (DA)',
      ttcLabel: 'Total TTC (DA)',
      recalcTva: 'Recalculer TVA/TTC',
      journalTitle: 'Écritures comptables générées (SCF)',
      addLine: 'Ajouter ligne',
      colAccount: 'N° Compte',
      colLabel: 'Libellé du compte',
      colDebit: 'Débit (DA)',
      colCredit: 'Crédit (DA)',
      totalDebit: 'Total Débit',
      totalCredit: 'Total Crédit',
      difference: 'Écart',
      balancedBadge: 'Équilibré',
      unbalancedBadge: 'Déséquilibré',
      validateSave: 'Valider & Enregistrer au Journal',
      savingText: 'Enregistrement...',
      savedSuccess: 'Écriture validée et sauvegardée dans votre journal.',
      viewOnDashboard: "Voir sur Vue d'Ensemble",
      overrideConfirm: 'Forcer l’enregistrement malgré un avertissement SCF',
    },
    diagnostic: {
      title: 'Diagnostic Financier',
      subtitle:
        'Analyse structurelle du bilan SCF (FRNG, BFR, Trésorerie Nette), calcul de 6 ratios clés et synthèse exécutive.',
      optionalSamplesLabel: 'Tester un exemple :',
      presetHealthy: 'PME Saine',
      presetStressed: 'PME en Tension',
      exportPdf: 'Exporter Rapport PDF',
      printHeaderTitle: 'Rapport de Diagnostic Financier SCF',
      printDatePrefix: 'Édité le',
      balanceSheetTitle: 'Saisie du Bilan Comptable (DZD)',
      companyNameLabel: 'Raison sociale de l’entreprise',
      companyNamePlaceholder: 'Ex. SARL Atlas Distribution',
      assetsTitle: 'ACTIF (الأصول)',
      liabilitiesTitle: 'PASSIF & RÉSULTAT (الخصوم)',
      actifNonCourant: 'Actif non courant (Immobilisations)',
      stocks: 'Stocks et en-cours',
      creances: 'Créances clients et assimilés',
      disponibilites: 'Disponibilités et trésorerie actif',
      capitauxPropres: 'Capitaux propres',
      passifNonCourant: 'Passif non courant (Dettes LMT)',
      passifCourant: 'Passif courant (Dettes CT)',
      resultatNet: 'Résultat net de l’exercice',
      totalActif: 'Total Actif',
      totalPassif: 'Total Passif',
      balancedSheet: 'Bilan équilibré',
      unbalancedSheet: (diff: string) => `Écart d’équilibre : ${diff}`,
      runAuditBtn: "Lancer l'Audit IA",
      runningAuditBtn: 'Audit et sauvegarde...',
      aggregatesTitle: 'Les 3 agrégats d’équilibre financier',
      frngLabel: 'FRNG (Fonds de Roulement Net Global)',
      frngFormula: '(Capitaux Propres + Passif Non Courant) - Actif Non Courant',
      bfrLabel: 'BFR (Besoin en Fonds de Roulement)',
      bfrFormula: '(Stocks + Créances) - Passif Courant',
      tnLabel: 'Trésorerie Nette (TN)',
      tnFormula: 'FRNG - BFR',
      positiveLabel: 'Excédentaire',
      negativeLabel: 'Déficitaire',
      ratiosTitle: 'Matrice des 6 ratios financiers clés',
      ratiosSubtitle: 'Calcul déterministe comparé aux normes prudentielles SCF.',
      ratioMeta: {
        liquiditeGenerale: {
          name: 'Liquidité générale',
          formula: 'Actif Courant / Passif Courant',
        },
        liquiditeReduite: {
          name: 'Liquidité réduite',
          formula: '(Actif Courant - Stocks) / Passif Courant',
        },
        liquiditeImmediate: {
          name: 'Liquidité immédiate',
          formula: 'Disponibilités / Passif Courant',
        },
        autonomieFinanciere: {
          name: 'Autonomie financière',
          formula: 'Capitaux Propres / Total Passif',
        },
        endettement: {
          name: 'Ratio d’endettement',
          formula: 'Total Dettes / Capitaux Propres',
        },
        roe: {
          name: 'Rentabilité financière (ROE)',
          formula: 'Résultat Net / Capitaux Propres',
        },
      },
      aiReportTitle: 'Rapport d’Audit Exécutif IA',
      emptyReportTitle: 'Aucun diagnostic généré pour le moment',
      emptyReportHint:
        'Saisissez les postes du bilan ci-dessus ou cliquez sur un exemple optionnel, puis lancez l’audit IA pour sauvegarder votre premier rapport.',
      scoreLabel: 'Score global',
      strengthsTitle: 'Points forts identifiés',
      risksTitle: 'Risques & points de vigilance',
      recommendationsTitle: 'Recommandations stratégiques',
      refreshInLang: 'Actualiser l’analyse en français',
      fallbackBanner:
        'Mode hors-ligne actif : synthèse générée localement à partir des ratios exacts (clé Gemini non configurée).',
      sourceAi: 'Analyse Gemini 2.5 Flash',
      sourceDemo: 'Données de référence',
      sourceFallback: 'Moteur local déterministe',
      historyTitle: 'Historique des Diagnostics',
      historySubtitle: 'Bilans audités sauvegardés dans votre base Neon PostgreSQL.',
      historyEmpty:
        'Aucun diagnostic enregistré dans votre historique pour le moment.',
      reloadBtn: 'Recharger',
      deleteBtn: 'Supprimer',
      savedNotice: 'Diagnostic sauvegardé dans votre historique.',
    },
  },
  ar: {
    brand: {
      name: 'أوديتا',
      tagline: 'مدققك المالي الذكي',
      aiBadge: 'AI',
      complianceFooter: 'النظام المحاسبي المالي · قانون 07-11 · دج',
    },
    auth: {
      titleSignIn: 'تسجيل الدخول إلى أوديتا AI',
      titleRegister: 'إنشاء حساب جديد في أوديتا AI',
      subtitle:
        'يتم حفظ سجل فواتيرك وفق النظام المحاسبي المالي وتشخيصاتك المالية بأمان في قاعدة بيانات Neon PostgreSQL.',
      tabSignIn: 'تسجيل الدخول',
      tabRegister: 'إنشاء حساب',
      fullNameLabel: 'الاسم الكامل أو اسم المؤسسة',
      fullNamePlaceholder: 'مثال: ش.ذ.م.م أطلس للتوزيع',
      emailLabel: 'البريد الإلكتروني',
      emailPlaceholder: 'name@company.dz',
      passwordLabel: 'كلمة المرور',
      passwordPlaceholder: '8 أحرف على الأقل',
      submitSignIn: 'الدخول إلى لوحة القيادة',
      submitRegister: 'إنشاء الحساب والبدء',
      submitting: 'جاري التحقق...',
      errors: {
        INVALID_NAME: 'يرجى إدخال اسم لا يقل عن حرفين.',
        INVALID_EMAIL: 'يرجى إدخال بريد إلكتروني صالح.',
        WEAK_PASSWORD: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
        EMAIL_EXISTS: 'يوجد حساب مسجل مسبقاً بهذا البريد الإلكتروني.',
        INVALID_CREDENTIALS: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
        GENERIC_ERROR: 'تعذر إتمام العملية. يرجى المحاولة مجدداً.',
      },
    },
    nav: {
      overview: 'لوحة القيادة',
      scanner: 'تدقيق الفواتير والقيود',
      diagnostic: 'التشخيص المالي',
      openMenu: 'فتح القائمة',
      closeMenu: 'إغلاق القائمة',
      languageLabel: 'لغة الواجهة',
      themeLabel: 'مظهر العرض',
      themeLight: 'نهاري',
      themeDark: 'ليلي',
      logout: 'تسجيل الخروج',
      loggingOut: 'جاري الخروج...',
    },
    status: {
      sain: 'سليم',
      modere: 'يستدعي المتابعة',
      critique: 'حرج',
    },
    overview: {
      title: 'لوحة القيادة',
      subtitle: 'متابعة المحاسبة وفق النظام المحاسبي المالي والمؤشرات بالدينار الجزائري',
      ctaScan: 'تدقيق الفواتير والقيود',
      ctaDiagnostic: 'التشخيص المالي',
      kpiRevenues: 'إجمالي الإيرادات (خارج الرسم)',
      kpiExpenses: 'إجمالي المصاريف (خارج الرسم)',
      kpiVat: 'صافي الرسم على القيمة المضافة',
      kpiHealth: 'مؤشر الصحة المالية',
      entriesCount: (count: number) => `${count} قيود مسجلة`,
      vatToPay: 'رسم مستحق الدفع',
      vatCredit: 'رصيد رسم قابل للاسترجاع',
      vatBalanced: 'رصيد متوازن',
      vatCollectedSub: 'المحصل',
      vatDeductibleSub: 'القابل للاسترجاع',
      noHealthScore: '-- / 100',
      noHealthSub: 'لا توجد ميزانية مدققة بعد',
      welcomeTitle: 'مرحباً بك في فضاء أوديتا AI',
      welcomeSubtitle:
        'دفتر اليومية وسجل التشخيصات فارغان حالياً. اختر إحدى الخطوات التالية لبدء التدقيق المحاسبي والمالي وفق النظام المحاسبي المالي الجزائري.',
      welcomeScanTitle: 'مسح أول فاتورة',
      welcomeScanDesc:
        'استورد صورة فاتورة أو جرّب مثالاً لتوليد قيود المدين والدائن المطابقة للنظام المحاسبي المالي آلياً.',
      welcomeDiagTitle: 'بدء أول تشخيص مالي',
      welcomeDiagDesc:
        'أدخل أرصدة الميزانية (الأصول والخصوم) لحساب FRNG وBFR والخزينة الصافية و6 نسب مالية أساسية.',
      cashflowTitle: 'الإيرادات مقابل المصاريف شهرياً',
      cashflowSubtitle: 'المبالغ خارج الرسم (HT) من فواتيرك المسجلة',
      cashflowLegendRev: 'الإيرادات',
      cashflowLegendExp: 'المصاريف',
      emptyCashflowHint: 'سيظهر المخطط الشهري تلقائياً فور حفظ أول فاتورة في يوميتك.',
      expensesChartTitle: 'توزيع المصاريف حسب الفئة',
      expensesChartSubtitle: 'تصنيف الأعباء والتثبيتات المسجلة',
      noExpensesChart: 'لا توجد مصاريف مسجلة حالياً. قم بحفظ فاتورة مصروف لعرض التوزيع.',
      journalTitle: 'سجل القيود المحاسبية',
      filterAll: 'الكل',
      filterExpenses: 'المصاريف',
      filterRevenues: 'الإيرادات',
      searchPlaceholder: 'ابحث باسم المورد، رقم الحساب أو الفئة...',
      colDate: 'التاريخ',
      colParty: 'المتعامل (مورد / زبون)',
      colCategory: 'الفئة',
      colType: 'الطبيعة',
      colHT: 'خارج الرسم HT',
      colTVA: 'الرسم TVA',
      colTTC: 'الإجمالي TTC',
      colAccounts: 'حسابات SCF',
      colAction: 'إجراء',
      typeExpense: 'مصروف',
      typeRevenue: 'إيراد',
      emptyJournal: 'لا توجد قيود مسجلة في يوميتك بعد.',
      loadingData: 'جاري تحميل بياناتك المحاسبية...',
      deleteConfirmTitle: 'حذف هذا القيد من اليومية',
    },
    scanner: {
      title: 'تدقيق الفواتير والقيود',
      subtitle:
        'قراءة الفواتير بالرؤية الذكية، وتوليد قيود النظام المحاسبي المالي (قانون 07-11) مع التحقق من القيد المزدوج.',
      uploadCardTitle: 'استيراد صورة فاتورة',
      uploadPrompt: 'أسقط صورة الفاتورة هنا أو انقر للاختيار',
      uploadHint: 'الصيغ المدعومة: PNG، JPG، WEBP',
      changeImage: 'تغيير الصورة',
      analyzeUploaded: 'تحليل الفاتورة المستوردة',
      scanningText: 'جاري قراءة الفاتورة وتطبيق قواعد SCF...',
      presetsTitle: 'تجربة مثال جزائري',
      presetsSubtitle:
        'أمثلة اختيارية لاختبار قواعد النظام المحاسبي المالي (380/30، 404/44562، 706/4457) دون حفظ تلقائي.',
      testSampleBtn: 'تجربة هذا المثال',
      emptyTitle: 'جاهز لتدقيق الفواتير والقيود',
      emptyDescription:
        'قم برفع صورة فاتورة أو اختر مثالاً اختيارياً لتوليد القيود ومراجعتها قبل الحفظ.',
      emptyStep1: '1. استخراج المبالغ خارج الرسم، الرسم (19%، 9%، 0%) والإجمالي',
      emptyStep2: '2. توليد قيود المدين والدائن المطابقة للنظام المحاسبي المالي',
      emptyStep3: '3. التحقق من التوازن ثم الحفظ الدائم في قاعدة Neon',
      fallbackBanner:
        'الوضع المحلي نشط (مفتاح Gemini غير مضبوط أو غير متاح). تم تطبيق قواعد التحقق المحاسبي المحلية.',
      errorInvalidFile: 'يرجى اختيار ملف صورة صالح (PNG أو JPG أو WEBP).',
      errorUnreadableDocument:
        'المستند غير مقروء: لم يتم التعرف على أي مورد أو مبلغ. لم يتم إنشاء أي قيد. أعد المحاولة بصورة أوضح، أو أدخل الفاتورة يدويا.',
      errorOcrNotConfigured:
        'القراءة التلقائية غير مهيأة في هذا النشر (مفتاح Gemini غير موجود). لم يتم إنشاء أي قيد.',
      errorOcrFailed:
        'فشلت القراءة التلقائية. لم يتم إنشاء أي قيد. أعد المحاولة بعد قليل.',
      errorSaveFailed: 'تعذر حفظ الفاتورة في قاعدة البيانات.',
      guardrailOk: (total: string) =>
        `توازن المدين والدائن محقق (${total}) · خارج الرسم + الرسم = الإجمالي`,
      guardrailError: 'يوجد فارق أو تنبيه محاسبي: يرجى مراجعة المبالغ والقيود قبل الحفظ.',
      scfNoteTitle: 'ملاحظة المطابقة للنظام المحاسبي المالي',
      metadataTitle: 'بيانات الفاتورة',
      vendorLabel: 'المتعامل (المورد / الزبون)',
      dateLabel: 'تاريخ الفاتورة',
      typeLabel: 'نوع العملية',
      categoryLabel: 'الفئة',
      htLabel: 'المبلغ خارج الرسم (دج)',
      tvaRateLabel: 'نسبة الرسم TVA',
      tvaAmountLabel: 'مبلغ الرسم (دج)',
      ttcLabel: 'المبلغ الإجمالي TTC (دج)',
      recalcTva: 'إعادة حساب الرسم',
      journalTitle: 'القيود المحاسبية المقترحة (SCF)',
      addLine: 'إضافة سطر',
      colAccount: 'رقم الحساب',
      colLabel: 'تسمية الحساب',
      colDebit: 'مدين (دج)',
      colCredit: 'دائن (دج)',
      totalDebit: 'مجموع المدين',
      totalCredit: 'مجموع الدائن',
      difference: 'الفارق',
      balancedBadge: 'متوازن',
      unbalancedBadge: 'غير متوازن',
      validateSave: 'اعتماد وتسجيل في اليومية',
      savingText: 'جاري الحفظ...',
      savedSuccess: 'تم اعتماد الفاتورة وحفظ القيد في قاعدتك.',
      viewOnDashboard: 'عرض في لوحة القيادة',
      overrideConfirm: 'تأكيد التسجيل رغم وجود تنبيه محاسبي',
    },
    diagnostic: {
      title: 'التشخيص المالي',
      subtitle:
        'تحليل التوازن المالي للميزانية (FRNG، BFR، الخزينة الصافية) وحساب 6 نسب مالية أساسية مع التقرير التنفيذي.',
      optionalSamplesLabel: 'تجربة مثال:',
      presetHealthy: 'مؤسسة سليمة',
      presetStressed: 'مؤسسة في حالة توتر',
      exportPdf: 'تصدير التقرير PDF',
      printHeaderTitle: 'تقرير التشخيص المالي وفق النظام المحاسبي المالي',
      printDatePrefix: 'تاريخ التحرير:',
      balanceSheetTitle: 'إدخال بيانات الميزانية الختامية (دج)',
      companyNameLabel: 'اسم المؤسسة',
      companyNamePlaceholder: 'مثال: ش.ذ.م.م أطلس للتوزيع',
      assetsTitle: 'الأصول (ACTIF)',
      liabilitiesTitle: 'الخصوم والنتيجة (PASSIF)',
      actifNonCourant: 'الأصول غير الجارية (التثبيتات)',
      stocks: 'المخزونات والمنتجات قيد التنفيذ',
      creances: 'الزبائن والحسابات الدائنة',
      disponibilites: 'الأموال الجاهزة والخزينة',
      capitauxPropres: 'رؤوس الأموال الخاصة',
      passifNonCourant: 'الخصوم غير الجارية (ديون متوسطة وطويلة الأجل)',
      passifCourant: 'الخصوم الجارية (ديون قصيرة الأجل)',
      resultatNet: 'النتيجة الصافية للسنة المالية',
      totalActif: 'مجموع الأصول',
      totalPassif: 'مجموع الخصوم',
      balancedSheet: 'الميزانية متوازنة',
      unbalancedSheet: (diff: string) => `فارق التوازن: ${diff}`,
      runAuditBtn: 'تشغيل التدقيق الذكي',
      runningAuditBtn: 'جاري التحليل والحفظ...',
      aggregatesTitle: 'مؤشرات التوازن المالي الثلاثة',
      frngLabel: 'FRNG (رأس المال العامل الصافي الإجمالي)',
      frngFormula: '(رؤوس الأموال الخاصة + الخصوم غير الجارية) - الأصول غير الجارية',
      bfrLabel: 'BFR (احتياج رأس المال العامل)',
      bfrFormula: '(المخزونات + الحقوق) - الخصوم الجارية',
      tnLabel: 'TN (الخزينة الصافية)',
      tnFormula: 'FRNG - BFR',
      positiveLabel: 'فائض',
      negativeLabel: 'عجز',
      ratiosTitle: 'مصفوفة النسب المالية الستة الأساسية',
      ratiosSubtitle: 'حساب رياضي دقيق مقارن بالمعايير المرجعية.',
      ratioMeta: {
        liquiditeGenerale: {
          name: 'نسبة السيولة العامة',
          formula: 'الأصول الجارية / الخصوم الجارية',
        },
        liquiditeReduite: {
          name: 'نسبة السيولة المختصرة',
          formula: '(الأصول الجارية - المخزونات) / الخصوم الجارية',
        },
        liquiditeImmediate: {
          name: 'نسبة السيولة الفورية',
          formula: 'الأموال الجاهزة / الخصوم الجارية',
        },
        autonomieFinanciere: {
          name: 'نسبة الاستقلالية المالية',
          formula: 'رؤوس الأموال الخاصة / مجموع الخصوم',
        },
        endettement: {
          name: 'نسبة المديونية',
          formula: 'إجمالي الديون / رؤوس الأموال الخاصة',
        },
        roe: {
          name: 'مردودية الأموال الخاصة (ROE)',
          formula: 'النتيجة الصافية / رؤوس الأموال الخاصة',
        },
      },
      aiReportTitle: 'تقرير التدقيق التنفيذي',
      emptyReportTitle: 'لا يوجد تقرير تشخيص مالي بعد',
      emptyReportHint:
        'أدخل بيانات الميزانية أعلاه أو جرّب مثالاً اختيارياً، ثم اضغط على تشغيل التدقيق الذكي لحفظ أول تقرير في سجلك.',
      scoreLabel: 'التقييم العام',
      strengthsTitle: 'نقاط القوة الرئيسية',
      risksTitle: 'المخاطر ونقاط اليقظة',
      recommendationsTitle: 'التوصيات الاستراتيجية',
      refreshInLang: 'تحديث التقرير باللغة العربية',
      fallbackBanner:
        'الوضع المحلي نشط: تم توليد التقرير محلياً استناداً إلى النسب المحسوبة بدقة (مفتاح Gemini غير مضبوط).',
      sourceAi: 'تحليل Gemini 2.5 Flash',
      sourceDemo: 'بيانات مرجعية',
      sourceFallback: 'محرك تحليلي محلي',
      historyTitle: 'سجل التشخيصات',
      historySubtitle: 'التشخيصات المحفوظة في قاعدة بيانات Neon PostgreSQL الخاصة بك.',
      historyEmpty: 'لا توجد تشخيصات محفوظة في سجلك حتى الآن.',
      reloadBtn: 'إعادة تحميل',
      deleteBtn: 'حذف',
      savedNotice: 'تم حفظ التشخيص في السجل.',
    },
  },
};
