export interface ScfAccount {
  code: string;
  labelFr: string;
  labelAr: string;
  accountClass: 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

export const SCF_ACCOUNTS: ScfAccount[] = [
  { code: '204', labelFr: 'Logiciels informatiques et assimilés', labelAr: 'برمجيات المعلوماتية وما شابهها', accountClass: 2 },
  { code: '213', labelFr: 'Constructions', labelAr: 'البناءات', accountClass: 2 },
  { code: '215', labelFr: 'Installations techniques, matériel et outillage', labelAr: 'المنشآت التقنية والمعدات والأدوات', accountClass: 2 },
  { code: '218', labelFr: 'Autres immobilisations corporelles (Matériel IT / Mobilier)', labelAr: 'تثبيتات عينية أخرى (معدات إعلام آلي / أثاث)', accountClass: 2 },
  { code: '30', labelFr: 'Stocks de marchandises', labelAr: 'مخزونات البضائع', accountClass: 3 },
  { code: '31', labelFr: 'Matières premières et fournitures', labelAr: 'المواد الأولية واللوازم', accountClass: 3 },
  { code: '32', labelFr: 'Autres approvisionnements', labelAr: 'تموينات أخرى', accountClass: 3 },
  { code: '380', labelFr: 'Achats de marchandises stockées', labelAr: 'مشتريات البضائع المخزنة', accountClass: 3 },
  { code: '381', labelFr: 'Achats de matières premières stockées', labelAr: 'مشتريات المواد الأولية المخزنة', accountClass: 3 },
  { code: '382', labelFr: "Achats d'autres approvisionnements", labelAr: 'مشتريات التموينات الأخرى', accountClass: 3 },
  { code: '401', labelFr: 'Fournisseurs de stocks et services', labelAr: 'موردو المخزونات والخدمات', accountClass: 4 },
  { code: '404', labelFr: "Fournisseurs d'immobilisations", labelAr: 'موردو التثبيتات', accountClass: 4 },
  { code: '411', labelFr: 'Clients', labelAr: 'الزبائن', accountClass: 4 },
  { code: '421', labelFr: 'Personnel, rémunérations dues', labelAr: 'المستخدمون، الأجور المستحقة', accountClass: 4 },
  { code: '4456', labelFr: 'TVA déductible sur biens et services', labelAr: 'الرسم على القيمة المضافة القابل للاسترجاع', accountClass: 4 },
  { code: '44562', labelFr: 'TVA déductible sur immobilisations', labelAr: 'الرسم على القيمة المضافة القابل للاسترجاع على التثبيتات', accountClass: 4 },
  { code: '4457', labelFr: 'TVA collectée', labelAr: 'الرسم على القيمة المضافة المحصل', accountClass: 4 },
  { code: '512', labelFr: 'Banques comptes courants', labelAr: 'البنوك الحسابات الجارية', accountClass: 5 },
  { code: '53', labelFr: 'Caisse', labelAr: 'الصندوق', accountClass: 5 },
  { code: '600', labelFr: 'Achats de marchandises vendues', labelAr: 'مشتريات البضائع المبيعة', accountClass: 6 },
  { code: '607', labelFr: 'Achats non stockés de matières et fournitures', labelAr: 'المشتريات غير المخزنة من المواد واللوازم', accountClass: 6 },
  { code: '613', labelFr: 'Locations', labelAr: 'الإيجارات', accountClass: 6 },
  { code: '615', labelFr: 'Entretien, réparations et maintenance', labelAr: 'الصيانة والتصليحات', accountClass: 6 },
  { code: '616', labelFr: "Primes d'assurances", labelAr: 'أقساط التأمينات', accountClass: 6 },
  { code: '622', labelFr: "Rémunérations d'intermédiaires et honoraires", labelAr: 'أجور الوسطاء والأتعاب', accountClass: 6 },
  { code: '623', labelFr: 'Publicité, publication, relations publiques', labelAr: 'الإشهار والنشر والعلاقات العامة', accountClass: 6 },
  { code: '624', labelFr: 'Transports de biens et personnel', labelAr: 'نقل السلع والنقل الجماعي للمستخدمين', accountClass: 6 },
  { code: '626', labelFr: 'Frais postaux et télécommunications', labelAr: 'مصاريف البريد والاتصالات السلكية واللاسلكية', accountClass: 6 },
  { code: '627', labelFr: 'Services bancaires et assimilés', labelAr: 'الخدمات المصرفية وما شابهها', accountClass: 6 },
  { code: '631', labelFr: 'Rémunérations du personnel', labelAr: 'أجور المستخدمين', accountClass: 6 },
  { code: '668', labelFr: 'Autres charges financières (Escompte accordé)', labelAr: 'أعباء مالية أخرى (خصم ممنوح)', accountClass: 6 },
  { code: '700', labelFr: 'Ventes de marchandises', labelAr: 'المبيعات من البضائع', accountClass: 7 },
  { code: '701', labelFr: 'Ventes de produits finis', labelAr: 'المبيعات من المنتجات التامة', accountClass: 7 },
  { code: '706', labelFr: 'Autres prestations de services', labelAr: 'تقديم خدمات أخرى', accountClass: 7 },
  { code: '768', labelFr: 'Autres produits financiers (Escompte obtenu)', labelAr: 'منتوجات مالية أخرى (خصم مكتسب)', accountClass: 7 },
];

export const SCF_ACCOUNTS_MAP = new Map<string, ScfAccount>(
  SCF_ACCOUNTS.map((account) => [account.code, account])
);

export function findScfAccount(code: string): ScfAccount | undefined {
  return SCF_ACCOUNTS_MAP.get(code.trim());
}
