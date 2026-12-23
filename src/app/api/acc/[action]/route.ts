import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  addPiece,
  audit,
  backupDossier,
  createDossier,
  createEcriture,
  createExercice,
  deleteEcriture,
  ecrituresPourEtats,
  ensureAccountingSchema,
  getDossier,
  getEcriture,
  getPiece,
  listDossiers,
  listEcritures,
  listExercices,
  listHistorique,
  listJournaux,
  listPeriodes,
  listPieces,
  listPlanComptable,
  moisFermes,
  setPeriode,
  updateEcriture,
  validateEcritureDb,
} from '@/lib/acc/store';
import {
  buildAuxiliaire,
  buildBalance,
  buildGrandLivre,
  buildTva,
  ecrituresToCsv,
  formatMontant,
  round2,
  validateEcriture,
} from '@/lib/acc/core.mjs';
import { JOURNAUX, codesPlan } from '@/lib/acc/scf.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_PIECE_BYTES = 2_500_000;

type RouteContext = { params: Promise<{ action: string }> };

function jsonError(code: string, message: string, status = 400, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: code, message, ...extra }, { status });
}

const ERROR_STATUS: Record<string, number> = {
  INTROUVABLE: 404,
  JOURNAL_INCONNU: 400,
  ECRITURE_VALIDEE_IMMUABLE: 409,
  DEJA_VALIDEE: 409,
  PIECE_MANQUANTE: 409,
  NON_VALIDABLE: 409,
  NUMEROTATION_CONFLIT: 409,
  PERIODE_FERMEE: 423,
  JOURNAL_AUDIT_ECHEC: 500,
  JOURNAL_AUDIT_IMMUABLE: 409,
};

function handleError(error: unknown) {
  const message = String((error as Error)?.message ?? error);
  const code = Object.keys(ERROR_STATUS).find((key) => message.startsWith(key));
  if (code) return jsonError(code, message, ERROR_STATUS[code]);
  if (message.startsWith('PERIODE_FERMEE')) return jsonError('PERIODE_FERMEE', message, 423);
  if (/violates check constraint|acc_periodes/i.test(message)) {
    return jsonError('CONTRAINTE', message, 409);
  }
  console.error('[acc]', message);
  return jsonError('ERREUR', message, 500);
}

async function requireDossier(dossierId: string | null, userId: string) {
  if (!dossierId) throw new Error('DOSSIER_MANQUANT');
  const dossier = await getDossier(dossierId, userId);
  if (!dossier) throw new Error('INTROUVABLE');
  return dossier;
}

/** Un exercice n'est accessible que s'il appartient au dossier de l'utilisateur. */
async function requireExercice(dossierId: string, exerciceId: string) {
  if (!exerciceId) throw new Error('EXERCICE_MANQUANT');
  const exercices = await listExercices(dossierId);
  const exercice = exercices.find((e) => String(e.id) === String(exerciceId));
  if (!exercice) throw new Error('INTROUVABLE');
  return exercice;
}

/** Contexte de contrôle d'une écriture : plan, exercice, journaux, périodes. */
async function contexteValidation(dossierId: string, exerciceId: string) {
  const [exercices, journaux, fermes] = await Promise.all([
    listExercices(dossierId),
    listJournaux(dossierId),
    moisFermes(exerciceId),
  ]);
  const exercice = exercices.find((e) => e.id === exerciceId);
  return {
    plan: codesPlan(),
    journaux: journaux.map((j) => j.code),
    periodesFermees: fermes,
    exercice: exercice
      ? {
          dateDebut: String(exercice.date_debut).slice(0, 10),
          dateFin: String(exercice.date_fin).slice(0, 10),
          statut: String(exercice.statut),
        }
      : undefined,
  };
}

/* ----------------------------------------------------------------------- GET */

