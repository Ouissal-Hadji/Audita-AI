'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { BalanceSheetInput } from '@/lib/ratios';
import type {
  DiagnosticReport,
  InvoiceRecord,
  SavedDiagnosticRecord,
  ScannedInvoicePayload,
} from '@/lib/scfValidator';
import type { SessionUser } from '@/lib/session';

export const EMPTY_BALANCE_SHEET: BalanceSheetInput = {
  companyName: '',
  actifNonCourant: 0,
  stocks: 0,
  creances: 0,
  disponibilites: 0,
  capitauxPropres: 0,
  passifNonCourant: 0,
  passifCourant: 0,
  resultatNet: 0,
};

interface FinanceContextValue {
  user: SessionUser | null;
  invoices: InvoiceRecord[];
  diagnostics: SavedDiagnosticRecord[];
  activeDiagnostic: SavedDiagnosticRecord | null;
  balanceSheetInput: BalanceSheetInput;
  isLoading: boolean;
  hydrated: boolean;
  refreshData: () => Promise<void>;
  addInvoice: (payload: ScannedInvoicePayload) => Promise<InvoiceRecord>;
  deleteInvoice: (id: string) => Promise<void>;
  saveDiagnostic: (
    balanceInput: BalanceSheetInput,
    report: DiagnosticReport
  ) => Promise<SavedDiagnosticRecord>;
  deleteDiagnostic: (id: string) => Promise<void>;
  loadDiagnosticIntoView: (record: SavedDiagnosticRecord) => void;
  setBalanceSheetInput: (input: BalanceSheetInput) => void;
  logout: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [diagnostics, setDiagnostics] = useState<SavedDiagnosticRecord[]>([]);
  const [activeDiagnostic, setActiveDiagnostic] =
    useState<SavedDiagnosticRecord | null>(null);
  const [balanceSheetInput, setBalanceSheetInput] =
    useState<BalanceSheetInput>(EMPTY_BALANCE_SHEET);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hydrated, setHydrated] = useState<boolean>(false);

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!meRes.ok) {
        setUser(null);
        setInvoices([]);
        setDiagnostics([]);
        setActiveDiagnostic(null);
        return;
      }

      const meData = (await meRes.json()) as { user: SessionUser | null };
      if (!meData.user) {
        setUser(null);
        setInvoices([]);
        setDiagnostics([]);
        setActiveDiagnostic(null);
        return;
      }

      setUser(meData.user);

      const [invRes, diagRes] = await Promise.all([
        fetch('/api/invoices', { cache: 'no-store' }),
        fetch('/api/diagnostics', { cache: 'no-store' }),
      ]);

      if (invRes.ok) {
        const invJson = (await invRes.json()) as { invoices?: InvoiceRecord[] };
        setInvoices(Array.isArray(invJson.invoices) ? invJson.invoices : []);
      }

      if (diagRes.ok) {
        const diagJson = (await diagRes.json()) as {
          diagnostics?: SavedDiagnosticRecord[];
        };
        const list = Array.isArray(diagJson.diagnostics)
          ? diagJson.diagnostics
          : [];
        setDiagnostics(list);
        if (list.length > 0) {
          setActiveDiagnostic((prev) =>
            prev && list.some((d) => d.id === prev.id) ? prev : list[0]
          );
        } else {
          setActiveDiagnostic(null);
        }
      }
    } catch {
      // Keep UI safe on transient network failure
    } finally {
      setIsLoading(false);
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const addInvoice = useCallback(
    async (payload: ScannedInvoicePayload): Promise<InvoiceRecord> => {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error('FAILED_TO_SAVE_INVOICE');
      }
      const data = (await res.json()) as { invoice: InvoiceRecord };
      setInvoices((prev) => [data.invoice, ...prev]);
      return data.invoice;
    },
    []
  );

  const deleteInvoice = useCallback(async (id: string): Promise<void> => {
    const res = await fetch(`/api/invoices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw new Error('FAILED_TO_DELETE_INVOICE');
    }
    setInvoices((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const saveDiagnostic = useCallback(
    async (
      balanceInput: BalanceSheetInput,
      report: DiagnosticReport
    ): Promise<SavedDiagnosticRecord> => {
      const res = await fetch('/api/diagnostics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ balanceInput, report }),
      });
      if (!res.ok) {
        throw new Error('FAILED_TO_SAVE_DIAGNOSTIC');
      }
      const data = (await res.json()) as { diagnostic: SavedDiagnosticRecord };
      setDiagnostics((prev) => [data.diagnostic, ...prev]);
      setActiveDiagnostic(data.diagnostic);
      return data.diagnostic;
    },
    []
  );

  const deleteDiagnostic = useCallback(async (id: string): Promise<void> => {
    const res = await fetch(`/api/diagnostics/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw new Error('FAILED_TO_DELETE_DIAGNOSTIC');
    }
    setDiagnostics((prev) => {
      const remaining = prev.filter((d) => d.id !== id);
      setActiveDiagnostic((current) =>
        current?.id === id ? remaining[0] ?? null : current
      );
      return remaining;
    });
  }, []);

  const loadDiagnosticIntoView = useCallback((record: SavedDiagnosticRecord) => {
    setBalanceSheetInput({ ...record.balanceInput });
    setActiveDiagnostic(record);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setInvoices([]);
    setDiagnostics([]);
    setActiveDiagnostic(null);
    setBalanceSheetInput(EMPTY_BALANCE_SHEET);
  }, []);

  const value = useMemo<FinanceContextValue>(
    () => ({
      user,
      invoices,
      diagnostics,
      activeDiagnostic,
      balanceSheetInput,
      isLoading,
      hydrated,
      refreshData,
      addInvoice,
      deleteInvoice,
      saveDiagnostic,
      deleteDiagnostic,
      loadDiagnosticIntoView,
      setBalanceSheetInput,
      logout,
    }),
    [
      user,
      invoices,
      diagnostics,
      activeDiagnostic,
      balanceSheetInput,
      isLoading,
      hydrated,
      refreshData,
      addInvoice,
      deleteInvoice,
      saveDiagnostic,
      deleteDiagnostic,
      loadDiagnosticIntoView,
      logout,
    ]
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return ctx;
}
