/**
 * Cœur comptable d'Audita — règles pures, sans base de données.
 *
 * Ce module contient ce qui doit être vrai quel que soit le stockage :
 * l'équilibre débit/crédit, l'appartenance au plan comptable SCF, la
 * numérotation continue par journal et par exercice, le verrouillage des
 * périodes, le grand livre, la balance, la balance auxiliaire, la TVA et
 * l'export. Il est écrit en JavaScript pur pour être testé directement par
 * `node --test`, sans compilation ni base.
 *
 * Conventions :
 *  - montants en dinars, arrondis au centime (2 décimales) ;
 *  - une ligne porte soit un débit, soit un crédit, jamais les deux ;
 *  - une écriture « validée » est immuable et seule une écriture validée
 *    entre dans les états comptables.
 */

import { findScfAccount, SCF_CLASSES } from './scf.mjs';

export const TVA_COLLECTEE = '4457';
export const TVA_DEDUCTIBLE = '4456';
export const TVA_DEDUCTIBLE_IMMO = '44562';

/** Comptes collectifs : le tiers est obligatoire sur ces comptes. */
export const PREFIXES_TIERS_OBLIGATOIRE = ['40', '41'];

/** Comptes dont la balance est ventilée par tiers (balance auxiliaire). */
export const PREFIXES_AUXILIAIRE = ['40', '41', '42', '43', '45', '46'];

export const MOIS_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