export async function GET(request: Request, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return jsonError('NON_AUTHENTIFIE', 'Session requise.', 401);
  const { action } = await context.params;
  const url = new URL(request.url);
  const dossierId = url.searchParams.get('dossierId');
  const exerciceId = url.searchParams.get('exerciceId');

  try {
    await ensureAccountingSchema();

    if (action === 'state') {
      const dossiers = await listDossiers(user.id);
      const dossier = dossierId ? await getDossier(dossierId, user.id) : dossiers[0] ?? null;
      const exercices = dossier ? await listExercices(dossier.id) : [];
      const exercice = exerciceId
        ? exercices.find((e) => e.id === exerciceId) ?? null
        : exercices[0] ?? null;
      const journaux = dossier ? await listJournaux(dossier.id) : [];
      const periodes = exercice ? await listPeriodes(exercice.id) : [];
      const plan = await listPlanComptable();
      return NextResponse.json({
        dossiers,
        dossier,
        exercices,
        exercice,
        journaux,
        periodes,
        plan: {
          comptes: plan.length,
          classes: Array.from(new Set(plan.map((p) => Number(p.classe)))).sort(),
        },
        journauxDisponibles: JOURNAUX,
      });
    }

    if (action === 'plan') {
      const plan = await listPlanComptable();
      return NextResponse.json({ plan });
    }

    if (action === 'ecritures') {
      if (!dossierId || !exerciceId) return jsonError('PARAMETRES', 'dossierId et exerciceId sont requis.', 400);
      await requireDossier(dossierId, user.id);
      const ecritures = await listEcritures(dossierId, exerciceId, {
        statut: url.searchParams.get('statut') ?? undefined,
        journal: url.searchParams.get('journal') ?? undefined,
        from: url.searchParams.get('from') ?? undefined,
        to: url.searchParams.get('to') ?? undefined,
      });
      return NextResponse.json({ ecritures });
    }

    if (action === 'ecriture') {
      if (!dossierId) return jsonError('PARAMETRES', 'dossierId est requis.', 400);
      await requireDossier(dossierId, user.id);
      const id = url.searchParams.get('id');
      if (!id) return jsonError('PARAMETRES', 'id est requis.', 400);
      const ecriture = await getEcriture(id, dossierId);
      if (!ecriture) return jsonError('INTROUVABLE', 'Écriture introuvable.', 404);
      const pieces = await listPieces(id, dossierId);
      return NextResponse.json({ ecriture, pieces });
    }

    if (action === 'piece') {
      if (!dossierId) return jsonError('PARAMETRES', 'dossierId est requis.', 400);
      await requireDossier(dossierId, user.id);
      const id = url.searchParams.get('id');
      if (!id) return jsonError('PARAMETRES', 'id est requis.', 400);
      const piece = await getPiece(id, dossierId);
      if (!piece) return jsonError('INTROUVABLE', 'Pièce introuvable.', 404);
      const bytes = Buffer.from(String(piece.contenu_base64), 'base64');
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          'Content-Type': String(piece.mime_type || 'application/octet-stream'),
          'Content-Disposition': `inline; filename="${encodeURIComponent(String(piece.nom_fichier))}"`,
          'Content-Length': String(bytes.length),
          'Cache-Control': 'private, no-store',
        },
      });
    }

    if (action === 'dashboard') {
      // Le tableau de bord peut être appelé sans paramètres : on prend le
      // premier dossier et le premier exercice de l'utilisateur.
      let dId = dossierId;
      let eId = exerciceId;
      if (!dId) {
        const dossiers = await listDossiers(user.id);
        dId = dossiers[0]?.id ?? null;
      } else {
        // Un dossier d'un autre compte ne doit même pas livrer ses exercices.
        await requireDossier(dId, user.id);
      }
      if (dId && !eId) {
        const exercices = await listExercices(dId);
        eId = exercices[0]?.id ?? null;
      }
      if (!dId || !eId) {
        return NextResponse.json({
          produits: 0,
          charges: 0,
          resultat: 0,
          tva: { collectee: 0, deductible: 0, net: 0, aPayer: 0, credit: 0 },
          equilibre: true,
          ecritures: 0,
          brouillons: 0,
          produitsCount: 0,
          chargesCount: 0,
          series: [],
          chargesParCompte: [],
          recentes: [],
          dossier: null,
          exercice: null,
        });
      }
      const dossier = await requireDossier(dId, user.id);
      const exerciceCourant = (await listExercices(dId)).find((item) => item.id === eId) ?? null;
      const ecritures = await ecrituresPourEtats(dId, eId);
      const balance = buildBalance(ecritures);
      const tva = buildTva(ecritures, {});
      const classeDeLigne = (ligne: { compte: string | number }) => Number(String(ligne.compte)[0]);
      const produits = round2(
        balance.lignes.filter((l) => l.classe === 7).reduce((acc: number, l) => acc + l.credit - l.debit, 0)
      );
      const charges = round2(
        balance.lignes.filter((l) => l.classe === 6).reduce((acc: number, l) => acc + l.debit - l.credit, 0)
      );
      const parMois = new Map<string, { mois: string; produits: number; charges: number }>();
      for (const ecriture of ecritures) {
        const mois = String(ecriture.date).slice(0, 7);
        if (!parMois.has(mois)) parMois.set(mois, { mois, produits: 0, charges: 0 });
        const bucket = parMois.get(mois)!;
        for (const ligne of ecriture.lignes ?? []) {
          const classe = classeDeLigne(ligne);
          if (classe === 7) bucket.produits = round2(bucket.produits + ligne.credit - ligne.debit);
          if (classe === 6) bucket.charges = round2(bucket.charges + ligne.debit - ligne.credit);
        }
      }
      const chargesParCompte = balance.lignes
        .filter((l) => l.classe === 6)
        .map((l) => ({ compte: l.compte, libelle: l.libelle, montant: round2(l.debit - l.credit) }))
        .filter((l) => l.montant > 0)
        .sort((a, b) => b.montant - a.montant)
        .slice(0, 6);
      return NextResponse.json({
        produits,
        charges,
        resultat: round2(produits - charges),
        tva,
        equilibre: balance.equilibre,
        ecritures: ecritures.length,
        brouillons: (await listEcritures(dId, eId, { statut: 'brouillon' })).length,
        produitsCount: ecritures.filter((e) => (e.lignes ?? []).some((l: { compte: string | number }) => classeDeLigne(l) === 7)).length,
        chargesCount: ecritures.filter((e) => (e.lignes ?? []).some((l: { compte: string | number }) => classeDeLigne(l) === 6)).length,
        series: Array.from(parMois.values()).sort((a, b) => a.mois.localeCompare(b.mois)),
        chargesParCompte,
        recentes: ecritures.slice(0, 6),
        dossier: { id: dossier.id, raison_sociale: dossier.raison_sociale },
        exercice: exerciceCourant ? { id: exerciceCourant.id, libelle: exerciceCourant.libelle } : null,
      });
    }

    if (action === 'historique') {
      if (!dossierId) return jsonError('PARAMETRES', 'dossierId est requis.', 400);
      await requireDossier(dossierId, user.id);
      const historique = await listHistorique(dossierId, {
        from: url.searchParams.get('from') ?? undefined,
        to: url.searchParams.get('to') ?? undefined,
        action: url.searchParams.get('action') ?? undefined,
      });
      return NextResponse.json({ historique });
    }

    if (['grand-livre', 'balance', 'auxiliaire', 'tva'].includes(action)) {
      if (!dossierId || !exerciceId) return jsonError('PARAMETRES', 'dossierId et exerciceId sont requis.', 400);
      await requireDossier(dossierId, user.id);
      const from = url.searchParams.get('from') ?? undefined;
      const to = url.searchParams.get('to') ?? undefined;
      const ecritures = await ecrituresPourEtats(dossierId, exerciceId, { from, to });
      if (action === 'grand-livre') {
        const compte = url.searchParams.get('compte') ?? undefined;
        return NextResponse.json(buildGrandLivre(ecritures, { from, to, compte }));
      }
      if (action === 'balance') return NextResponse.json(buildBalance(ecritures, { from, to }));
      if (action === 'auxiliaire') return NextResponse.json(buildAuxiliaire(ecritures, { from, to }));
      return NextResponse.json(buildTva(ecritures, { from, to }));
    }

    if (action === 'export') {
      if (!dossierId || !exerciceId) return jsonError('PARAMETRES', 'dossierId et exerciceId sont requis.', 400);
      const dossier = await requireDossier(dossierId, user.id);
      const format = url.searchParams.get('format') ?? 'csv';
      if (format === 'backup') {
        await audit(dossierId, user.id, 'export.backup', 'acc_dossiers', dossierId, {});
        const backup = await backupDossier(dossierId);
        return new NextResponse(JSON.stringify(backup, null, 2), {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Disposition': `attachment; filename="audita-sauvegarde-${dossierId.slice(0, 8)}.json"`,
          },
        });
      }
      await audit(dossierId, user.id, 'export.csv', 'acc_dossiers', dossierId, { exerciceId });
      const ecritures = await listEcritures(dossierId, exerciceId, {});
      const csv = ecrituresToCsv(ecritures);
      const nom = `audita-ecritures-${String(dossier.raison_sociale).replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 30)}.csv`;
      return new NextResponse('\uFEFF' + csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${nom}"`,
        },
      });
    }

    return jsonError('ACTION_INCONNUE', `Action inconnue : ${action}`, 404);
  } catch (error) {
    return handleError(error);
  }
}

