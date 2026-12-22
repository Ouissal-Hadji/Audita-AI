import { NextResponse } from 'next/server';
import {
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

/**
 * An extraction is only usable when the model actually read a document:
 * a supplier name, a positive amount and a double-entry journal.
 * Anything else (blank output, zeros, empty entries) means the document was
 * unreadable and the caller must be told so instead of receiving an invoice.
 */
function isReadableExtraction(
  raw: Partial<ScannedInvoicePayload> | null
): raw is Partial<ScannedInvoicePayload> {
  if (!raw || typeof raw !== 'object') return false;

  const vendor = String(raw.vendor ?? '').trim();
  const amountHT = Number(raw.amountHT);
  const amountTTC = Number(raw.amountTTC);
  const entries = Array.isArray(raw.journalEntries) ? raw.journalEntries : [];
  const hasPositiveAmount =
    (Number.isFinite(amountHT) && amountHT > 0) ||
    (Number.isFinite(amountTTC) && amountTTC > 0);

  return vendor.length >= 2 && hasPositiveAmount && entries.length >= 2;
}

export async function POST(request: Request) {
  let body: ScanInvoiceBody;
  try {
    body = (await request.json()) as ScanInvoiceBody;
  } catch {
    return NextResponse.json({ error: 'MISSING_IMAGE' }, { status: 400 });
  }

  const lang: Lang = body.lang === 'ar' ? 'ar' : 'fr';
  const rawBase64 =
    typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  const mimeType =
    typeof body.mimeType === 'string' && body.mimeType.startsWith('image/')
      ? body.mimeType
      : 'image/jpeg';

  if (!rawBase64) {
    return NextResponse.json({ error: 'MISSING_IMAGE' }, { status: 400 });
  }

  const ai = getGeminiClient();
  if (!ai) {
    // No extraction engine configured: refuse the scan. Never invent an invoice.
    return NextResponse.json({ error: 'OCR_NOT_CONFIGURED' }, { status: 503 });
  }

  const cleanBase64 = rawBase64.includes(',')
    ? rawBase64.split(',')[1] ?? rawBase64
    : rawBase64;

  const prompt =
    lang === 'ar'
      ? 'استخرج بدقة بيانات هذه الفاتورة الجزائرية بالدينار الجزائري وولّد قيود اليومية المطابقة للنظام المحاسبي المالي (SCF).'
      : 'Extrais avec précision les données de cette facture algérienne en DZD et génère les écritures comptables strictement conformes au SCF algérien.';

  let text: string;
  try {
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
    text = response.text?.trim() ?? '';
  } catch {
    // Provider failure: report it. No substitute document, no saved entry.
    return NextResponse.json({ error: 'OCR_FAILED' }, { status: 502 });
  }

  const cleanJson = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  let parsed: Partial<ScannedInvoicePayload> | null = null;
  try {
    parsed = cleanJson
      ? (JSON.parse(cleanJson) as Partial<ScannedInvoicePayload>)
      : null;
  } catch {
    parsed = null;
  }

  if (!isReadableExtraction(parsed)) {
    return NextResponse.json(
      { error: 'UNREADABLE_DOCUMENT' },
      { status: 422 }
    );
  }

  const invoice = sanitizeInvoicePayload(parsed);
  const validation = validateInvoiceResult(invoice);

  return NextResponse.json({
    invoice,
    validation,
    ...validation,
    source: 'ai' as const,
  });
}
