import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSql } from '@/lib/db';
import type { BalanceSheetInput, FinancialAnalysisResult, RatioStatus } from '@/lib/ratios';
import type { DiagnosticReport, Lang, SavedDiagnosticRecord } from '@/lib/scfValidator';

function parseJsonField<T>(raw: unknown): T {
  if (typeof raw === 'string') {
    return JSON.parse(raw) as T;
  }
  return raw as T;
}

function mapRowToDiagnostic(row: Record<string, unknown>): SavedDiagnosticRecord {
  const balanceInput = parseJsonField<BalanceSheetInput>(row.balance_input);
  const metrics = parseJsonField<FinancialAnalysisResult>(row.metrics);
  const aiReport = parseJsonField<{
    summary: string;
    strengths: string[];
    risks: string[];
    recommendations: string[];
    source?: 'ai' | 'fallback' | 'demo';
  }>(row.ai_report);

  const createdRaw = row.created_at;
  const createdAt =
    createdRaw instanceof Date
      ? createdRaw.toISOString()
      : String(createdRaw ?? new Date().toISOString());

  const lang: Lang = row.report_lang === 'ar' ? 'ar' : 'fr';
  const status: RatioStatus =
    row.status === 'sain' || row.status === 'modere' || row.status === 'critique'
      ? row.status
      : 'modere';

  return {
    id: String(row.id),
    companyName: String(row.company_name ?? ''),
    generatedAt: createdAt,
    createdAt,
    lang,
    source: aiReport?.source ?? 'ai',
    healthScore: Number(row.health_score ?? metrics.baseHealthScore ?? 0),
    status,
    summary: String(aiReport?.summary ?? ''),
    strengths: Array.isArray(aiReport?.strengths) ? aiReport.strengths : [],
    risks: Array.isArray(aiReport?.risks) ? aiReport.risks : [],
    recommendations: Array.isArray(aiReport?.recommendations)
      ? aiReport.recommendations
      : [],
    metrics,
    balanceInput,
  };
}

interface SaveDiagnosticBody {
  balanceInput?: BalanceSheetInput;
  report?: DiagnosticReport;
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const sql = getSql();
    const rows = await sql`
      SELECT id, company_name, balance_input, metrics, report_lang,
             health_score, status, ai_report, created_at
      FROM public.diagnostics
      WHERE user_id = ${user.id}::uuid
      ORDER BY created_at DESC
    `;

    const diagnostics = rows.map((row) =>
      mapRowToDiagnostic(row as Record<string, unknown>)
    );
    return NextResponse.json({ diagnostics });
  } catch {
    return NextResponse.json(
      { error: 'FETCH_DIAGNOSTICS_FAILED' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = (await request.json()) as SaveDiagnosticBody;
    if (!body.balanceInput || !body.report || !body.report.metrics) {
      return NextResponse.json(
        { error: 'INVALID_DIAGNOSTIC_PAYLOAD' },
        { status: 400 }
      );
    }

    const { balanceInput, report } = body;
    const companyName =
      report.companyName?.trim() || balanceInput.companyName?.trim() || 'Entreprise';
    const lang: Lang = report.lang === 'ar' ? 'ar' : 'fr';
    const healthScore = Math.min(100, Math.max(0, Math.round(report.healthScore)));
    const status: RatioStatus =
      report.status === 'sain' ||
      report.status === 'modere' ||
      report.status === 'critique'
        ? report.status
        : 'modere';

    const aiReportPayload = {
      summary: report.summary,
      strengths: report.strengths,
      risks: report.risks,
      recommendations: report.recommendations,
      source: report.source,
    };

    const sql = getSql();
    const rows = await sql`
      INSERT INTO public.diagnostics (
        user_id, company_name, balance_input, metrics,
        report_lang, health_score, status, ai_report
      )
      VALUES (
        ${user.id}::uuid,
        ${companyName},
        ${JSON.stringify(balanceInput)}::jsonb,
        ${JSON.stringify(report.metrics)}::jsonb,
        ${lang},
        ${healthScore},
        ${status},
        ${JSON.stringify(aiReportPayload)}::jsonb
      )
      RETURNING id, company_name, balance_input, metrics, report_lang,
                health_score, status, ai_report, created_at
    `;

    const diagnostic = mapRowToDiagnostic(rows[0] as Record<string, unknown>);
    return NextResponse.json({ diagnostic }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'CREATE_DIAGNOSTIC_FAILED' },
      { status: 500 }
    );
  }
}
