import { NextResponse } from 'next/server';
import {
  buildFallbackInvoice,
  buildScfSystemInstruction,
  GEMINI_MODEL,
  getGeminiClient,
  INVOICE_RESPONSE_SCHEMA,
  sanitizeInvoicePayload,
} from '@/lib/gemini';
import {
  type Lang,
  type ScannedInvoicePayload,
  validateInvoiceResult,
} from '@/lib/scfValidator';

interface ScanInvoiceBody {
  imageBase64?: string;
  mimeType?: string;
  lang?: Lang;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ScanInvoiceBody;
    const lang: Lang = body.lang === 'ar' ? 'ar' : 'fr';
    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType =
      typeof body.mimeType === 'string' && body.mimeType.startsWith('image/')
        ? body.mimeType
        : 'image/jpeg';

    if (!rawBase64) {
      return NextResponse.json(
        { error: 'Missing imageBase64 payload' },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();
    if (!ai) {
      const fallback = buildFallbackInvoice();
      const validation = validateInvoiceResult(fallback);
      return NextResponse.json({
        invoice: fallback,
        validation,
        ...validation,
        source: 'fallback' as const,
        fallbackReason: 'missing_api_key',
      });
    }

    const cleanBase64 = rawBase64.includes(',')
      ? rawBase64.split(',')[1] ?? rawBase64
      : rawBase64;

    const prompt =
      lang === 'ar'
        ? 'استخرج بدقة بيانات هذه الفاتورة الجزائرية بالدينار الجزائري وولّد قيود اليومية المطابقة للنظام المحاسبي المالي (SCF).'
        : 'Extrais avec précision les données de cette facture algérienne en DZD et génère les écritures comptables strictement conformes au SCF algérien.';

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          inlineData: {
            data: cleanBase64,
            mimeType,
          },
        },
        { text: prompt },
      ],
      config: {
        systemInstruction: buildScfSystemInstruction(),
        responseMimeType: 'application/json',
        responseSchema: INVOICE_RESPONSE_SCHEMA,
        temperature: 0.1,
      },
    });

    const text = response.text?.trim() ?? '';
    const cleanJson = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleanJson) as Partial<ScannedInvoicePayload>;
    const invoice = sanitizeInvoicePayload(parsed);
    const validation = validateInvoiceResult(invoice);

    return NextResponse.json({
      invoice,
      validation,
      ...validation,
      source: 'ai' as const,
    });
  } catch {
    const fallback = buildFallbackInvoice();
    const validation = validateInvoiceResult(fallback);
    return NextResponse.json({
      invoice: fallback,
      validation,
      ...validation,
      source: 'fallback' as const,
      fallbackReason: 'api_error',
    });
  }
}