export function round2(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatMontant(value) {
  const n = round2(value);
  const sign = n < 0 ? '-' : '';
  const [entier, decimales] = Math.abs(n).toFixed(2).split('.');
  return `${sign}${entier.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}.${decimales}`;
}

export function classeDe(compte) {
  const c = String(compte || '').trim();
  return c ? Number(c[0]) : 0;
}

export function libelleCompte(compte) {
  const found = findScfAccount(compte);
  return found ? found.libelleFr : String(compte || '');
}

export function isCompteTiersObligatoire(compte) {
  const c = String(compte || '').trim();
  return PREFIXES_TIERS_OBLIGATOIRE.some((p) => c.startsWith(p));
}

export function isCompteAuxiliaire(compte) {
  const c = String(compte || '').trim();
  return PREFIXES_AUXILIAIRE.some((p) => c.startsWith(p));
}

export function moisDe(date) {
  return String(date || '').slice(0, 7);
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function err(code, messageFr, messageAr, extra = {}) {
  return { code, messageFr, messageAr, ...extra };
}

export function totauxLignes(lignes = []) {
  let debit = 0;
  let credit = 0;
  for (const ligne of lignes) {
    debit += round2(ligne.debit || 0);
    credit += round2(ligne.credit || 0);
  }
  return { debit: round2(debit), credit: round2(credit), ecart: round2(debit - credit) };
}

/**
 * Contrôle une écriture avant enregistrement.
 *
 * @param {{date:string, journalCode:string, libelle:string, lignes:Array}} input
 * @param {{plan?:Array<string>|Set<string>, exercice?:{dateDebut:string,dateFin:string,statut?:string},
 *          journaux?:Array<string>, periodesFermees?:Array<string>}} ctx
 * @returns {{ok:boolean, errors:Array, totaux:{debit:number,credit:number,ecart:number}}}
 */
export function validateEcriture(input, ctx = {}) {
  const errors = [];
  const lignes = Array.isArray(input?.lignes) ? input.lignes : [];
  const plan = ctx.plan instanceof Set ? ctx.plan : new Set(ctx.plan || []);
  const journaux = new Set(ctx.journaux || ['AC', 'VE', 'BQ', 'CA', 'OD']);
  const periodesFermees = new Set(ctx.periodesFermees || []);
  const exercice = ctx.exercice || null;

  if (!isValidDate(input?.date)) {
    errors.push(err('DATE_INVALIDE', 'La date de l’écriture est invalide.', 'تاريخ القيد غير صحيح.'));
  }
  if (exercice && isValidDate(input?.date)) {
    if (input.date < exercice.dateDebut || input.date > exercice.dateFin) {
      errors.push(err(
        'HORS_EXERCICE',
        `La date ${input.date} sort de l’exercice (${exercice.dateDebut} → ${exercice.dateFin}).`,
        `التاريخ ${input.date} خارج السنة المالية (${exercice.dateDebut} → ${exercice.dateFin}).`
      ));
    }
    if (exercice.statut === 'cloture') {
      errors.push(err('EXERCICE_CLOTURE', 'L’exercice est clôturé : aucune écriture ne peut y être saisie.', 'السنة المالية مغلقة: لا يمكن تسجيل أي قيد.'));
    }
  }
  const journalCode = String(input?.journalCode || '').trim().toUpperCase();
  if (!journalCode) {
    errors.push(err('JOURNAL_MANQUANT', 'Le journal est obligatoire.', 'اليومية إلزامية.'));
  } else if (!journaux.has(journalCode)) {
    errors.push(err('JOURNAL_INCONNU', `Journal « ${journalCode} » inconnu.`, `اليومية « ${journalCode} » غير معروفة.`));
  }
  if (!String(input?.libelle || '').trim()) {
    errors.push(err('LIBELLE_MANQUANT', 'Le libellé de l’écriture est obligatoire.', 'بيان القيد إلزامي.'));
  }

  if (isValidDate(input?.date) && periodesFermees.has(moisDe(input.date))) {
    errors.push(err(
      'PERIODE_FERMEE',
      `La période ${moisDe(input.date)} est verrouillée : aucune écriture ne peut y être ajoutée, modifiée ou supprimée.`,
      `الفترة ${moisDe(input.date)} مقفلة: لا يمكن إضافة أو تعديل أو حذف أي قيد فيها.`,
      { mois: moisDe(input.date) }
    ));
  }

  if (lignes.length < 2) {
    errors.push(err('LIGNES_INSUFFISANTES', 'Une écriture doit comporter au moins deux lignes.', 'يجب أن يتضمن القيد سطرين على الأقل.'));
  }

  lignes.forEach((ligne, index) => {
    const position = index + 1;
    const compte = String(ligne?.compte || '').trim();
    const debit = round2(ligne?.debit || 0);
    const credit = round2(ligne?.credit || 0);

    if (!compte) {
      errors.push(err('COMPTE_MANQUANT', `Ligne ${position} : le compte est obligatoire.`, `السطر ${position}: الحساب إلزامي.`, { ligne: position }));
    } else if (plan.size > 0 && !plan.has(compte)) {
      errors.push(err(
        'COMPTE_HORS_PLAN',
        `Ligne ${position} : le compte ${compte} n’existe pas dans le plan comptable SCF.`,
        `السطر ${position}: الحساب ${compte} غير موجود في المخطط المحاسبي.`,
        { ligne: position, compte }
      ));
    }
    if (debit < 0 || credit < 0) {
      errors.push(err('MONTANT_NEGATIF', `Ligne ${position} : un montant ne peut pas être négatif.`, `السطر ${position}: المبلغ لا يمكن أن يكون سالباً.`, { ligne: position }));
    }
    if (debit > 0 && credit > 0) {
      errors.push(err('DEBIT_ET_CREDIT', `Ligne ${position} : une ligne porte un débit ou un crédit, pas les deux.`, `السطر ${position}: السطر يحمل مديناً أو دائناً وليس الاثنين.`, { ligne: position }));
    }
    if (debit === 0 && credit === 0) {
      errors.push(err('LIGNE_VIDE', `Ligne ${position} : le montant est vide.`, `السطر ${position}: المبلغ فارغ.`, { ligne: position }));
    }
    if (compte && isCompteTiersObligatoire(compte) && !String(ligne?.tiers || '').trim()) {
      errors.push(err(
        'TIERS_MANQUANT',
        `Ligne ${position} : le compte ${compte} est un compte collectif, le tiers est obligatoire.`,
        `السطر ${position}: الحساب ${compte} حساب جماعي، تحديد الغير إلزامي.`,
        { ligne: position, compte }
      ));
    }
  });

  const totaux = totauxLignes(lignes);
  if (totaux.debit === 0 && totaux.credit === 0) {
    errors.push(err('ECRITURE_VIDE', 'L’écriture ne porte aucun montant.', 'القيد لا يحمل أي مبلغ.'));
  } else if (totaux.ecart !== 0) {
    errors.push(err(
      'DESEQUILIBRE',
      `Écriture déséquilibrée : débit ${formatMontant(totaux.debit)} ≠ crédit ${formatMontant(totaux.credit)} (écart ${formatMontant(totaux.ecart)}).`,
      `القيد غير متوازن: المدين ${formatMontant(totaux.debit)} ≠ الدائن ${formatMontant(totaux.credit)} (الفارق ${formatMontant(totaux.ecart)}).`,
      { ecart: totaux.ecart }
    ));
  }

  return { ok: errors.length === 0, errors, totaux };
}

/** Numéro suivant d'un journal : jamais réutilisé, jamais sauté. */
export function numeroSuivant(numeros = []) {
  let max = 0;
  for (const n of numeros) {
    const value = Number(n);
    if (Number.isInteger(value) && value > max) max = value;
  }
  return max + 1;
}

/**
 * Vérifie qu'une suite de numéros est continue et sans doublon.
 * @returns {{ok:boolean, doublons:number[], manquants:number[], max:number}}
 */
export function verifierSequence(numeros = []) {
  const values = numeros.map(Number).filter((n) => Number.isInteger(n) && n > 0).sort((a, b) => a - b);
  const doublons = [];
  const manquants = [];
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] === values[i - 1]) doublons.push(values[i]);
    for (let missing = values[i - 1] + 1; missing < values[i]; missing += 1) manquants.push(missing);
  }
  if (values.length > 0 && values[0] !== 1) {
    for (let missing = 1; missing < values[0]; missing += 1) manquants.push(missing);
  }
  return { ok: doublons.length === 0 && manquants.length === 0, doublons, manquants, max: values.length ? values[values.length - 1] : 0 };
}

