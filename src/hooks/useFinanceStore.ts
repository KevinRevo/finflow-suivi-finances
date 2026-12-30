import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_FINANCE_DATA } from '../data/initialData';
import {
  clearFirebaseConfig,
  getSavedFirebaseConfig,
  initFirebase,
  loginWithGoogle,
  logoutCloud,
  pushCloudState,
  saveFirebaseConfig,
  subscribeAuth,
  subscribeCloudState,
  type FirebaseWebConfig,
} from '../services/firebaseSync';
import type {
  Account,
  Expense,
  FinanceState,
  FinancialGoal,
  Income,
  RecurringItem,
  WealthSnapshot,
} from '../types/finance';
import {
  computeWealthBreakdown,
  formatShortMonth,
  generateId,
} from '../utils/format';

const STORAGE_KEY = 'finflow_personal_finance_v1';

export interface CloudSyncStatus {
  configured: boolean;
  config: FirebaseWebConfig | null;
  user: { uid: string; email: string | null; displayName: string | null } | null;
  status: 'local' | 'connecting' | 'synced' | 'syncing' | 'error';
  errorMessage?: string;
  lastSyncedAt?: number;
}

function normalizeState(parsed: Partial<FinanceState>): FinanceState {
  return {
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : INITIAL_FINANCE_DATA.expenses,
    incomes: Array.isArray(parsed.incomes) ? parsed.incomes : INITIAL_FINANCE_DATA.incomes,
    categories: Array.isArray(parsed.categories) ? parsed.categories : INITIAL_FINANCE_DATA.categories,
    recurring: Array.isArray(parsed.recurring) ? parsed.recurring : INITIAL_FINANCE_DATA.recurring,
    accounts: Array.isArray(parsed.accounts) ? parsed.accounts : INITIAL_FINANCE_DATA.accounts,
    snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : INITIAL_FINANCE_DATA.snapshots,
    goals: Array.isArray(parsed.goals) ? parsed.goals : INITIAL_FINANCE_DATA.goals,
    monthlyIncome:
      typeof parsed.monthlyIncome === 'number'
        ? parsed.monthlyIncome
        : INITIAL_FINANCE_DATA.monthlyIncome,
    updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
  };
}

function loadState(): FinanceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_FINANCE_DATA;
    return normalizeState(JSON.parse(raw) as Partial<FinanceState>);
  } catch {
    return INITIAL_FINANCE_DATA;
  }
}

