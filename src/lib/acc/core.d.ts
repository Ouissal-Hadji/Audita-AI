/**
 * Types du noyau comptable (`core.mjs`).
 *
 * Le noyau est écrit en JavaScript pur pour rester testable sans build
 * (`node --test`). Ce fichier donne aux appelants TypeScript les formes
 * réelles manipulées par le noyau, au lieu d'un `any` implicite.
 */

export interface LigneEcriture {
  compte: string;
  tiers?: string | null;
  libelle?: string | null;
  debit?: number;
  credit?: number;
}

export interface EcritureNoyau {
  date: string;
  journalCode: string;
  numero?: number | null;
  libelle: string;
  lignes?: LigneEcriture[];
  statut?: string;
}

export interface Totaux {
  debit: number;
  credit: number;
  ecart: number;
}

export interface ValidationErreur {
  code: string;
  message: string;
  messageAr?: string;
  details?: Record<string, unknown>;
}

export interface ValidationResultat {
  ok: boolean;
  errors: ValidationErreur[];
  totaux: Totaux;
}

export interface BalanceLigne {
  compte: string;
  libelle: string;
  classe: number;
  debit: number;
  credit: number;
  soldeDebit: number;
  soldeCredit: number;
}

export interface BalanceTotaux {
  debit: number;
  credit: number;
  soldeDebit: number;
  soldeCredit: number;
}

export interface Balance {
  lignes: BalanceLigne[];
  totaux: BalanceTotaux;
  equilibre: boolean;
  ecart: number;
}

export interface Mouvement {
  date: string;
  libelle?: string;
  reference?: string | null;
  journalCode?: string;
  numero?: number | null;
  tiers?: string | null;
  debit: number;
  credit: number;
  solde: number;
}

export interface GrandLivreCompte {
  compte: string;
  libelle: string;
  debit: number;
  credit: number;
  solde: number;
  mouvements: Mouvement[];
}

export interface GrandLivre {
  comptes: GrandLivreCompte[];
  totaux: BalanceTotaux;
}

export interface TiersSolde {
  tiers: string;
  debit: number;
  credit: number;
  solde: number;
}

export interface AuxiliaireCompte {
  compte: string;
  libelle: string;
  debit: number;
  credit: number;
  solde: number;
  nonAffecte: number;
  tiers: TiersSolde[];
  ecart: number;
}

export interface Auxiliaire {
  comptes: AuxiliaireCompte[];
  equilibre: boolean;
}

export interface Tva {
  collectee: number;
  deductible: number;
  aPayer: number;
  credit: number;
  [cle: string]: unknown;
}

export const TVA_COLLECTEE: string;
export const TVA_DEDUCTIBLE: string;
export const TVA_DEDUCTIBLE_IMMO: string;
export const PREFIXES_TIERS_OBLIGATOIRE: string[];
export const PREFIXES_AUXILIAIRE: string[];
export const MOIS_FR: string[];

export function round2(value: number): number;
export function formatMontant(value: number): string;
export function classeDe(compte: string | number): number;
export function libelleCompte(compte: string | number): string;
export function isCompteTiersObligatoire(compte: string | number): boolean;
export function isCompteAuxiliaire(compte: string | number): boolean;
export function moisDe(date: string): string;
export function isValidDate(value: unknown): boolean;
export function totauxLignes(lignes?: LigneEcriture[]): Totaux;
export function validateEcriture(
  input: Partial<EcritureNoyau>,
  ctx?: {
    plan?: string[] | Set<string>;
    exercice?: { dateDebut: string; dateFin: string; statut?: string } | null;
    journaux?: string[];
    periodesFermees?: string[];
  }
): ValidationResultat;
export function numeroSuivant(numeros?: number[]): number;
export function verifierSequence(numeros?: number[]): { ok: boolean; manquants: number[] };
export function ecrituresValidees(ecritures?: EcritureNoyau[]): EcritureNoyau[];
export function buildGrandLivre(ecritures?: EcritureNoyau[], options?: Record<string, unknown>): GrandLivre;
export function buildBalance(ecritures?: EcritureNoyau[], options?: Record<string, unknown>): Balance;
export function buildAuxiliaire(ecritures?: EcritureNoyau[], options?: Record<string, unknown>): Auxiliaire;
export function buildTva(ecritures?: EcritureNoyau[], options?: Record<string, unknown>): Tva;
export function ecrituresToCsv(ecritures?: EcritureNoyau[]): string;
export function libelleClasse(classe: number): string;