/** Une écriture validée seulement entre dans les états. */
export function ecrituresValidees(ecritures = []) {
  return ecritures.filter((e) => e.statut === 'validee');
}

function dansPeriode(date, from, to) {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

function lignesAplaties(ecritures, { from, to, compte } = {}) {
  const rows = [];
  for (const ecriture of ecrituresValidees(ecritures)) {
    if (!dansPeriode(ecriture.date, from, to)) continue;
    for (const ligne of ecriture.lignes || []) {
      if (compte && String(ligne.compte) !== String(compte)) continue;
      rows.push({
        ecritureId: ecriture.id,
        date: ecriture.date,
        journalCode: ecriture.journalCode,
        numero: ecriture.numero,
        libelle: ligne.libelle || ecriture.libelle || '',
        ecritureLibelle: ecriture.libelle || '',
        compte: String(ligne.compte),
        tiers: ligne.tiers ? String(ligne.tiers) : '',
        debit: round2(ligne.debit || 0),
        credit: round2(ligne.credit || 0),
      });
    }
  }
  rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.journalCode !== b.journalCode) return a.journalCode < b.journalCode ? -1 : 1;
    return (a.numero || 0) - (b.numero || 0);
  });
  return rows;
}

/** Grand livre : mouvements et solde progressif par compte. */
export function buildGrandLivre(ecritures = [], options = {}) {
  const rows = lignesAplaties(ecritures, options);
  const parCompte = new Map();
  for (const row of rows) {
    if (!parCompte.has(row.compte)) {
      parCompte.set(row.compte, {
        compte: row.compte,
        libelle: libelleCompte(row.compte),
        totalDebit: 0,
        totalCredit: 0,
        solde: 0,
        mouvements: [],
      });
    }
    const compte = parCompte.get(row.compte);
    compte.totalDebit = round2(compte.totalDebit + row.debit);
    compte.totalCredit = round2(compte.totalCredit + row.credit);
    compte.solde = round2(compte.totalDebit - compte.totalCredit);
    compte.mouvements.push({
      date: row.date,
      journalCode: row.journalCode,
      numero: row.numero,
      libelle: row.libelle,
      tiers: row.tiers,
      debit: row.debit,
      credit: row.credit,
      solde: compte.solde,
    });
  }
  const comptes = Array.from(parCompte.values()).sort((a, b) => a.compte.localeCompare(b.compte));
  const totaux = comptes.reduce(
    (acc, c) => ({ debit: round2(acc.debit + c.totalDebit), credit: round2(acc.credit + c.totalCredit) }),
    { debit: 0, credit: 0 }
  );
  return { comptes, totaux };
}

