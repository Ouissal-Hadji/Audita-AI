export type RatioStatus = 'sain' | 'modere' | 'critique';

export interface BalanceSheetInput {
  companyName: string;
  actifNonCourant: number;
  stocks: number;
  creances: number;
  disponibilites: number;
  capitauxPropres: number;
  passifNonCourant: number;
  passifCourant: number;
  resultatNet: number;
}

export interface ComputedRatio {
  id: 'liquiditeGenerale' | 'liquiditeReduite' | 'liquiditeImmediate' | 'autonomieFinanciere' | 'endettement' | 'roe';
  value: number;
  unit: 'x' | '%';
  status: RatioStatus;
  normFr: string;
  normAr: string;
  progress: number; // 0 to 100 for UI bar
}

export interface FinancialAnalysisResult {
  actifCourant: number;
  totalActif: number;
  totalDettes: number;
  totalPassif: number;
  balanceDiff: number;
  isBalanced: boolean;
  frng: number;
  bfr: number;
  tn: number;
  ratios: ComputedRatio[];
  baseHealthScore: number;
  overallStatus: RatioStatus;
}

const safeDiv = (num: number, den: number): number => (den === 0 ? 0 : num / den);

export function analyzeBalanceSheet(input: BalanceSheetInput): FinancialAnalysisResult {
  const actifCourant = input.stocks + input.creances + input.disponibilites;
  const totalActif = input.actifNonCourant + actifCourant;
  const totalDettes = input.passifNonCourant + input.passifCourant;
  const totalPassif = input.capitauxPropres + totalDettes;
  const balanceDiff = totalActif - totalPassif;
  const isBalanced = Math.abs(balanceDiff) <= 1;

  // 3 Fundamental Financial Equilibrium Aggregates
  const frng = (input.capitauxPropres + input.passifNonCourant) - input.actifNonCourant;
  const bfr = (input.stocks + input.creances) - input.passifCourant;
  const tn = frng - bfr;

  // 6 Exact Ratios
  const liqGen = Number(safeDiv(actifCourant, input.passifCourant).toFixed(2));
  const liqRed = Number(safeDiv(actifCourant - input.stocks, input.passifCourant).toFixed(2));
  const liqImm = Number(safeDiv(input.disponibilites, input.passifCourant).toFixed(2));
  const autonomie = Number((safeDiv(input.capitauxPropres, totalPassif) * 100).toFixed(1));
  const endettement = Number(safeDiv(totalDettes, input.capitauxPropres).toFixed(2));
  const roe = Number((safeDiv(input.resultatNet, input.capitauxPropres) * 100).toFixed(1));

  const ratios: ComputedRatio[] = [
    {
      id: 'liquiditeGenerale',
      value: liqGen,
      unit: 'x',
      status: liqGen > 1.5 ? 'sain' : liqGen >= 1.0 ? 'modere' : 'critique',
      normFr: 'Norme > 1.5x',
      normAr: 'المعيار > 1.5',
      progress: Math.min(100, Math.max(5, Math.round((liqGen / 2.5) * 100))),
    },
    {
      id: 'liquiditeReduite',
      value: liqRed,
      unit: 'x',
      status: liqRed >= 1.0 ? 'sain' : liqRed >= 0.7 ? 'modere' : 'critique',
      normFr: 'Norme ≥ 1.0x',
      normAr: 'المعيار ≥ 1.0',
      progress: Math.min(100, Math.max(5, Math.round((liqRed / 1.8) * 100))),
    },
    {
      id: 'liquiditeImmediate',
      value: liqImm,
      unit: 'x',
      status: liqImm >= 0.3 ? 'sain' : liqImm >= 0.1 ? 'modere' : 'critique',
      normFr: 'Norme ≥ 0.3x',
      normAr: 'المعيار ≥ 0.3',
      progress: Math.min(100, Math.max(5, Math.round((liqImm / 0.8) * 100))),
    },
    {
      id: 'autonomieFinanciere',
      value: autonomie,
      unit: '%',
      status: autonomie >= 30 ? 'sain' : autonomie >= 20 ? 'modere' : 'critique',
      normFr: 'Norme ≥ 30%',
      normAr: 'المعيار ≥ 30%',
      progress: Math.min(100, Math.max(5, Math.round(autonomie))),
    },
    {
      id: 'endettement',
      value: endettement,
      unit: 'x',
      status: endettement < 1.0 ? 'sain' : endettement <= 2.0 ? 'modere' : 'critique',
      normFr: 'Norme < 1.0x',
      normAr: 'المعيار < 1.0',
      progress: Math.min(100, Math.max(8, Math.round(Math.max(0, 100 - endettement * 33)))),
    },
    {
      id: 'roe',
      value: roe,
      unit: '%',
      status: roe >= 10 ? 'sain' : roe >= 3 ? 'modere' : 'critique',
      normFr: 'Norme ≥ 10%',
      normAr: 'المعيار ≥ 10%',
      progress: Math.min(100, Math.max(5, Math.round((roe / 25) * 100))),
    },
  ];

  // Weighted deterministic baseline health score (0-100)
  let score = 0;
  if (frng > 0) score += 15;
  if (tn > 0) score += 15;
  ratios.forEach((r) => {
    if (r.status === 'sain') score += 11.6;
    else if (r.status === 'modere') score += 6.5;
    else score += 2;
  });
  const baseHealthScore = Math.min(100, Math.max(12, Math.round(score)));
  const overallStatus: RatioStatus = baseHealthScore >= 75 ? 'sain' : baseHealthScore >= 48 ? 'modere' : 'critique';

  return {
    actifCourant,
    totalActif,
    totalDettes,
    totalPassif,
    balanceDiff,
    isBalanced,
    frng,
    bfr,
    tn,
    ratios,
    baseHealthScore,
    overallStatus,
  };
}
