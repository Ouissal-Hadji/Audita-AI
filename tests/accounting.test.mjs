/**
 * Tests du cœur comptable Audita.
 *
 *   npm test        (node --test tests/*.test.mjs)
 *
 * Ces tests portent sur les règles qui comptent : équilibre, plan comptable,
 * numérotation, verrouillage de période, raccordement balance / grand livre,
 * TVA et export. Aucune base de données n'est nécessaire.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildAuxiliaire,
  buildBalance,
  buildGrandLivre,
  buildTva,
  ecrituresToCsv,
  numeroSuivant,
  round2,
  validateEcriture,
  verifierSequence,
} from '../src/lib/acc/core.mjs';
import { JOURNAUX, SCF_ACCOUNTS, SCF_CLASSES, findScfAccount } from '../src/lib/acc/scf.mjs';
import { DDL, SCHEMA_VERSION, auditDdl } from '../src/lib/acc/schema.mjs';

const PLAN = SCF_ACCOUNTS.map((a) => a.code);
const EXERCICE = { dateDebut: '2026-01-01', dateFin: '2026-12-31', statut: 'ouvert' };

function ecritureValide(overrides = {}) {
  return {
    date: '2026-01-15',
    journalCode: 'VE',
    libelle: 'Facture de vente FAC-2026-001',
    lignes: [
      { compte: '411', tiers: 'SARL Nour', debit: 119000, credit: 0 },
      { compte: '701', tiers: '', debit: 0, credit: 100000 },
      { compte: '4457', tiers: '', debit: 0, credit: 19000 },
    ],
    ...overrides,
  };
}

test('1. une écriture déséquilibrée est refusée', () => {
  const result = validateEcriture(
    ecritureValide({
      lignes: [
        { compte: '411', tiers: 'SARL Nour', debit: 119000 },
        { compte: '701', credit: 100000 },
        { compte: '4457', credit: 18000 },
      ],
    }),
    { plan: PLAN, exercice: EXERCICE }
  );

  assert.equal(result.ok, false);
  assert.equal(result.totaux.debit, 119000);
  assert.equal(result.totaux.credit, 118000);
  assert.equal(result.totaux.ecart, 1000);
  const codes = result.errors.map((e) => e.code);
  assert.deepEqual(codes, ['DESEQUILIBRE']);
  assert.match(result.errors[0].messageFr, /déséquilibrée/);
});

test('1b. une écriture équilibrée est acceptée', () => {
  const result = validateEcriture(ecritureValide(), { plan: PLAN, exercice: EXERCICE });
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});

test('2. un compte hors plan comptable SCF est refusé', () => {
  const result = validateEcriture(
    ecritureValide({
      lignes: [
        { compte: '411', tiers: 'SARL Nour', debit: 119000 },
        { compte: '9999', credit: 100000 },
        { compte: '4457', credit: 19000 },
      ],
    }),
    { plan: PLAN, exercice: EXERCICE }
  );

  assert.equal(result.ok, false);
  const erreur = result.errors.find((e) => e.code === 'COMPTE_HORS_PLAN');
  assert.ok(erreur, 'le compte 9999 doit être rejeté');
  assert.match(erreur.messageFr, /9999/);
  // Un compte réel du plan passe, lui.
  assert.ok(findScfAccount('4457'));
  assert.equal(findScfAccount('9999'), undefined);
});

test('3. la numérotation est continue, sans doublon et sans trou', () => {
  // Validation successive de trois écritures du journal des ventes.
  const numeros = [];
  for (let i = 0; i < 3; i += 1) numeros.push(numeroSuivant(numeros));
  assert.deepEqual(numeros, [1, 2, 3]);
  assert.deepEqual(verifierSequence(numeros), { ok: true, doublons: [], manquants: [], max: 3 });

  // Un numéro déjà attribué ne peut pas être réattribué : la séquence casse.
  const tentative = [1, 2, 2, 3];
  const controle = verifierSequence(tentative);
  assert.equal(controle.ok, false);
  assert.deepEqual(controle.doublons, [2]);

  // Un numéro sauté est détecté comme trou de séquence.
  const avecTrou = verifierSequence([1, 2, 4]);
  assert.equal(avecTrou.ok, false);
  assert.deepEqual(avecTrou.manquants, [3]);
});

test('4. une période verrouillée refuse toute écriture', () => {
  const result = validateEcriture(ecritureValide({ date: '2026-03-10' }), {
    plan: PLAN,
    exercice: EXERCICE,
    periodesFermees: ['2026-03'],
  });

  assert.equal(result.ok, false);
  const erreur = result.errors.find((e) => e.code === 'PERIODE_FERMEE');
  assert.ok(erreur, 'la période 2026-03 est verrouillée');
  assert.equal(erreur.mois, '2026-03');
  assert.match(erreur.messageFr, /verrouillée/);

  // Le même mois, dans une autre période ouverte, passe.
  const ok = validateEcriture(ecritureValide({ date: '2026-04-10' }), {
    plan: PLAN,
    exercice: EXERCICE,
    periodesFermees: ['2026-03'],
  });
  assert.equal(ok.ok, true);
});

const ECRITURES = [
  {
    id: 'e1',
    date: '2026-01-15',
    journalCode: 'VE',
    numero: 1,
    libelle: 'Facture de vente FAC-2026-001',
    statut: 'validee',
    lignes: [
      { compte: '411', tiers: 'SARL Nour', debit: 119000 },
      { compte: '701', credit: 100000 },
      { compte: '4457', credit: 19000 },
    ],
  },
  {
    id: 'e2',
    date: '2026-01-20',
    journalCode: 'AC',
    numero: 1,
    libelle: 'Facture achat FA-2026-014',
    statut: 'validee',
    lignes: [
      { compte: '607', debit: 50000 },
      { compte: '4456', debit: 9500 },
      { compte: '401', tiers: 'SARL Fournitures', credit: 59500 },
    ],
  },
  {
    id: 'e3',
    date: '2026-01-31',
    journalCode: 'BQ',
    numero: 1,
    libelle: 'Encaissement client SARL Nour',
    statut: 'validee',
    lignes: [
      { compte: '512', debit: 119000 },
      { compte: '411', tiers: 'SARL Nour', credit: 119000 },
    ],
  },
  {
    id: 'e4',
    date: '2026-01-31',
    journalCode: 'OD',
    numero: null,
    libelle: 'Brouillon non validé',
    statut: 'brouillon',
    lignes: [
      { compte: '607', debit: 999999 },
      { compte: '401', tiers: 'X', credit: 999999 },
    ],
  },
];

test('5. la balance égale la somme du grand livre', () => {
  const grandLivre = buildGrandLivre(ECRITURES);
  const balance = buildBalance(ECRITURES);

  assert.equal(balance.equilibre, true);
  assert.equal(balance.ecart, 0);
  assert.equal(balance.totaux.debit, grandLivre.totaux.debit);
  assert.equal(balance.totaux.credit, grandLivre.totaux.credit);
  assert.equal(balance.totaux.debit, 297500);

  // Chaque ligne de balance est le solde cumulé du compte dans le grand livre.
  for (const ligne of balance.lignes) {
    const compte = grandLivre.comptes.find((c) => c.compte === ligne.compte);
    assert.ok(compte, `compte ${ligne.compte} absent du grand livre`);
    assert.equal(round2(compte.totalDebit - compte.totalCredit), round2(ligne.soldeDebit - ligne.soldeCredit));
  }

  // Le brouillon n'entre pas dans les états.
  assert.equal(balance.lignes.find((l) => l.compte === '607').debit, 50000);

  // Le contrôle de période ne change pas l'équilibre.
  const janvier = buildBalance(ECRITURES, { from: '2026-01-01', to: '2026-01-31' });
  assert.equal(janvier.equilibre, true);
});

test('6. la TVA de la période se raccorde aux écritures', () => {
  const tva = buildTva(ECRITURES, { from: '2026-01-01', to: '2026-01-31' });

  assert.equal(tva.collectee, 19000); // 4457 crédité par la vente
  assert.equal(tva.deductible, 9500); // 4456 débité par l'achat
  assert.equal(tva.net, 9500);
  assert.equal(tva.aPayer, 9500);
  assert.equal(tva.credit, 0);
  assert.equal(tva.baseProduits, 100000);

  // Les chiffres de la G50 sont ceux des écritures, pas une saisie manuelle.
  assert.deepEqual(tva.g50, {
    chiffreAffaires: 100000,
    tvaCollectee: 19000,
    tvaDeductible: 9500,
    tvaNette: 9500,
  });

  // Un crédit de TVA se lit dans l'autre sens.
  const credit = buildTva(
    [
      {
        id: 'c1',
        date: '2026-02-10',
        journalCode: 'AC',
        numero: 2,
        libelle: 'Achat important',
        statut: 'validee',
        lignes: [
          { compte: '607', debit: 200000 },
          { compte: '4456', debit: 38000 },
          { compte: '401', tiers: 'Fournisseur', credit: 238000 },
        ],
      },
    ],
    { from: '2026-02-01', to: '2026-02-28' }
  );
  assert.equal(credit.collectee, 0);
  assert.equal(credit.net, -38000);
  assert.equal(credit.aPayer, 0);
  assert.equal(credit.credit, 38000);
});

test('7. la balance auxiliaire se raccorde au compte collectif', () => {
  const aux = buildAuxiliaire(ECRITURES);
  const clients = aux.comptes.find((c) => c.compte === '411');

  assert.ok(clients, 'le compte 411 doit apparaître');
  assert.equal(clients.solde, 0); // facturé puis encaissé
  assert.equal(clients.tiers.length, 1);
  assert.equal(clients.tiers[0].tiers, 'SARL Nour');
  assert.equal(clients.tiers[0].debit, 119000);
  assert.equal(clients.tiers[0].credit, 119000);
  assert.equal(clients.ecart, 0);
  assert.equal(aux.equilibre, true);

  // Une ligne de tiers sans tiers est signalée par un écart, pas masquée.
  const avecOubli = buildAuxiliaire([
    ...ECRITURES,
    {
      id: 'e5',
      date: '2026-02-01',
      journalCode: 'OD',
      numero: 1,
      libelle: 'Oubli de tiers',
      statut: 'validee',
      lignes: [{ compte: '411', debit: 5000 }, { compte: '701', credit: 5000 }],
    },
  ]);
  const clientsAvecOubli = avecOubli.comptes.find((c) => c.compte === '411');
  assert.equal(clientsAvecOubli.nonAffecte, 5000);
  assert.equal(clientsAvecOubli.ecart, 5000);
  assert.equal(avecOubli.equilibre, false);
});

test('8. le plan comptable SCF est complet et sans doublon', () => {
  const codes = SCF_ACCOUNTS.map((a) => a.code);
  assert.equal(new Set(codes).size, codes.length, 'aucun code en double');

  for (const code of ['101', '106', '12', '164', '215', '30', '380', '401', '404', '411', '421', '4456', '44562', '4457', '512', '53', '607', '631', '701', '706']) {
    assert.ok(codes.includes(code), `le compte ${code} doit être dans le plan`);
  }

  // Les huit classes sont déclarées ; sept portent des comptes normalisés.
  assert.equal(SCF_CLASSES.length, 8);
  const classesAvecComptes = new Set(SCF_ACCOUNTS.map((a) => a.classe));
  assert.deepEqual([...classesAvecComptes].sort(), [1, 2, 3, 4, 5, 6, 7]);

  assert.deepEqual(JOURNAUX.map((j) => j.code), ['AC', 'VE', 'BQ', 'CA', 'OD']);
});

test('9. le schéma est idempotent et ne détruit rien', () => {
  const problems = auditDdl(DDL);
  assert.deepEqual(problems, []);
  assert.ok(SCHEMA_VERSION >= 1);
  const all = DDL.join('\n');
  assert.match(all, /CREATE UNIQUE INDEX IF NOT EXISTS acc_ecritures_numero/);
  assert.match(all, /IF NOT EXISTS acc_migrations/);
  assert.match(all, /RAISE EXCEPTION 'PERIODE_FERMEE/);
});

test('10. l’export CSV reprend chaque ligne d’écriture', () => {
  const csv = ecrituresToCsv(ECRITURES);
  const lignes = csv.split('\r\n');
  assert.equal(lignes[0], 'Journal;Date;Numero;Statut;Compte;Tiers;Libelle;Debit;Credit');
  // 3 écritures validées (3 + 3 + 2 lignes) + 1 brouillon (2 lignes) + en-tête
  assert.equal(lignes.length, 1 + 3 + 3 + 2 + 2);
  assert.match(csv, /VE;2026-01-15;1;validee;411;SARL Nour;.*;119000\.00;0\.00/);
  assert.match(csv, /AC;2026-01-20;1;validee;4456;;.*;9500\.00;0\.00/);
});

test('11. le verrou de période couvre le mois d’origine et la suppression', () => {
  const all = DDL.join('\n');
  // Le trigger est posé sur les trois opérations, pas seulement l'insertion.
  assert.match(all, /BEFORE INSERT OR UPDATE OR DELETE ON acc_ecritures/);
  // Le mois d'origine (OLD) est contrôlé, pas seulement le mois d'arrivée (NEW).
  assert.match(all, /TG_OP = 'UPDATE' OR TG_OP = 'DELETE'/);
  assert.match(all, /to_char\(OLD\.date_ecriture, 'YYYY-MM'\)/);
  assert.match(all, /TG_OP = 'INSERT' OR TG_OP = 'UPDATE'/);
  assert.match(all, /to_char\(NEW\.date_ecriture, 'YYYY-MM'\)/);
});

test('12. le journal d’audit est protégé en base', () => {
  const all = DDL.join('\n');
  assert.match(all, /BEFORE UPDATE OR DELETE ON acc_audit/);
  assert.match(all, /BEFORE TRUNCATE ON acc_audit/);
  assert.match(all, /RAISE EXCEPTION 'JOURNAL_AUDIT_IMMUABLE/);
  // Le contrôle n'est pas seulement applicatif : aucune instruction ne doit
  // supprimer le trigger ni vider la table.
  assert.doesNotMatch(all, /DROP TRIGGER IF EXISTS acc_audit_immuable ON acc_audit;\s*$/m);
  assert.equal(auditDdl(DDL).length, 0);
});