/** Balance générale : un solde par compte, contrôlée équilibrée. */
export function buildBalance(ecritures = [], options = {}) {
  const { comptes } = buildGrandLivre(ecritures, options);
  const lignes = comptes.map((compte) => ({
    compte: compte.compte,
    libelle: compte.libelle,
    classe: classeDe(compte.compte),
    debit: compte.totalDebit,
    credit: compte.totalCredit,
    soldeDebit: compte.solde > 0 ? compte.solde : 0,
    soldeCredit: compte.solde < 0 ? round2(-compte.solde) : 0,
  }));
  const totaux = lignes.reduce(
    (acc, l) => ({
      debit: round2(acc.debit + l.debit),
      credit: round2(acc.credit + l.credit),
      soldeDebit: round2(acc.soldeDebit + l.soldeDebit),
      soldeCredit: round2(acc.soldeCredit + l.soldeCredit),
    }),
    { debit: 0, credit: 0, soldeDebit: 0, soldeCredit: 0 }
  );
  return {
    lignes,
    totaux,
    equilibre: totaux.debit === totaux.credit && totaux.soldeDebit === totaux.soldeCredit,
    ecart: round2(totaux.debit - totaux.credit),
  };
}

/**
 * Balance auxiliaire par tiers et contrôle collectif :
 * pour chaque compte collectif, la somme des soldes par tiers doit égaler
 * le solde du compte. Un écart signale des lignes sans tiers.
 */
export function buildAuxiliaire(ecritures = [], options = {}) {
  const rows = lignesAplaties(ecritures, options);
  const parCompte = new Map();
  for (const row of rows) {
    if (!isCompteAuxiliaire(row.compte)) continue;
    if (!parCompte.has(row.compte)) {
      parCompte.set(row.compte, {
        compte: row.compte,
        libelle: libelleCompte(row.compte),
        debit: 0,
        credit: 0,
        tiers: new Map(),
        nonAffecte: 0,
      });
    }
    const compte = parCompte.get(row.compte);
    compte.debit = round2(compte.debit + row.debit);
    compte.credit = round2(compte.credit + row.credit);
    const cle = row.tiers || '';
    if (!cle) {
      compte.nonAffecte = round2(compte.nonAffecte + row.debit - row.credit);
      continue;
    }
    if (!compte.tiers.has(cle)) compte.tiers.set(cle, { tiers: cle, debit: 0, credit: 0 });
    const tiers = compte.tiers.get(cle);
    tiers.debit = round2(tiers.debit + row.debit);
    tiers.credit = round2(tiers.credit + row.credit);
  }

  const comptes = Array.from(parCompte.values())
    .sort((a, b) => a.compte.localeCompare(b.compte))
    .map((compte) => {
      const tiers = Array.from(compte.tiers.values())
        .map((t) => ({ ...t, solde: round2(t.debit - t.credit) }))
        .sort((a, b) => a.tiers.localeCompare(b.tiers));
      const solde = round2(compte.debit - compte.credit);
      const sommeTiers = round2(tiers.reduce((acc, t) => acc + t.solde, 0));
      return {
        compte: compte.compte,
        libelle: compte.libelle,
        debit: compte.debit,
        credit: compte.credit,
        solde,
        tiers,
        nonAffecte: compte.nonAffecte,
        sommeTiers,
        ecart: round2(solde - sommeTiers),
        equilibre: round2(solde - sommeTiers) === 0,
      };
    });

  return {
    comptes,
    equilibre: comptes.every((c) => c.equilibre),
    totalCollectif: round2(comptes.reduce((acc, c) => acc + c.solde, 0)),
    totalAuxiliaire: round2(comptes.reduce((acc, c) => acc + c.sommeTiers, 0)),
  };
}

