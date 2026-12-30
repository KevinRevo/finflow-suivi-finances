import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  Landmark,
  PiggyBank,
  Plus,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FinanceState, NavTab } from '../types/finance';
import {
  computeWealthBreakdown,
  formatCompactCurrency,
  formatCurrency,
  formatMonthLabel,
  formatPercent,
  formatShortDate,
  formatShortMonth,
  getMonthlyEquivalent,
} from '../utils/format';

interface DashboardViewProps {
  state: FinanceState;
  onNavigate: (tab: NavTab) => void;
  onOpenNewExpense: () => void;
  onUpdateIncome: (income: number) => void;
}

export function DashboardView({
  state,
  onNavigate,
  onOpenNewExpense,
  onUpdateIncome,
}: DashboardViewProps) {
  const [wealthMode, setWealthMode] = useState<'total' | 'stacked'>('total');
  const [editingIncome, setEditingIncome] = useState(false);
  const [incomeDraft, setIncomeDraft] = useState(String(state.monthlyIncome));

  // Determine latest month with expenses
  const currentMonth = useMemo(() => {
    const months = state.expenses.map((e) => e.date.slice(0, 7)).sort();
    return months[months.length - 1] || new Date().toISOString().slice(0, 7);
  }, [state.expenses]);

  const wealth = useMemo(() => computeWealthBreakdown(state.accounts), [state.accounts]);

  const wealthGrowth = useMemo(() => {
    if (state.snapshots.length < 2) return { diff: 0, pct: 0 };
    const first = state.snapshots[0].total;
    const latest = wealth.total;
    const diff = latest - first;
    const pct = first > 0 ? (diff / first) * 100 : 0;
    return { diff, pct };
  }, [state.snapshots, wealth.total]);

  // Current month expenses breakdown
  const monthStats = useMemo(() => {
    const monthExpenses = state.expenses.filter((e) => e.date.startsWith(currentMonth));
    const total = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const obligatoire = monthExpenses
      .filter((e) => e.kind === 'obligatoire')
      .reduce((sum, e) => sum + e.amount, 0);
    const quotidienne = monthExpenses
      .filter((e) => e.kind === 'quotidienne')
      .reduce((sum, e) => sum + e.amount, 0);
    return { total, obligatoire, quotidienne, count: monthExpenses.length, items: monthExpenses };
  }, [state.expenses, currentMonth]);

  // Active recurring monthly total
  const recurringMonthlyTotal = useMemo(() => {
    return state.recurring
      .filter((r) => r.active)
      .reduce((sum, r) => sum + getMonthlyEquivalent(r.amount, r.frequency), 0);
  }, [state.recurring]);

  // Current month real income (multi-incomes sum, fallback to monthlyIncome)
  const monthIncomeTotal = useMemo(() => {
    const sum = state.incomes
      .filter((i) => i.date.startsWith(currentMonth))
      .reduce((acc, i) => acc + i.amount, 0);
    return sum > 0 ? sum : state.monthlyIncome;
  }, [state.incomes, currentMonth, state.monthlyIncome]);

  const savingsCapacity = monthIncomeTotal - monthStats.total;
  const savingsRate = monthIncomeTotal > 0 ? (savingsCapacity / monthIncomeTotal) * 100 : 0;

  // Monthly expenses chart (last 6 months)
  const monthlyBarData = useMemo(() => {
    const map = new Map<string, { month: string; label: string; obligatoires: number; quotidiennes: number }>();
    for (const exp of state.expenses) {
      const m = exp.date.slice(0, 7);
      if (!map.has(m)) {
        map.set(m, { month: m, label: formatShortMonth(m), obligatoires: 0, quotidiennes: 0 });
      }
      const entry = map.get(m)!;
      if (exp.kind === 'obligatoire') {
        entry.obligatoires += exp.amount;
      } else {
        entry.quotidiennes += exp.amount;
      }
    }
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6)
      .map((d) => ({
        ...d,
        obligatoires: Math.round(d.obligatoires),
        quotidiennes: Math.round(d.quotidiennes),
      }));
  }, [state.expenses]);

  // Category donut for current month
  const categoryData = useMemo(() => {
    const totals = new Map<string, number>();
    for (const exp of monthStats.items) {
      totals.set(exp.category, (totals.get(exp.category) || 0) + exp.amount);
    }
    const colorMap = new Map(state.categories.map((c) => [c.name, c.color]));
    return Array.from(totals.entries())
      .map(([name, value]) => ({
        name,
        value: Math.round(value * 100) / 100,
        color: colorMap.get(name) || '#6366f1',
      }))
      .sort((a, b) => b.value - a.value);
  }, [monthStats.items, state.categories]);

  const recentExpenses = useMemo(() => {
    return [...state.expenses]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [state.expenses]);

  const categoryColorMap = useMemo(
    () => new Map(state.categories.map((c) => [c.name, c.color])),
    [state.categories]
  );

  return (
    <div className="animate-view space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Tableau de bord</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Vue consolidée de vos dépenses ({formatMonthLabel(currentMonth)}) et de votre patrimoine.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {editingIncome ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = parseFloat(incomeDraft.replace(',', '.'));
                if (!Number.isNaN(val) && val >= 0) onUpdateIncome(val);
                setEditingIncome(false);
              }}
              className="flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-card)' }}
            >
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Revenu/mois :
              </span>
              <input
                type="number"
                value={incomeDraft}
                onChange={(e) => setIncomeDraft(e.target.value)}
                className="input-field tabular-nums w-24 rounded-lg px-2 py-1 text-xs font-semibold"
                autoFocus
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                OK
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIncomeDraft(String(state.monthlyIncome));
                setEditingIncome(true);
              }}
              className="surface-card surface-card-interactive flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span>Revenu mensuel :</span>
              <span className="tabular-nums font-semibold" style={{ color: 'var(--text-primary)' }}>
                {formatCurrency(state.monthlyIncome, false)}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewExpense}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Nouvelle dépense
          </button>
        </div>
      </div>

      {/* 4 KPI Cards — 2x2 on mobile for quick glance, 4 cols on xl */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {/* Patrimoine Total */}
        <button
          type="button"
          onClick={() => onNavigate('patrimoine')}
          className="surface-card surface-card-interactive group rounded-2xl p-4 text-left sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
              Patrimoine
            </span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-500 sm:h-9 sm:w-9">
              <Landmark className="h-4 w-4" />
            </span>
          </div>
          <div className="tabular-nums mt-2.5 text-xl font-bold tracking-tight sm:mt-3 sm:text-3xl">
            {formatCurrency(wealth.total, false)}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs">
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-400">
              <ArrowUpRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              {formatPercent(wealthGrowth.pct, true)}
            </span>
            <span className="tabular-nums hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
              +{formatCurrency(wealthGrowth.diff, false)} sur 12 mois
            </span>
          </div>
        </button>

        {/* Dépenses du mois */}
        <button
          type="button"
          onClick={() => onNavigate('expenses')}
          className="surface-card surface-card-interactive group rounded-2xl p-4 text-left sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
              Dépenses
            </span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-500 sm:h-9 sm:w-9">
              <Receipt className="h-4 w-4" />
            </span>
          </div>
          <div className="tabular-nums mt-2.5 text-xl font-bold tracking-tight sm:mt-3 sm:text-3xl">
            {formatCurrency(monthStats.total, false)}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs" style={{ color: 'var(--text-muted)' }}>
            <span className="tabular-nums font-medium text-rose-400">
              {formatCurrency(monthStats.quotidienne, false)} var.
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="hidden sm:inline">{monthStats.count} opérations</span>
          </div>
        </button>

        {/* Charges obligatoires */}
        <button
          type="button"
          onClick={() => onNavigate('mandatory')}
          className="surface-card surface-card-interactive group rounded-2xl p-4 text-left sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
              Obligatoires
            </span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-500 sm:h-9 sm:w-9">
              <CalendarClock className="h-4 w-4" />
            </span>
          </div>
          <div className="tabular-nums mt-2.5 text-xl font-bold tracking-tight sm:mt-3 sm:text-3xl">
            {formatCurrency(recurringMonthlyTotal, false)}
            <span className="text-xs font-medium sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              /m
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] sm:text-xs" style={{ color: 'var(--text-muted)' }}>
            <span className="tabular-nums font-medium text-amber-400">
              {state.monthlyIncome > 0
                ? `${((recurringMonthlyTotal / state.monthlyIncome) * 100).toFixed(0)} %`
                : '0 %'}
            </span>
            <span className="truncate">des revenus</span>
          </div>
        </button>

        {/* Capacité d'épargne / Cashflow */}
        <button
          type="button"
          onClick={() => onNavigate('incomes')}
          className="surface-card surface-card-interactive group rounded-2xl p-4 text-left sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
              Cashflow net
            </span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-400 sm:h-9 sm:w-9">
              <PiggyBank className="h-4 w-4" />
            </span>
          </div>
          <div
            className={`tabular-nums mt-2.5 text-xl font-bold tracking-tight sm:mt-3 sm:text-3xl ${
              savingsCapacity >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {savingsCapacity >= 0 ? '+' : ''}
            {formatCurrency(savingsCapacity, false)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] sm:text-xs">
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${
                savingsRate >= 20
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : savingsRate >= 0
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'bg-rose-500/15 text-rose-400'
              }`}
            >
              {savingsRate >= 0 ? (
                <TrendingUp className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              ) : (
                <ArrowDownRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              )}
              {formatPercent(savingsRate)}
            </span>
            <span className="hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
              sur {formatCurrency(monthIncomeTotal, false)} de revenus
            </span>
          </div>
        </button>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Patrimoine Evolution Chart */}
        <div className="surface-card rounded-2xl p-5 xl:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Évolution du patrimoine</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Progression mensuelle sur les 12 derniers mois
              </p>
            </div>
            <div
              className="flex rounded-xl p-1 text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <button
                type="button"
                onClick={() => setWealthMode('total')}
                className={`rounded-lg px-3 py-1.5 transition-all ${
                  wealthMode === 'total' ? 'bg-emerald-600 text-white shadow-sm' : ''
                }`}
                style={wealthMode !== 'total' ? { color: 'var(--text-secondary)' } : undefined}
              >
                Total
              </button>
              <button
                type="button"
                onClick={() => setWealthMode('stacked')}
                className={`rounded-lg px-3 py-1.5 transition-all ${
                  wealthMode === 'stacked' ? 'bg-indigo-600 text-white shadow-sm' : ''
                }`}
                style={wealthMode !== 'stacked' ? { color: 'var(--text-secondary)' } : undefined}
              >
                Par actifs
              </button>
            </div>
          </div>

          <div className="h-56 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={state.snapshots} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradBourse" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="gradEpargne" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="gradLiquidites" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(v)}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--chart-tooltip-bg)',
                    borderColor: 'var(--border-strong)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.35)',
                  }}
                  formatter={(value) => formatCurrency(Number(value), false)}
                />
                {wealthMode === 'total' ? (
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Patrimoine total"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#gradTotal)"
                    activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
                  />
                ) : (
                  <>
                    <Area
                      type="monotone"
                      dataKey="bourse"
                      name="Bourse / CTO"
                      stackId="1"
                      stroke="#6366f1"
                      fill="url(#gradBourse)"
                    />
                    <Area
                      type="monotone"
                      dataKey="epargne"
                      name="Épargne"
                      stackId="1"
                      stroke="#10b981"
                      fill="url(#gradEpargne)"
                    />
                    <Area
                      type="monotone"
                      dataKey="liquidites"
                      name="Liquidités"
                      stackId="1"
                      stroke="#06b6d4"
                      fill="url(#gradLiquidites)"
                    />
                    <Area
                      type="monotone"
                      dataKey="crypto"
                      name="Crypto"
                      stackId="1"
                      stroke="#f59e0b"
                      fill="#f59e0b"
                      fillOpacity={0.35}
                    />
                  </>
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Expenses Stacked Bar Chart */}
        <div className="surface-card rounded-2xl p-5 xl:col-span-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Dépenses mensuelles</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Obligatoires vs Quotidiennes (6 derniers mois)
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span style={{ color: 'var(--text-secondary)' }}>Fixes</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                <span style={{ color: 'var(--text-secondary)' }}>Quotidiennes</span>
              </span>
            </div>
          </div>

          <div className="h-56 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyBarData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${v}€`}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--chart-tooltip-bg)',
                    borderColor: 'var(--border-strong)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(value) => formatCurrency(Number(value), false)}
                />
                <Bar dataKey="obligatoires" name="Obligatoires" stackId="a" fill="#f59e0b" radius={[0, 0, 6, 6]} />
                <Bar dataKey="quotidiennes" name="Quotidiennes" stackId="a" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Category Donut + Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Category Breakdown */}
        <div className="surface-card rounded-2xl p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Répartition par catégorie</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {formatMonthLabel(currentMonth)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
            >
              Voir les budgets →
            </button>
          </div>

          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {categoryData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--chart-tooltip-bg)',
                      borderColor: 'var(--border-strong)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(value) => formatCurrency(Number(value))}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5">
              {categoryData.slice(0, 6).map((cat) => {
                const pct = monthStats.total > 0 ? (cat.value / monthStats.total) * 100 : 0;
                return (
                  <div key={cat.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate font-medium">{cat.name}</span>
                    </div>
                    <div className="tabular-nums flex items-center gap-2 pl-2">
                      <span className="font-semibold">{formatCurrency(cat.value, false)}</span>
                      <span className="w-10 text-right" style={{ color: 'var(--text-muted)' }}>
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Recent Expenses */}
        <div className="surface-card rounded-2xl p-5 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Dernières dépenses</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Activité récente enregistrée
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
            >
              Tout voir →
            </button>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {recentExpenses.map((exp) => {
              const color = categoryColorMap.get(exp.category) || '#6366f1';
              return (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                      style={{ backgroundColor: `${color}22`, color }}
                    >
                      {exp.category.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{exp.title}</p>
                      <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                        <span>{exp.category}</span>
                        <span>•</span>
                        <span>{formatShortDate(exp.date)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`hidden rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline-block ${
                        exp.kind === 'obligatoire'
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {exp.kind === 'obligatoire' ? 'Obligatoire' : 'Quotidienne'}
                    </span>
                    <span className="tabular-nums text-sm font-bold">
                      -{formatCurrency(exp.amount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