/* ---------------------------------------------------------------------- POST */

export async function POST(request: Request, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return jsonError('NON_AUTHENTIFIE', 'Session requise.', 401);
  const { action } = await context.params;

  try {
    await ensureAccountingSchema();

    if (action === 'piece') {
      const form = await request.formData();
      const dossierId = String(form.get('dossierId') ?? '');
      const ecritureId = String(form.get('ecritureId') ?? '');
      await requireDossier(dossierId, user.id);
      const file = form.get('file');
      if (!(file instanceof File)) return jsonError('FICHIER_MANQUANT', 'Aucun fichier reçu.', 400);
      if (file.size > MAX_PIECE_BYTES) {
        return jsonError('FICHIER_TROP_GROS', `La pièce dépasse ${formatMontant(MAX_PIECE_BYTES)} octets (2,5 Mo maximum).`, 413);
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const piece = await addPiece(user.id, dossierId, ecritureId, {
        nomFichier: file.name || 'piece',
        mimeType: file.type || 'application/octet-stream',
        taille: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        contenuBase64: bytes.toString('base64'),
      });
      return NextResponse.json({ piece });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    if (action === 'dossier') {
      const raisonSociale = String(body.raisonSociale ?? '').trim();
      if (!raisonSociale) return jsonError('PARAMETRES', 'La raison sociale est obligatoire.', 400);
      const dossier = await createDossier(user.id, {
        raisonSociale,
        nif: body.nif ? String(body.nif) : undefined,
        adresse: body.adresse ? String(body.adresse) : undefined,
        regimeTva: body.regimeTva ? String(body.regimeTva) : undefined,
      });
      return NextResponse.json({ dossier });
    }

    if (action === 'exercice') {
      const dossierId = String(body.dossierId ?? '');
      await requireDossier(dossierId, user.id);
      const dateDebut = String(body.dateDebut ?? '');
      const dateFin = String(body.dateFin ?? '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateDebut) || !/^\d{4}-\d{2}-\d{2}$/.test(dateFin) || dateFin <= dateDebut) {
        return jsonError('PARAMETRES', 'Les dates de l’exercice sont invalides.', 400);
      }
      const exercice = await createExercice(dossierId, user.id, {
        libelle: String(body.libelle ?? `Exercice ${dateDebut.slice(0, 4)}`),
        dateDebut,
        dateFin,
      });
      return NextResponse.json({ exercice });
    }

    if (action === 'periode') {
      const dossierId = String(body.dossierId ?? '');
      await requireDossier(dossierId, user.id);
      const exerciceId = String(body.exerciceId ?? '');
      await requireExercice(dossierId, exerciceId);
      const mois = String(body.mois ?? '');
      const statut = body.statut === 'ouvert' ? 'ouvert' : 'ferme';
      if (!/^\d{4}-\d{2}$/.test(mois)) return jsonError('PARAMETRES', 'Mois invalide.', 400);
      const periode = await setPeriode(dossierId, exerciceId, user.id, mois, statut);
      return NextResponse.json({ periode });
    }

    if (action === 'ecriture' || action === 'ecriture-update') {
      const dossierId = String(body.dossierId ?? '');
      const exerciceId = String(body.exerciceId ?? '');
      await requireDossier(dossierId, user.id);
      await requireExercice(dossierId, exerciceId);
      const ctx = await contexteValidation(dossierId, exerciceId);
      const payload = {
        date: String(body.date ?? ''),
        journalCode: String(body.journalCode ?? '').toUpperCase(),
        libelle: String(body.libelle ?? ''),
        lignes: Array.isArray(body.lignes) ? body.lignes : [],
      };
      const controle = validateEcriture(payload, ctx);
      if (!controle.ok) {
        return jsonError('ECRITURE_REFUSEE', controle.errors[0].messageFr, 422, {
          errors: controle.errors,
          totaux: controle.totaux,
        });
      }
      if (action === 'ecriture') {
        const ecriture = await createEcriture(user.id, {
          dossierId,
          exerciceId,
          journalCode: payload.journalCode,
          date: payload.date,
          libelle: payload.libelle,
          reference: body.reference ? String(body.reference) : undefined,
          origine: body.origine === 'ia' ? 'ia' : 'manuel',
          lignes: payload.lignes,
        });
        return NextResponse.json({ ecriture, totaux: controle.totaux });
      }
      const ecriture = await updateEcriture(user.id, String(body.id ?? ''), dossierId, {
        journalCode: payload.journalCode,
        date: payload.date,
        libelle: payload.libelle,
        reference: body.reference ? String(body.reference) : undefined,
        lignes: payload.lignes,
      });
      return NextResponse.json({ ecriture, totaux: controle.totaux });
    }

    if (action === 'ecriture-delete') {
      const dossierId = String(body.dossierId ?? '');
      await requireDossier(dossierId, user.id);
      await deleteEcriture(user.id, String(body.id ?? ''), dossierId);
      return NextResponse.json({ supprimee: true });
    }

    if (action === 'ecriture-validate') {
      const dossierId = String(body.dossierId ?? '');
      await requireDossier(dossierId, user.id);
      const ecriture = await validateEcritureDb(user.id, String(body.id ?? ''), dossierId);
      return NextResponse.json({ ecriture });
    }

    if (action === 'propose') {
      // Proposition d'écriture à partir d'une facture : rien n'est enregistré ici.
      const dossierId = String(body.dossierId ?? '');
      await requireDossier(dossierId, user.id);
      const type = String(body.type ?? 'achat');
      const montantHT = round2(body.montantHT ?? 0);
      const tauxTva = Number(body.tauxTva ?? 19);
      if (!(montantHT > 0)) return jsonError('PARAMETRES', 'Le montant HT doit être positif.', 400);
      const tva = round2((montantHT * tauxTva) / 100);
      const ttc = round2(montantHT + tva);
      const tiers = String(body.tiers ?? body.fournisseur ?? body.client ?? '').trim() || 'Tiers à préciser';
      const date = String(body.date ?? '');
      const libelle = String(body.libelle ?? body.fournisseur ?? 'Facture');
      let lignes: Array<Record<string, unknown>>;
      let journalCode = 'AC';
      if (type === 'vente') {
        journalCode = 'VE';
        lignes = [
          { compte: '411', tiers, debit: ttc, credit: 0, libelle: 'Créance client' },
          { compte: '706', tiers: '', debit: 0, credit: montantHT, libelle: 'Prestation de services' },
          { compte: '4457', tiers: '', debit: 0, credit: tva, libelle: `TVA collectée ${tauxTva} %` },
        ];
      } else if (type === 'immobilisation') {
        lignes = [
          { compte: '215', tiers: '', debit: montantHT, credit: 0, libelle: 'Immobilisation' },
          { compte: '44562', tiers: '', debit: tva, credit: 0, libelle: `TVA déductible sur immobilisation ${tauxTva} %` },
          { compte: '404', tiers, debit: 0, credit: ttc, libelle: 'Dette fournisseur d’immobilisation' },
        ];
      } else {
        lignes = [
          { compte: '607', tiers: '', debit: montantHT, credit: 0, libelle: 'Achat non stocké' },
          { compte: '4456', tiers: '', debit: tva, credit: 0, libelle: `TVA déductible ${tauxTva} %` },
          { compte: '401', tiers, debit: 0, credit: ttc, libelle: 'Dette fournisseur' },
        ];
      }
      const ctx = await contexteValidation(dossierId, String(body.exerciceId ?? ''));
      const controle = validateEcriture({ date, journalCode, libelle, lignes }, ctx);
      return NextResponse.json({
        proposition: {
          journalCode,
          date,
          libelle,
          lignes,
          montantHT,
          tva,
          ttc,
          tauxTva,
          origine: 'ia',
          controle,
        },
        enregistre: false,
      });
    }

    return jsonError('ACTION_INCONNUE', `Action inconnue : ${action}`, 404);
  } catch (error) {
    return handleError(error);
  }
}