function soldeCompte(rows, prefixe, sens) {
  let total = 0;
  for (const row of rows) {
    if (!row.compte.startsWith(prefixe)) continue;
    total += sens === 'credit' ? row.credit - row.debit : row.debit - row.credit;
  }
  return round2(total);
}

/**
 * Feuille de TVA d'une période : ce que la G50 demande.
 *  - TVA collectée  : solde créditeur des comptes 4457…
 *  - TVA déductible : solde débiteur des comptes 4456… (dont 44562 immobilisations)
 *  - net = collectée - déductible, à payer si positif, crédit sinon.
 *  - bases : produits taxables (classe 7) et charges (classe 6) de la période.
 */
export function buildTva(ecritures = [], options = {}) {
  const rows = lignesAplaties(ecritures, options);
  const collectee = soldeCompte(rows, TVA_COLLECTEE, 'credit');
  const deductibleImmo = soldeCompte(rows, TVA_DEDUCTIBLE_IMMO, 'debit');
  const deductibleAutres = round2(
    rows.filter((r) => r.compte.startsWith(TVA_DEDUCTIBLE) && !r.compte.startsWith(TVA_DEDUCTIBLE_IMMO))
      .reduce((acc, r) => acc + r.debit - r.credit, 0)
  );
  const deductible = round2(deductibleAutres + deductibleImmo);
  const net = round2(collectee - deductible);
  const baseProduits = round2(rows.filter((r) => classeDe(r.compte) === 7).reduce((acc, r) => acc + r.credit - r.debit, 0));
  const baseCharges = round2(rows.filter((r) => classeDe(r.compte) === 6).reduce((acc, r) => acc + r.debit - r.credit, 0));
  return {
    periode: { from: options.from || null, to: options.to || null },
    collectee,
    deductible,
    deductibleImmo,
    deductibleAutres,
    net,
    aPayer: net > 0 ? net : 0,
    credit: net < 0 ? round2(-net) : 0,
    baseProduits,
    baseCharges,
    g50: {
      chiffreAffaires: baseProduits,
      tvaCollectee: collectee,
      tvaDeductible: deductible,
      tvaNette: net,
    },
    mouvements: rows.filter((r) => r.compte.startsWith('445')),
  };
}

/** Export des écritures au format CSV (séparateur point-virgule, Excel FR). */
export function ecrituresToCsv(ecritures = []) {
  const entetes = ['Journal', 'Date', 'Numero', 'Statut', 'Compte', 'Tiers', 'Libelle', 'Debit', 'Credit'];
  const lignes = [entetes.join(';')];
  const escape = (value) => {
    const text = String(value ?? '');
    return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  for (const ecriture of ecritures) {
    for (const ligne of ecriture.lignes || []) {
      lignes.push([
        ecriture.journalCode,
        ecriture.date,
        ecriture.numero ?? '',
        ecriture.statut,
        ligne.compte,
        ligne.tiers || '',
        ligne.libelle || ecriture.libelle || '',
        round2(ligne.debit || 0).toFixed(2),
        round2(ligne.credit || 0).toFixed(2),
      ].map(escape).join(';'));
    }
  }
  return lignes.join('\r\n');
}

/** Libellé d'une classe du plan SCF. */
export function libelleClasse(classe) {
  const found = SCF_CLASSES.find((c) => c.classe === Number(classe));
  return found ? found.libelleFr : `Classe ${classe}`;
}