export function useFinanceStore() {
  const [state, setState] = useState<FinanceState>(loadState);
  const [cloud, setCloud] = useState<CloudSyncStatus>(() => {
    const cfg = getSavedFirebaseConfig();
    return {
      configured: Boolean(cfg),
      config: cfg,
      user: null,
      status: cfg ? 'connecting' : 'local',
    };
  });

  const authRef = useRef<Auth | null>(null);
  const dbRef = useRef<Firestore | null>(null);
  const userRef = useRef<User | null>(null);
  const lastRemoteTimestampRef = useRef<number>(0);
  const pushTimeoutRef = useRef<number | null>(null);

  const updateState = useCallback((updater: (prev: FinanceState) => FinanceState) => {
    setState((prev) => ({
      ...updater(prev),
      updatedAt: Date.now(),
    }));
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Initialize Firebase when config is present
  useEffect(() => {
    if (!cloud.config) return;
    let unsubAuth: (() => void) | null = null;
    let unsubDoc: (() => void) | null = null;
    let cancelled = false;

    setCloud((prev) => ({ ...prev, status: 'connecting', errorMessage: undefined }));

    initFirebase(cloud.config)
      .then(({ auth, db }) => {
        if (cancelled) return;
        authRef.current = auth;
        dbRef.current = db;

        unsubAuth = subscribeAuth(auth, (user) => {
          userRef.current = user;
          if (unsubDoc) {
            unsubDoc();
            unsubDoc = null;
          }

          if (!user) {
            setCloud((prev) => ({
              ...prev,
              user: null,
              status: 'local',
            }));
            return;
          }

          setCloud((prev) => ({
            ...prev,
            user: {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
            },
            status: 'syncing',
            errorMessage: undefined,
          }));

          unsubDoc = subscribeCloudState(
            db,
            user.uid,
            (remote) => {
              const remoteTs = remote.updatedAt || 0;
              if (remoteTs > lastRemoteTimestampRef.current) {
                lastRemoteTimestampRef.current = remoteTs;
                setState((local) => {
                  if ((local.updatedAt || 0) >= remoteTs) return local;
                  return normalizeState(remote);
                });
              }
              setCloud((prev) => ({
                ...prev,
                status: 'synced',
                lastSyncedAt: Date.now(),
                errorMessage: undefined,
              }));
            },
            (err) => {
              setCloud((prev) => ({
                ...prev,
                status: 'error',
                errorMessage: err.message,
              }));
            }
          );
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setCloud((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: err instanceof Error ? err.message : 'Erreur Firebase',
        }));
      });

    return () => {
      cancelled = true;
      if (unsubDoc) unsubDoc();
      if (unsubAuth) unsubAuth();
    };
  }, [cloud.config]);

  // Debounced auto-push to Firestore when local state changes
  useEffect(() => {
    const db = dbRef.current;
    const user = userRef.current;
    if (!db || !user) return;
    const localTs = state.updatedAt || 0;
    if (localTs <= lastRemoteTimestampRef.current) return;

    if (pushTimeoutRef.current) {
      window.clearTimeout(pushTimeoutRef.current);
    }

    pushTimeoutRef.current = window.setTimeout(() => {
      setCloud((prev) => ({ ...prev, status: 'syncing' }));
      pushCloudState(db, user.uid, state)
        .then(() => {
          lastRemoteTimestampRef.current = localTs;
          setCloud((prev) => ({
            ...prev,
            status: 'synced',
            lastSyncedAt: Date.now(),
            errorMessage: undefined,
          }));
        })
        .catch((err: unknown) => {
          setCloud((prev) => ({
            ...prev,
            status: 'error',
            errorMessage: err instanceof Error ? err.message : 'Erreur synchro',
          }));
        });
    }, 450);

    return () => {
      if (pushTimeoutRef.current) window.clearTimeout(pushTimeoutRef.current);
    };
  }, [state]);

  const connectCloudConfig = useCallback((config: FirebaseWebConfig) => {
    saveFirebaseConfig(config);
    setCloud({
      configured: true,
      config,
      user: null,
      status: 'connecting',
    });
  }, []);

  const signInCloud = useCallback(async () => {
    if (!authRef.current) return;
    try {
      await loginWithGoogle(authRef.current);
    } catch (err: unknown) {
      setCloud((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Connexion annulée',
      }));
    }
  }, []);

  const signOutFromCloud = useCallback(async () => {
    if (!authRef.current) return;
    await logoutCloud(authRef.current);
  }, []);

  const disconnectCloud = useCallback(async () => {
    if (authRef.current) {
      await logoutCloud(authRef.current).catch(() => undefined);
    }
    clearFirebaseConfig();
    authRef.current = null;
    dbRef.current = null;
    userRef.current = null;
    setCloud({
      configured: false,
      config: null,
      user: null,
      status: 'local',
    });
  }, []);

  const forcePushToCloud = useCallback(async () => {
    const db = dbRef.current;
    const user = userRef.current;
    if (!db || !user) return;
    const nextTs = Date.now();
    const payload = { ...state, updatedAt: nextTs };
    setCloud((prev) => ({ ...prev, status: 'syncing' }));
    try {
      await pushCloudState(db, user.uid, payload);
      lastRemoteTimestampRef.current = nextTs;
      setCloud((prev) => ({
        ...prev,
        status: 'synced',
        lastSyncedAt: Date.now(),
        errorMessage: undefined,
      }));
    } catch (err: unknown) {
      setCloud((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Échec de synchronisation',
      }));
    }
  }, [state]);

  // Expenses CRUD
  const addExpense = useCallback(
    (expense: Omit<Expense, 'id'>) => {
      const newExp: Expense = { ...expense, id: generateId('exp') };
      updateState((prev) => ({
        ...prev,
        expenses: [newExp, ...prev.expenses],
      }));
    },
    [updateState]
  );

  const updateExpense = useCallback(
    (id: string, updates: Partial<Omit<Expense, 'id'>>) => {
      updateState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...updates } : e)),
      }));
    },
    [updateState]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
    },
    [updateState]
  );

  // Auto-generate active monthly recurring charges for a target YYYY-MM month
  const generateRecurringForMonth = useCallback(
    (month: string): { addedCount: number; skippedCount: number } => {
      let addedCount = 0;
      let skippedCount = 0;
      const [y, m] = month.split('-').map(Number);
      const maxDay = new Date(y, m, 0).getDate();

      updateState((prev) => {
        const defaultAccountId = prev.accounts[0]?.id || '';
        const existingTitles = new Set(
          prev.expenses
            .filter((e) => e.date.startsWith(month) && e.kind === 'obligatoire')
            .map((e) => e.title.trim().toLowerCase())
        );

        const toAdd: Expense[] = [];
        for (const item of prev.recurring) {
          if (!item.active || item.frequency !== 'Mensuel') continue;
          if (existingTitles.has(item.name.trim().toLowerCase())) {
            skippedCount += 1;
            continue;
          }
          const day = String(Math.min(maxDay, Math.max(1, item.dayOfMonth))).padStart(2, '0');
          toAdd.push({
            id: generateId('exp'),
            title: item.name,
            amount: item.amount,
            date: `${month}-${day}`,
            category: item.category,
            kind: 'obligatoire',
            accountId: defaultAccountId,
            notes: 'Généré automatiquement (charge obligatoire)',
          });
          addedCount += 1;
        }

        if (toAdd.length === 0) return prev;
        return {
          ...prev,
          expenses: [...toAdd, ...prev.expenses],
        };
      });

      return { addedCount, skippedCount };
    },
    [updateState]
  );

  // Incomes CRUD (Point 5)
  const addIncome = useCallback(
    (income: Omit<Income, 'id'>) => {
      const newInc: Income = { ...income, id: generateId('inc') };
      updateState((prev) => ({
        ...prev,
        incomes: [newInc, ...prev.incomes],
      }));
    },
    [updateState]
  );

  const updateIncome = useCallback(
    (id: string, updates: Partial<Omit<Income, 'id'>>) => {
      updateState((prev) => ({
        ...prev,
        incomes: prev.incomes.map((i) => (i.id === id ? { ...i, ...updates } : i)),
      }));
    },
    [updateState]
  );

  const deleteIncome = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        incomes: prev.incomes.filter((i) => i.id !== id),
      }));
    },
    [updateState]
  );

  // Categories CRUD (with safe cascade rename & delete)
  const addCategory = useCallback(
    (category: { name: string; budget: number; color: string }): boolean => {
      const trimmed = category.name.trim();
      if (!trimmed) return false;
      let added = false;
      updateState((prev) => {
        const exists = prev.categories.some(
          (c) => c.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (exists) return prev;
        added = true;
        return {
          ...prev,
          categories: [
            ...prev.categories,
            {
              id: generateId('cat'),
              name: trimmed,
              budget: Math.max(0, Math.round(category.budget * 100) / 100),
              color: category.color,
            },
          ],
        };
      });
      return added;
    },
    [updateState]
  );

  const updateCategory = useCallback(
    (categoryId: string, updates: { name?: string; budget?: number; color?: string }) => {
      updateState((prev) => {
        const target = prev.categories.find((c) => c.id === categoryId);
        if (!target) return prev;

        const nextName = updates.name !== undefined ? updates.name.trim() : target.name;
        if (!nextName) return prev;

        const duplicate = prev.categories.some(
          (c) => c.id !== categoryId && c.name.toLowerCase() === nextName.toLowerCase()
        );
        if (duplicate) return prev;

        const renamed = nextName !== target.name;

        return {
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === categoryId
              ? {
                  ...c,
                  name: nextName,
                  budget:
                    updates.budget !== undefined
                      ? Math.max(0, Math.round(updates.budget * 100) / 100)
                      : c.budget,
                  color: updates.color ?? c.color,
                }
              : c
          ),
          expenses: renamed
            ? prev.expenses.map((e) =>
                e.category === target.name ? { ...e, category: nextName } : e
              )
            : prev.expenses,
          recurring: renamed
            ? prev.recurring.map((r) =>
                r.category === target.name ? { ...r, category: nextName } : r
              )
            : prev.recurring,
        };
      });
    },
    [updateState]
  );

  const deleteCategory = useCallback(
    (categoryId: string) => {
      updateState((prev) => {
        if (prev.categories.length <= 1) return prev;
        const target = prev.categories.find((c) => c.id === categoryId);
        if (!target) return prev;

        const remaining = prev.categories.filter((c) => c.id !== categoryId);
        const fallback =
          remaining.find((c) => c.name.toLowerCase() === 'autres')?.name ||
          remaining[0].name;

        return {
          ...prev,
          categories: remaining,
          expenses: prev.expenses.map((e) =>
            e.category === target.name ? { ...e, category: fallback } : e
          ),
          recurring: prev.recurring.map((r) =>
            r.category === target.name ? { ...r, category: fallback } : r
          ),
        };
      });
    },
    [updateState]
  );

  const updateCategoryBudget = useCallback(
    (categoryId: string, budget: number) => {
      updateState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === categoryId ? { ...c, budget: Math.max(0, budget) } : c
        ),
      }));
    },
    [updateState]
  );

  // Recurring / Mandatory CRUD
  const addRecurring = useCallback(
    (item: Omit<RecurringItem, 'id'>) => {
      const newItem: RecurringItem = { ...item, id: generateId('rec') };
      updateState((prev) => ({
        ...prev,
        recurring: [newItem, ...prev.recurring],
      }));
    },
    [updateState]
  );

  const updateRecurring = useCallback(
    (id: string, updates: Partial<Omit<RecurringItem, 'id'>>) => {
      updateState((prev) => ({
        ...prev,
        recurring: prev.recurring.map((r) => (r.id === id ? { ...r, ...updates } : r)),
      }));
    },
    [updateState]
  );

  const toggleRecurringActive = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        recurring: prev.recurring.map((r) =>
          r.id === id ? { ...r, active: !r.active } : r
        ),
      }));
    },
    [updateState]
  );

  const deleteRecurring = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        recurring: prev.recurring.filter((r) => r.id !== id),
      }));
    },
    [updateState]
  );

  // Accounts CRUD
  const addAccount = useCallback(
    (account: Omit<Account, 'id' | 'updatedAt'>) => {
      const today = new Date().toISOString().slice(0, 10);
      const newAcc: Account = { ...account, id: generateId('acc'), updatedAt: today };
      updateState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, newAcc],
      }));
    },
    [updateState]
  );

  const updateAccount = useCallback(
    (id: string, updates: Partial<Omit<Account, 'id'>>) => {
      const today = new Date().toISOString().slice(0, 10);
      updateState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === id ? { ...a, ...updates, updatedAt: today } : a
        ),
      }));
    },
    [updateState]
  );

  const deleteAccount = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
      }));
    },
    [updateState]
  );

  // Financial Goals CRUD (Point 4)
  const addGoal = useCallback(
    (goal: Omit<FinancialGoal, 'id'>) => {
      const newGoal: FinancialGoal = { ...goal, id: generateId('goal') };
      updateState((prev) => ({
        ...prev,
        goals: [...prev.goals, newGoal],
      }));
    },
    [updateState]
  );

  const updateGoal = useCallback(
    (id: string, updates: Partial<Omit<FinancialGoal, 'id'>>) => {
      updateState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? { ...g, ...updates } : g)),
      }));
    },
    [updateState]
  );

  const contributeToGoal = useCallback(
    (id: string, delta: number) => {
      updateState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === id
            ? { ...g, currentAmount: Math.max(0, Math.round((g.currentAmount + delta) * 100) / 100) }
            : g
        ),
      }));
    },
    [updateState]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
    },
    [updateState]
  );

  // Patrimoine Snapshots
  const recordSnapshotForMonth = useCallback(
    (month: string) => {
      updateState((prev) => {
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
    },
    [updateState]
  );

  const setMonthlyIncome = useCallback(
    (income: number) => {
      updateState((prev) => ({ ...prev, monthlyIncome: Math.max(0, income) }));
    },
    [updateState]
  );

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

  const importData = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<FinanceState>;
        if (!Array.isArray(parsed.expenses) || !Array.isArray(parsed.accounts)) {
          return false;
        }
        updateState(() => normalizeState(parsed));
        return true;
      } catch {
        return false;
      }
    },
    [updateState]
  );

  const resetData = useCallback(() => {
    updateState(() => INITIAL_FINANCE_DATA);
  }, [updateState]);

  return {
    state,
    cloud,
    connectCloudConfig,
    signInCloud,
    signOutFromCloud,
    disconnectCloud,
    forcePushToCloud,
    addExpense,
    updateExpense,
    deleteExpense,
    generateRecurringForMonth,
    addIncome,
    updateIncome,
    deleteIncome,
    addCategory,
    updateCategory,
    deleteCategory,
    updateCategoryBudget,
    addRecurring,
    updateRecurring,
    toggleRecurringActive,
    deleteRecurring,
    addAccount,
    updateAccount,
    deleteAccount,
    addGoal,
    updateGoal,
    contributeToGoal,
    deleteGoal,
    recordSnapshotForMonth,
    setMonthlyIncome,
    exportData,
    importData,
    resetData,
  };
}
