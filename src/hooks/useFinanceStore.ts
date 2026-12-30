import { useCallback, useEffect, useState } from 'react';
import { INITIAL_FINANCE_DATA } from '../data/initialData';
import type {
  Account,
  Expense,
  FinanceState,
  RecurringItem,
  WealthSnapshot,
} from '../types/finance';
import {
  computeWealthBreakdown,
  formatShortMonth,
  generateId,
} from '../utils/format';

const STORAGE_KEY = 'finflow_personal_finance_v1';

function loadState(): FinanceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_FINANCE_DATA;
    const parsed = JSON.parse(raw) as Partial<FinanceState>;
    return {
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : INITIAL_FINANCE_DATA.expenses,
      categories: Array.isArray(parsed.categories) ? parsed.categories : INITIAL_FINANCE_DATA.categories,
      recurring: Array.isArray(parsed.recurring) ? parsed.recurring : INITIAL_FINANCE_DATA.recurring,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : INITIAL_FINANCE_DATA.accounts,
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : INITIAL_FINANCE_DATA.snapshots,
      monthlyIncome: typeof parsed.monthlyIncome === 'number' ? parsed.monthlyIncome : INITIAL_FINANCE_DATA.monthlyIncome,
    };
  } catch {
    return INITIAL_FINANCE_DATA;
  }
}

export function useFinanceStore() {
  const [state, setState] = useState<FinanceState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Expenses CRUD
  const addExpense = useCallback((expense: Omit<Expense, 'id'>) => {
    const newExp: Expense = { ...expense, id: generateId('exp') };
    setState((prev) => ({
      ...prev,
      expenses: [newExp, ...prev.expenses],
    }));
  }, []);

  const updateExpense = useCallback((id: string, updates: Partial<Omit<Expense, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...updates } : e)),
    }));
  }, []);

  const deleteExpense = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  }, []);

  // Category budget update
  const updateCategoryBudget = useCallback((categoryId: string, budget: number) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) =>
        c.id === categoryId ? { ...c, budget: Math.max(0, budget) } : c
      ),
    }));
  }, []);

  // Recurring / Mandatory CRUD
  const addRecurring = useCallback((item: Omit<RecurringItem, 'id'>) => {
    const newItem: RecurringItem = { ...item, id: generateId('rec') };
    setState((prev) => ({
      ...prev,
      recurring: [newItem, ...prev.recurring],
    }));
  }, []);

  const updateRecurring = useCallback((id: string, updates: Partial<Omit<RecurringItem, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      recurring: prev.recurring.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
  }, []);

  const toggleRecurringActive = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      recurring: prev.recurring.map((r) =>
        r.id === id ? { ...r, active: !r.active } : r
      ),
    }));
  }, []);

  const deleteRecurring = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      recurring: prev.recurring.filter((r) => r.id !== id),
    }));
  }, []);

  // Accounts CRUD
  const addAccount = useCallback((account: Omit<Account, 'id' | 'updatedAt'>) => {
    const today = new Date().toISOString().slice(0, 10);
    const newAcc: Account = { ...account, id: generateId('acc'), updatedAt: today };
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts, newAcc],
    }));
  }, []);

  const updateAccount = useCallback((id: string, updates: Partial<Omit<Account, 'id'>>) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === id ? { ...a, ...updates, updatedAt: today } : a
      ),
    }));
  }, []);

  const deleteAccount = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== id),
    }));
  }, []);

  // Patrimoine Snapshots
  const recordSnapshotForMonth = useCallback((month: string) => {
    setState((prev) => {
      const breakdown = computeWealthBreakdown(prev.accounts);
      const snapshot: WealthSnapshot = {
        id: `sn_${month.replace('-', '')}`,
        month,
        label: formatShortMonth(month),
        ...breakdown,
      };
      const exists = prev.snapshots.some((s) => s.month === month);
      const nextSnapshots = exists
        ? prev.snapshots.map((s) => (s.month === month ? snapshot : s))
        : [...prev.snapshots, snapshot].sort((a, b) => a.month.localeCompare(b.month));

      return { ...prev, snapshots: nextSnapshots };
    });
  }, []);

  const setMonthlyIncome = useCallback((income: number) => {
    setState((prev) => ({ ...prev, monthlyIncome: Math.max(0, income) }));
  }, []);

  // Export / Import / Reset
  const exportData = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finflow-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const importData = useCallback((jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<FinanceState>;
      if (!Array.isArray(parsed.expenses) || !Array.isArray(parsed.accounts)) {
        return false;
      }
      setState({
        expenses: parsed.expenses,
        categories: Array.isArray(parsed.categories) ? parsed.categories : INITIAL_FINANCE_DATA.categories,
        recurring: Array.isArray(parsed.recurring) ? parsed.recurring : INITIAL_FINANCE_DATA.recurring,
        accounts: parsed.accounts,
        snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : INITIAL_FINANCE_DATA.snapshots,
        monthlyIncome: typeof parsed.monthlyIncome === 'number' ? parsed.monthlyIncome : INITIAL_FINANCE_DATA.monthlyIncome,
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetData = useCallback(() => {
    setState(INITIAL_FINANCE_DATA);
  }, []);

  return {
    state,
    addExpense,
    updateExpense,
    deleteExpense,
    updateCategoryBudget,
    addRecurring,
    updateRecurring,
    toggleRecurringActive,
    deleteRecurring,
    addAccount,
    updateAccount,
    deleteAccount,
    recordSnapshotForMonth,
    setMonthlyIncome,
    exportData,
    importData,
    resetData,
  };
}
