import { NextResponse } from 'next/server';
import {
  buildFallbackDiagnostic,
  DIAGNOSTIC_RESPONSE_SCHEMA,
  GEMINI_MODEL,
  getGeminiClient,
} from '@/lib/gemini';
import type { FinancialAnalysisResult, RatioStatus } from '@/lib/ratios';
import {
  buildRatioTextList,
  type DiagnosticReport,
  formatDZD,
  type Lang,
} from '@/lib/scfValidator';

interface DiagnoseRequestBody {
  companyName?: string;
  metrics?: FinancialAnalysisResult;
  lang?: Lang;
}

interface AiDiagnosticJson {
  healthScore: number;
  status: RatioStatus;
  summary: string;
  strengths: string[];
  risks: string[];
  recommendations: string[];
}

export async function POST(request: Request) {
  let companyName = 'Entreprise SCF';
  let lang: Lang = 'fr';
  let metrics: FinancialAnalysisResult | null = null;

  try {
    const body = (await request.json()) as DiagnoseRequestBody;
    lang = body.lang === 'ar' ? 'ar' : 'fr';
    companyName =
      typeof body.companyName === 'string' && body.companyName.trim().length > 0
        ? body.companyName.trim()
        : lang === 'ar'
        ? 'مؤسسة جزائرية'
        : 'PME Algérienne';

    if (!body.metrics || !Array.isArray(body.metrics.ratios)) {
      return NextResponse.json(
        { error: 'Missing pre-computed metrics' },
        { status: 400 }
      );
    }
    metrics = body.metrics;

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json({
        report: buildFallbackDiagnostic(companyName, metrics, lang),
      });
    }

    const ratioSummary = buildRatioTextList(metrics.ratios, lang);
    const systemInstruction =
      lang === 'ar'
        ? 'أنت مدقق مالي خبير في النظام المحاسبي المالي الجزائري (SCF). اكتب التقرير التنفيذي بالكامل باللغة العربية الفصحى المهنية دون أي حسابات جديدة، استناداً فقط إلى الأرقام المقدمة.'
        : 'Tu es un auditeur financier expert du Système Comptable Financier algérien (SCF). Rédige le rapport exécutif intégralement en français professionnel à partir des agrégats et ratios exacts fournis, sans recalculer de chiffres.';

    const prompt =
      lang === 'ar'
        ? `المؤسسة: ${companyName}
مجموع الأصول: ${formatDZD(metrics.totalActif, 'ar')} | مجموع الخصوم: ${formatDZD(metrics.totalPassif, 'ar')}
FRNG: ${formatDZD(metrics.frng, 'ar')} | BFR: ${formatDZD(metrics.bfr, 'ar')} | الخزينة الصافية TN: ${formatDZD(metrics.tn, 'ar')}
النسب المحسوبة بدقة: ${ratioSummary}
التقييم المرجعي الأولي: ${metrics.baseHealthScore}/100 (${metrics.overallStatus})

أنتج كائن JSON يحتوي على: healthScore (0-100)، status (sain | modere | critique)، summary (فقرة تنفيذية مركزة)، strengths (3 نقاط قوة)، risks (نقطتا أو 3 نقاط خطر)، recommendations (3 توصيات عملية).`
        : `Entreprise : ${companyName}
Total Actif : ${formatDZD(metrics.totalActif, 'fr')} | Total Passif : ${formatDZD(metrics.totalPassif, 'fr')}
FRNG : ${formatDZD(metrics.frng, 'fr')} | BFR : ${formatDZD(metrics.bfr, 'fr')} | Trésorerie Nette (TN) : ${formatDZD(metrics.tn, 'fr')}
Ratios calculés : ${ratioSummary}
Score de référence calculé : ${metrics.baseHealthScore}/100 (${metrics.overallStatus})

Produis un objet JSON contenant : healthScore (0-100), status (sain | modere | critique), summary (synthèse exécutive claire), strengths (3 points forts), risks (2 à 3 risques), recommendations (3 recommandations stratégiques concrètes).`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: DIAGNOSTIC_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    });

    const text = response.text?.trim() ?? '';
    const cleanJson = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleanJson) as Partial<AiDiagnosticJson>;

    const clampedScore = Math.min(
      100,
      Math.max(0, Math.round(Number(parsed.healthScore) || metrics.baseHealthScore))
    );
    const validStatus: RatioStatus =
      parsed.status === 'sain' ||
      parsed.status === 'modere' ||
      parsed.status === 'critique'
        ? parsed.status
        : metrics.overallStatus;

    const fallback = buildFallbackDiagnostic(companyName, metrics, lang);

    const report: DiagnosticReport = {
      companyName,
      generatedAt: new Date().toISOString(),
      lang,
      source: 'ai',
      healthScore: clampedScore,
      status: validStatus,
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
          ? parsed.summary.trim()
          : fallback.summary,
      strengths:
        Array.isArray(parsed.strengths) && parsed.strengths.length > 0
          ? parsed.strengths.slice(0, 3)
          : fallback.strengths,
      risks:
        Array.isArray(parsed.risks) && parsed.risks.length > 0
          ? parsed.risks.slice(0, 3)
          : fallback.risks,
      recommendations:
        Array.isArray(parsed.recommendations) && parsed.recommendations.length > 0
          ? parsed.recommendations.slice(0, 3)
          : fallback.recommendations,
      metrics,
    };

    return NextResponse.json({ report });
  } catch {
    if (!metrics) {
      return NextResponse.json(
        { error: 'Invalid diagnostic request payload' },
        { status: 400 }
      );
    }
    return NextResponse.json({
      report: buildFallbackDiagnostic(companyName, metrics, lang),
    });
  }
}
