# Audita AI | أوديتا AI

![Audita AI dashboard - Vue d'Ensemble with DZD KPIs, charts and the SCF journal](audita-ai-dashboard.png)

**Bilingual (French LTR / Arabic RTL) AI-Powered Financial Auditor & Accounting Assistant built for the Algerian SCF (Système Comptable Financier, Loi 07-11).**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-0F766E?style=flat-square&logo=vercel)](https://audita-ai-comptable.vercel.app/auth)
[![Next.js 15](https://img.shields.io/badge/Next.js-15_App_Router-0F172A?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Gemini 2.5 Flash](https://img.shields.io/badge/AI-Gemini_2.5_Flash-4285F4?style=flat-square&logo=google)](https://ai.google.dev/)
[![Neon PostgreSQL](https://img.shields.io/badge/Database-Neon_PostgreSQL-00E599?style=flat-square&logo=postgresql&logoColor=0F172A)](https://neon.tech/)

---

## 1. Overview & Live Demo

**Audita AI (`أوديتا AI`)** helps Algerian SMEs and Accounting & Finance students automate two core workflows under the **Algerian SCF (Loi 07-11)** in **DZD (`DA` / `دج`)** with legal Algerian VAT rates (**19%, 9%, 0%**):

1. Turning raw invoice images into validated, double-entry Algerian SCF journal lines (`Débit = Crédit`).
2. Turning structured balance sheets (`Actif` & `Passif`) into deterministic financial equilibrium aggregates, key ratios, and bilingual executive audit reports.

**Live Application:** [https://audita-ai-comptable.vercel.app/auth](https://audita-ai-comptable.vercel.app/auth)

New users can register an account immediately with zero email-verification delay and start in a clean, empty workspace persisted in **Neon PostgreSQL**.

---

## 2. Core Modules

### 1. Vue d'Ensemble / لوحة القيادة (`/`)
- **Real-Time Algerian Dinar (`DZD`) KPIs:** Total Revenus (HT), Total Dépenses (HT), Net TVA Balance (Collectée vs. Déductible), and latest Financial Health Score (`/100`).
- **Interactive Dark-Mode-Aware Charts (`Recharts`):** Monthly Revenus vs. Dépenses comparison bar chart and expense breakdown donut chart with custom DZD tooltips.
- **Searchable SCF Journal & Onboarding:** Filterable accounting ledger table (`Tous`, `Dépenses`, `Revenus`) with SCF account badges, plus welcoming onboarding cards when an account starts with zero entries.

### 2. Audit Factures & SCF / تدقيق الفواتير والقيود (`/scanner`)
- **Gemini Vision OCR Extraction:** Drag-and-drop invoice upload extracting `vendor`, `date`, operation `type`, `amountHT`, Algerian TVA rate (`19%`, `9%`, `0%`), `tvaAmount`, and `amountTTC`.
- **Strict Algerian SCF (Loi 07-11) Accounting Rules:** Maps entries to a closed bilingual account dictionary (`src/data/scfAccounts.ts`), enforcing key differences from the French PCG:
  - **Stored merchandise purchases:** Debits `380` + `4456`, credits `401`, and includes the mandatory stock entry (`30` Debit / `380` Credit). Never debits `600` on purchase.
  - **Non-stored supplies & utilities:** Debits `607` + `4456`, credits `401` (or `512` / `53`).
  - **Fixed assets (Class 2):** Debits `218` (or `215` / `213` / `204`) + **`44562`** (TVA on immobilisations), and credits **`404`** (*Fournisseurs d'immobilisations*, never `401`).
  - **Sales & services rendered:** Debits `411` (`TTC`), credits `700`, `701`, or `706` (`HT`) + `4457` (TVA collectée).
- **Live Double-Entry Guardrail (`src/lib/scfValidator.ts`):** Editable journal table verifying `Sum(Débit) === Sum(Crédit)` and `HT + TVA === TTC` before persisting to Neon PostgreSQL, accompanied by optional Algerian demo presets.

### 3. Diagnostic Financier / التشخيص المالي (`/diagnostic`)
- **Balance Sheet Entry & Live Equilibrium Check:** Structured `Actif` and `Passif` form verifying `Total Actif = Total Passif` in real time, plus optional SME presets (*PME Saine* & *PME en Tension*).
- **Deterministic TypeScript Math Engine (`src/lib/ratios.ts`):** Computes **FRNG**, **BFR**, **Trésorerie Nette (`TN = FRNG - BFR`)**, and **6 key ratios** (*Liquidité Générale, Liquidité Réduite, Liquidité Immédiate, Autonomie Financière, Ratio d'Endettement, ROE*) with zero AI arithmetic hallucination.
- **Gemini Executive Audit Report:** Generates an executive summary, strengths, risks, and 3 concrete strategic recommendations strictly in the active language (`FR` or `AR`).
- **Diagnostic History & Print PDF Export:** Saves every completed audit to Neon PostgreSQL (`Reload` or `Delete` past diagnostics) and exports clean white-paper PDF reports via `window.print()`.

---

## 3. Key Engineering & UX Highlights

- **Zero-Hallucination AI Architecture:** TypeScript owns all arithmetic, ratio norms, and double-entry checks (`ratios.ts`, `scfValidator.ts`), while `gemini-2.5-flash` (`@google/genai`) handles multimodal OCR extraction, SCF account selection, and narrative synthesis using strict JSON schemas with automatic local fallback.
- **Native Bilingual LTR / RTL (`FR` / `العربية`):** Built with logical Tailwind CSS utilities (`ms-`, `me-`, `ps-`, `pe-`, `text-start`, `text-end`, `border-e`), dynamic `document.documentElement.dir` and `lang` switching, and `Inter` + `Cairo` fonts via `next/font/google`.
- **Dark Mode & Print-Safe Reporting:** Full Light/Dark theme persistence (`ThemeContext`, `darkMode: 'class'`), theme-aware `Recharts` tooltips and grids, and `@media print` overrides forcing crisp white paper output even from Dark Mode.
- **Cloud Persistence & Security:** Neon Serverless PostgreSQL (`users`, `invoices`, `diagnostics` in `db/schema.sql`), `bcryptjs` password hashing, and Edge-compatible `jose` HS256 JWT `HttpOnly` cookie sessions verified in `src/middleware.ts`.

---

## 4. Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router) & React 19 |
| **Language** | TypeScript (`strict: true`) |
| **Styling & Icons** | Tailwind CSS v3 (`darkMode: 'class'`), `lucide-react` |
| **Data Visualization** | `recharts` (BarChart & Donut PieChart) |
| **AI Engine** | `@google/genai` (`gemini-2.5-flash` structured JSON & Vision) |
| **Database** | Neon Serverless PostgreSQL (`@neondatabase/serverless`) |
| **Authentication** | `jose` (HS256 JWT `HttpOnly` cookies) + `bcryptjs` |
| **Deployment** | Vercel |

---

## 5. Project Structure

```text
audita-ai/
├── db/
│   └── schema.sql                      # PostgreSQL schema (users, invoices, diagnostics + indexes)
├── src/
│   ├── middleware.ts                   # Edge JWT route protection (/, /scanner, /diagnostic, /auth)
│   ├── app/
│   │   ├── layout.tsx                  # Inter & Cairo fonts, Theme/Language/Finance providers, AppShell
│   │   ├── globals.css                 # Tailwind directives, scan beam keyframes, @media print rules
│   │   ├── icon.svg                    # Geometric Audita AI favicon
│   │   ├── page.tsx                    # Vue d'Ensemble (Dashboard, KPIs, Recharts, Journal, Empty State)
│   │   ├── auth/page.tsx               # Bilingual Sign In & Create Account screen
│   │   ├── scanner/page.tsx            # Audit Factures & SCF (OCR upload, presets, editable ledger)
│   │   ├── diagnostic/page.tsx         # Diagnostic Financier (Balance Sheet, Ratios, AI Report, History)
│   │   └── api/
│   │       ├── auth/
│   │       │   ├── login/route.ts      # POST: Email/password check + session cookie
│   │       │   ├── register/route.ts   # POST: User creation + immediate session cookie
│   │       │   ├── logout/route.ts     # POST: Clear session cookie
│   │       │   └── me/route.ts         # GET: Current authenticated user
│   │       ├── invoices/
│   │       │   ├── route.ts            # GET, POST: User-scoped SCF invoices in Neon
│   │       │   └── [id]/route.ts       # DELETE: Remove user invoice
│   │       ├── diagnostics/
│   │       │   ├── route.ts            # GET, POST: User-scoped diagnostic reports in Neon
│   │       │   └── [id]/route.ts       # DELETE: Remove saved diagnostic
│   │       ├── scan-invoice/route.ts   # POST: Gemini Vision OCR + SCF guardrail + fallback
│   │       └── diagnose/route.ts       # POST: Gemini executive audit synthesis + fallback
│   ├── components/
│   │   ├── AccountingEntryTable.tsx    # Editable Débit/Crédit SCF journal table
│   │   ├── AppShell.tsx                # Sidebar, mobile drawer, user badge, FR/AR & theme toggles
│   │   ├── AuditaLogo.tsx              # Geometric brand logo component
│   │   ├── HealthScoreRing.tsx         # Animated SVG circular gauge (/100)
│   │   ├── InvoiceUploader.tsx         # Drag & drop upload + scan animation + optional samples
│   │   ├── KpiCard.tsx                 # Executive KPI card
│   │   └── RatioCard.tsx               # Financial ratio card with threshold progress bar
│   ├── context/
│   │   ├── FinanceContext.tsx          # Neon API persistence state for invoices & diagnostics
│   │   ├── LanguageContext.tsx         # Bilingual 'fr' | 'ar' LTR/RTL state
│   │   └── ThemeContext.tsx            # Light/Dark mode persistence
│   ├── data/
│   │   ├── demoData.ts                 # Optional Algerian invoice & balance sheet examples
│   │   └── scfAccounts.ts              # Closed bilingual dictionary of Algerian SCF accounts
│   └── lib/
│       ├── auth.ts                     # Server cookie & bcryptjs helpers
│       ├── db.ts                       # Lazy-initialized Neon serverless client
│       ├── gemini.ts                   # Gemini 2.5 Flash schemas, SCF prompt & fallback engine
│       ├── ratios.ts                   # Deterministic FRNG/BFR/TN & 6-ratio engine
│       ├── scfValidator.ts             # Double-entry, TVA, and Algerian SCF validator
│       ├── session.ts                  # Edge-compatible jose JWT sign/verify helpers
│       └── translations.ts             # Complete FR / AR UI translation dictionary
├── .env.example                        # Safe environment variable placeholders
├── next.config.ts
├── package.json
└── tailwind.config.ts
```

---

## 6. Local Development & Deployment Guide

### Prerequisites
- Node.js 20+ and `npm`
- A [Neon](https://neon.tech/) PostgreSQL database
- A Google AI Studio API key (`GEMINI_API_KEY`) for live OCR and AI diagnostics (optional: deterministic fallback mode activates automatically if omitted)

### Local Setup

1. **Clone and install dependencies:**
   ```bash
   git clone https://github.com/Ouissal-Hadji/Audita-AI.git
   cd Audita-AI
   npm install
   ```

2. **Create `.env.local` from `.env.example`:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `.env.local` using placeholder keys below (never commit real secrets):
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   DATABASE_URL="postgresql://user:password@ep-example-pooler.region.aws.neon.tech/neondb?sslmode=require"
   AUTH_SECRET="your_32_byte_hex_secret_here"
   ```
   Generate a 32-byte hex secret for `AUTH_SECRET` with:
   ```bash
   node -p "require('node:crypto').randomBytes(32).toString('hex')"
   ```

3. **Run the database migration:**
   Execute [`db/schema.sql`](db/schema.sql) in the Neon SQL Editor (or via `psql`) against your Neon database to create `users`, `invoices`, and `diagnostics`.

4. **Run locally or build for production:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000). To verify the production build locally:
   ```bash
   npx tsc --noEmit && npm run lint && npm run build
   ```

### Deploy to Vercel
1. Import the GitHub repository on [Vercel](https://vercel.com/new).
2. Add `DATABASE_URL`, `AUTH_SECRET`, and `GEMINI_API_KEY` under **Project Settings > Environment Variables** (without surrounding quotes).
3. Click **Deploy**.
