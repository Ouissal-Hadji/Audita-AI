import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getSql } from '@/lib/db';
import {
  normalizeTvaRate,
  type InvoiceRecord,
  type JournalEntryLine,
  type ScannedInvoicePayload,
  validateInvoiceResult,
} from '@/lib/scfValidator';

function mapRowToInvoice(row: Record<string, unknown>): InvoiceRecord {
  const rawDate = row.invoice_date;
  const dateStr =
    rawDate instanceof Date
      ? rawDate.toISOString().slice(0, 10)
      : String(rawDate ?? '').slice(0, 10);

  const rawEntries = row.journal_entries;
  let parsedEntries: JournalEntryLine[] = [];
  if (Array.isArray(rawEntries)) {
    parsedEntries = rawEntries as JournalEntryLine[];
  } else if (typeof rawEntries === 'string') {
    try {
      const parsed = JSON.parse(rawEntries);
      if (Array.isArray(parsed)) parsedEntries = parsed as JournalEntryLine[];
    } catch {
      parsedEntries = [];
    }
  }

  const payload: ScannedInvoicePayload = {
    vendor: String(row.vendor ?? ''),
    date: dateStr || new Date().toISOString().slice(0, 10),
    type: row.type === 'revenu' ? 'revenu' : 'depense',
    category: String(row.category ?? ''),
    amountHT: Number(row.amount_ht ?? 0),
    tvaRate: normalizeTvaRate(Number(row.tva_rate ?? 19)),
    tvaAmount: Number(row.tva_amount ?? 0),
    amountTTC: Number(row.amount_ttc ?? 0),
    currency: 'DZD',
    scfRuleNoteFr: String(row.scf_rule_note_fr ?? ''),
    scfRuleNoteAr: String(row.scf_rule_note_ar ?? ''),
    journalEntries: parsedEntries,
  };

  const createdRaw = row.created_at;
  const createdAt =
    createdRaw instanceof Date
      ? createdRaw.toISOString()
      : String(createdRaw ?? new Date().toISOString());

  return {
    ...payload,
    id: String(row.id),
    createdAt,
    source: 'ai',
    validation: validateInvoiceResult(payload),
  };
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const sql = getSql();
    const rows = await sql`
      SELECT id, vendor, invoice_date, type, category, amount_ht, tva_rate,
             tva_amount, amount_ttc, currency, scf_rule_note_fr, scf_rule_note_ar,
             journal_entries, created_at
      FROM public.invoices
      WHERE user_id = ${user.id}::uuid
      ORDER BY created_at DESC
    `;

    const invoices = rows.map((row) =>
      mapRowToInvoice(row as Record<string, unknown>)
    );
    return NextResponse.json({ invoices });
  } catch {
    return NextResponse.json({ error: 'FETCH_INVOICES_FAILED' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = (await request.json()) as Partial<ScannedInvoicePayload>;
    const payload: ScannedInvoicePayload = {
      vendor: String(body.vendor ?? '').trim() || 'Fournisseur',
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(body.date ?? ''))
        ? String(body.date)
        : new Date().toISOString().slice(0, 10),
      type: body.type === 'revenu' ? 'revenu' : 'depense',
      category: String(body.category ?? '').trim() || 'Général',
      amountHT: Number(body.amountHT ?? 0),
      tvaRate: normalizeTvaRate(Number(body.tvaRate ?? 0)),
      tvaAmount: Number(body.tvaAmount ?? 0),
      amountTTC: Number(body.amountTTC ?? 0),
      currency: 'DZD',
      scfRuleNoteFr: String(body.scfRuleNoteFr ?? ''),
      scfRuleNoteAr: String(body.scfRuleNoteAr ?? ''),
      journalEntries: Array.isArray(body.journalEntries) ? body.journalEntries : [],
    };

    const validation = validateInvoiceResult(payload);
    if (!validation.isValid) {
      return NextResponse.json(
        { error: 'INVALID_INVOICE_JOURNAL', validation },
        { status: 400 }
      );
    }

    const sql = getSql();
    const rows = await sql`
      INSERT INTO public.invoices (
        user_id, vendor, invoice_date, type, category,
        amount_ht, tva_rate, tva_amount, amount_ttc, currency,
        scf_rule_note_fr, scf_rule_note_ar, journal_entries
      )
      VALUES (
        ${user.id}::uuid,
        ${payload.vendor},
        ${payload.date}::date,
        ${payload.type},
        ${payload.category},
        ${payload.amountHT},
        ${payload.tvaRate},
        ${payload.tvaAmount},
        ${payload.amountTTC},
        ${payload.currency},
        ${payload.scfRuleNoteFr},
        ${payload.scfRuleNoteAr},
        ${JSON.stringify(payload.journalEntries)}::jsonb
      )
      RETURNING id, vendor, invoice_date, type, category, amount_ht, tva_rate,
                tva_amount, amount_ttc, currency, scf_rule_note_fr, scf_rule_note_ar,
                journal_entries, created_at
    `;

    const invoice = mapRowToInvoice(rows[0] as Record<string, unknown>);
    return NextResponse.json({ invoice }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'CREATE_INVOICE_FAILED' }, { status: 500 });
  }
}
