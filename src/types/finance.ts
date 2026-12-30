export type ExpenseKind = 'quotidienne' | 'obligatoire';

export interface Expense {
  id: string;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  category: string;
  kind: ExpenseKind;
  accountId: string;
  notes?: string;
}

export type IncomeSource =
  | 'Salaire'
  | 'Prime'
  | 'Dividendes'
  | 'Business'
  | 'Remboursement'
  | 'Autres';

export interface Income {
  id: string;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  source: IncomeSource;
  accountId: string;
  notes?: string;
}

export interface BudgetCategory {
  id: string;
  name: string;
  budget: number; // monthly budget in EUR (0 = no cap)
  color: string;
}

export type RecurringFrequency = 'Mensuel' | 'Trimestriel' | 'Annuel';

export interface RecurringItem {
  id: string;
  name: string;
  amount: number;
  frequency: RecurringFrequency;
  category: string;
  active: boolean;
  dayOfMonth: number;
  notes?: string;
}

export type AccountType =
  | 'Compte courant'
  | 'Épargne'
  | 'Bourse / CTO'
  | 'PEA'
  | 'Crypto'
  | 'Immobilier'
  | 'Autres';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  institution: string;
  color: string;
  updatedAt: string; // YYYY-MM-DD
}

export interface WealthSnapshot {
  id: string;
  month: string; // YYYY-MM
  label: string; // e.g. "Déc. 26"
  liquidites: number;
  epargne: number;
  bourse: number;
  crypto: number;
  autres: number;
  total: number;
}

export interface FinancialGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string; // YYYY-MM-DD
  category: 'Épargne' | 'Patrimoine' | 'Voyage' | 'Immobilier' | 'Projet';
  color: string;
  linkToTotalWealth?: boolean; // auto-syncs currentAmount with total net worth
}

export interface FinanceState {
  expenses: Expense[];
  incomes: Income[];
  categories: BudgetCategory[];
  recurring: RecurringItem[];
  accounts: Account[];
  snapshots: WealthSnapshot[];
  goals: FinancialGoal[];
  monthlyIncome: number;
  updatedAt?: number;
}

export type NavTab =
  | 'dashboard'
  | 'expenses'
  | 'incomes'
  | 'mandatory'
  | 'patrimoine'
  | 'goals';
