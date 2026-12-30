import {
  Check,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tags,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Expense, ExpenseKind, FinanceState } from '../types/finance';
import {
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
} from '../utils/format';

interface ExpensesViewProps {
  state: FinanceState;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  onOpenNewExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onUpdateCategoryBudget: (categoryId: string, budget: number) => void;
  onOpenCategoryManager: () => void;
  onGenerateRecurring: (month: string) => { addedCount: number; skippedCount: number };
}

export function ExpensesView({
  state,
  selectedMonth,
  onSelectMonth,
  onOpenNewExpense,
  onEditExpense,
  onDeleteExpense,
  onUpdateCategoryBudget,
  onOpenCategoryManager,
  onGenerateRecurring,
}: ExpensesViewProps) {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ExpenseKind>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [budgetDraft, setBudgetDraft] = useState('');
  const [genMessage, setGenMessage] = useState<string | null>(null);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const e of state.expenses) {
      set.add(e.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [state.expenses]);

  const monthExpenses = useMemo(() => {
    return state.expenses.filter((e) =>
      selectedMonth === 'all' ? true : e.date.startsWith(selectedMonth)
    );
  }, [state.expenses, selectedMonth]);

  const filteredExpenses = useMemo(() => {
    return monthExpenses
      .filter((e) => (kindFilter === 'all' ? true : e.kind === kindFilter))
      .filter((e) => (categoryFilter === 'all' ? true : e.category === categoryFilter))
      .filter((e) =>
        search.trim()
          ? e.title.toLowerCase().includes(search.toLowerCase()) ||
            e.category.toLowerCase().includes(search.toLowerCase()) ||
            (e.notes && e.notes.toLowerCase().includes(search.toLowerCase()))
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [monthExpenses, kindFilter, categoryFilter, search]);

  const totals = useMemo(() => {
    const total = filteredExpenses.reduce((s, e) => s + e.amount, 0);
    const quotidienne = filteredExpenses
      .filter((e) => e.kind === 'quotidienne')
      .reduce((s, e) => s + e.amount, 0);
    const obligatoire = filteredExpenses
      .filter((e) => e.kind === 'obligatoire')
      .reduce((s, e) => s + e.amount, 0);
    return { total, quotidienne, obligatoire };
  }, [filteredExpenses]);

  // Daily bar chart data (days 1..31 of selected month)
  const dailyChartData = useMemo(() => {
    const targetMonth = selectedMonth === 'all' ? availableMonths[0] || '2026-12' : selectedMonth;
    const [y, m] = targetMonth.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const days = Array.from({ length: daysInMonth }, (_, i) => ({
      day: String(i + 1).padStart(2, '0'),
      quotidiennes: 0,
      obligatoires: 0,
    }));

    for (const exp of state.expenses) {
      if (!exp.date.startsWith(targetMonth)) continue;
      const dayIdx = Number(exp.date.slice(8, 10)) - 1;
      if (dayIdx >= 0 && dayIdx < daysInMonth) {
        if (exp.kind === 'obligatoire') {
          days[dayIdx].obligatoires = Math.round((days[dayIdx].obligatoires + exp.amount) * 100) / 100;
        } else {
          days[dayIdx].quotidiennes = Math.round((days[dayIdx].quotidiennes + exp.amount) * 100) / 100;
        }
      }
    }
    return { targetMonth, days };
  }, [state.expenses, selectedMonth, availableMonths]);

  // Budget progress per category for the selected month
  const budgetCards = useMemo(() => {
    const spentByCategory = new Map<string, number>();
    for (const exp of monthExpenses) {
      spentByCategory.set(exp.category, (spentByCategory.get(exp.category) || 0) + exp.amount);
    }
    return state.categories
      .map((cat) => {
        const spent = spentByCategory.get(cat.name) || 0;
        const pct = cat.budget > 0 ? (spent / cat.budget) * 100 : 0;
        return { ...cat, spent, pct };
      })
      .filter((c) => c.budget > 0 || c.spent > 0)
      .sort((a, b) => b.spent - a.spent);
  }, [state.categories, monthExpenses]);

  const accountNameMap = useMemo(
    () => new Map(state.accounts.map((a) => [a.id, a.name])),
    [state.accounts]
  );

  const categoryColorMap = useMemo(
    () => new Map(state.categories.map((c) => [c.name, c.color])),
    [state.categories]
  );

  return (
    <div className="animate-view space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Dépenses quotidiennes & mensuelles
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Suivez chaque dépense jour par jour et contrôlez vos budgets par catégorie.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMonth}
            onChange={(e) => onSelectMonth(e.target.value)}
            aria-label="Choisir le mois"
            className="input-field rounded-xl px-3.5 py-2.5 text-sm font-medium"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
            <option value="all">Tous les mois</option>
          </select>
          <button
            type="button"
            onClick={() => {
              const target =
                selectedMonth === 'all'
                  ? new Date().toISOString().slice(0, 7)
                  : selectedMonth;
              const { addedCount } = onGenerateRecurring(target);
              setGenMessage(
                addedCount > 0
                  ? `${addedCount} charge${addedCount > 1 ? 's' : ''} générée${addedCount > 1 ? 's' : ''} !`
                  : 'Charges fixes déjà à jour'
              );
              setTimeout(() => setGenMessage(null), 2600);
            }}
            className="surface-card surface-card-interactive inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold"
            title="Générer automatiquement toutes les charges obligatoires mensuelles actives pour ce mois"
          >
            {genMessage ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-400">{genMessage}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-amber-400" />
                <span className="hidden sm:inline">Générer charges fixes</span>
                <span className="sm:hidden">Fixes</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenCategoryManager}
            className="surface-card surface-card-interactive inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold"
          >
            <Tags className="h-4 w-4 text-indigo-400" />
            <span className="hidden sm:inline">Catégories</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewExpense}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Ajouter
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Total filtré
          </p>
          <p className="tabular-nums mt-1.5 text-2xl font-bold">{formatCurrency(totals.total)}</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {filteredExpenses.length} opération{filteredExpenses.length > 1 ? 's' : ''}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Dépenses quotidiennes
          </p>
          <p className="tabular-nums mt-1.5 text-2xl font-bold text-rose-400">
            {formatCurrency(totals.quotidienne)}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {totals.total > 0 ? `${((totals.quotidienne / totals.total) * 100).toFixed(0)} % du total` : '0 %'}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Dépenses obligatoires
          </p>
          <p className="tabular-nums mt-1.5 text-2xl font-bold text-amber-400">
            {formatCurrency(totals.obligatoire)}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {totals.total > 0 ? `${((totals.obligatoire / totals.total) * 100).toFixed(0)} % du total` : '0 %'}
          </p>
        </div>
      </div>

      {/* Daily Expense Chart */}
      <div className="surface-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Rythme quotidien — {formatMonthLabel(dailyChartData.targetMonth)}</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Dépenses jour par jour (obligatoires en ambre, quotidiennes en rose)
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              <span style={{ color: 'var(--text-secondary)' }}>Quotidiennes</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              <span style={{ color: 'var(--text-secondary)' }}>Obligatoires</span>
            </span>
          </div>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyChartData.days} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="day"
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
                labelFormatter={(d) => `Jour ${d}`}
                formatter={(value) => formatCurrency(Number(value))}
              />
              <Bar dataKey="obligatoires" name="Obligatoires" stackId="day" fill="#f59e0b" radius={[0, 0, 3, 3]} />
              <Bar dataKey="quotidiennes" name="Quotidiennes" stackId="day" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Budgets Mensuels Grid */}
      {selectedMonth !== 'all' && (
        <div className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Budgets mensuels par catégorie</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Cliquez sur un plafond pour l&apos;ajuster ou gérez vos catégories
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCategoryManager}
              className="surface-card surface-card-interactive inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              <Tags className="h-3.5 w-3.5 text-indigo-400" />
              Gérer les catégories
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {budgetCards.map((cat) => {
              const over = cat.budget > 0 && cat.spent > cat.budget;
              const warning = cat.budget > 0 && cat.pct >= 80 && !over;
              const barColor = over ? '#f43f5e' : warning ? '#f59e0b' : cat.color;
              const widthPct = cat.budget > 0 ? Math.min(100, cat.pct) : 100;

              return (
                <div
                  key={cat.id}
                  className="rounded-xl border p-3.5 transition-colors"
                  style={{
                    borderColor: over ? 'rgba(244,63,94,0.4)' : 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate text-sm font-semibold">{cat.name}</span>
                    </div>
                    {editingBudgetId === cat.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const val = parseFloat(budgetDraft.replace(',', '.'));
                          if (!Number.isNaN(val) && val >= 0) {
                            onUpdateCategoryBudget(cat.id, val);
                          }
                          setEditingBudgetId(null);
                        }}
                        className="flex items-center gap-1"
                      >
                        <input
                          type="number"
                          value={budgetDraft}
                          onChange={(e) => setBudgetDraft(e.target.value)}
                          className="input-field tabular-nums w-16 rounded-md px-1.5 py-0.5 text-xs"
                          autoFocus
                          onBlur={() => setEditingBudgetId(null)}
                        />
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBudgetId(cat.id);
                          setBudgetDraft(String(cat.budget));
                        }}
                        title="Modifier le budget mensuel"
                        className="tabular-nums text-xs transition-opacity hover:opacity-80"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span className="font-bold" style={{ color: over ? '#f43f5e' : 'var(--text-primary)' }}>
                          {formatCurrency(cat.spent, false)}
                        </span>
                        {cat.budget > 0 && ` / ${formatCurrency(cat.budget, false)}`}
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-500/15">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Bar & Transactions Table */}
      <div className="surface-card overflow-hidden rounded-2xl">
        <div
          className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              placeholder="Rechercher une dépense, une catégorie..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field w-full rounded-xl py-2 pl-9 pr-3.5 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex rounded-xl p-1 text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              {(
                [
                  { id: 'all', label: 'Toutes' },
                  { id: 'quotidienne', label: 'Quotidiennes' },
                  { id: 'obligatoire', label: 'Obligatoires' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setKindFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 transition-all ${
                    kindFilter === tab.id ? 'bg-indigo-600 text-white shadow-sm' : ''
                  }`}
                  style={kindFilter !== tab.id ? { color: 'var(--text-secondary)' } : undefined}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative flex items-center">
              <SlidersHorizontal
                className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                style={{ color: 'var(--text-muted)' }}
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filtrer par catégorie"
                className="input-field rounded-xl py-2 pl-8 pr-3 text-xs font-medium"
              >
                <option value="all">Toutes catégories</option>
                {state.categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Mobile Card List (< md) */}
        <div className="divide-y md:hidden" style={{ borderColor: 'var(--border-subtle)' }}>
          {filteredExpenses.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              Aucune dépense trouvée pour ces filtres.
            </div>
          ) : (
            filteredExpenses.map((exp) => {
              const color = categoryColorMap.get(exp.category) || '#6366f1';
              return (
                <div
                  key={exp.id}
                  className="flex items-start justify-between gap-3 p-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold"
                      style={{ backgroundColor: `${color}22`, color }}
                    >
                      {exp.category.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{exp.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        <span>{formatShortDate(exp.date)}</span>
                        <span>•</span>
                        <span>{exp.category}</span>
                        <span>•</span>
                        <span>{accountNameMap.get(exp.accountId) || '—'}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            exp.kind === 'obligatoire'
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {exp.kind === 'obligatoire' ? 'Obligatoire' : 'Quotidienne'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="tabular-nums text-sm font-bold">
                      -{formatCurrency(exp.amount)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditExpense(exp)}
                        aria-label={`Modifier ${exp.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-500/10"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label={`Supprimer ${exp.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <th className="px-5 py-3.5 font-medium">Date</th>
                <th className="px-5 py-3.5 font-medium">Libellé</th>
                <th className="px-5 py-3.5 font-medium">Catégorie</th>
                <th className="px-5 py-3.5 font-medium">Type</th>
                <th className="px-5 py-3.5 font-medium">Compte</th>
                <th className="px-5 py-3.5 text-right font-medium">Montant</th>
                <th className="px-5 py-3.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                    Aucune dépense trouvée pour ces filtres.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp) => {
                  const color = categoryColorMap.get(exp.category) || '#6366f1';
                  return (
                    <tr
                      key={exp.id}
                      className="transition-colors hover:bg-slate-500/5"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="tabular-nums whitespace-nowrap px-5 py-3.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {formatShortDate(exp.date)}
                      </td>
                      <td className="px-5 py-3.5 font-medium">
                        <div>{exp.title}</div>
                        {exp.notes && (
                          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {exp.notes}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                          style={{ backgroundColor: `${color}1f`, color }}
                        >
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                          {exp.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            exp.kind === 'obligatoire'
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {exp.kind === 'obligatoire' ? 'Obligatoire' : 'Quotidienne'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {accountNameMap.get(exp.accountId) || '—'}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-5 py-3.5 text-right font-bold">
                        -{formatCurrency(exp.amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditExpense(exp)}
                            aria-label={`Modifier ${exp.title}`}
                            className="rounded-lg p-1.5 transition-colors hover:bg-slate-500/15"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteExpense(exp.id)}
                            aria-label={`Supprimer ${exp.title}`}
                            className="rounded-lg p-1.5 text-rose-400 transition-colors hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
