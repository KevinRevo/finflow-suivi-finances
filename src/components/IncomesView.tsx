import {
  ArrowDownRight,
  ArrowUpRight,
  Pencil,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FinanceState, Income, IncomeSource } from '../types/finance';
import {
  formatCurrency,
  formatMonthLabel,
  formatPercent,
  formatShortDate,
  formatShortMonth,
} from '../utils/format';
import { Modal } from './Modal';

interface IncomesViewProps {
  state: FinanceState;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  onAddIncome: (income: Omit<Income, 'id'>) => void;
  onUpdateIncome: (id: string, updates: Partial<Omit<Income, 'id'>>) => void;
  onDeleteIncome: (id: string) => void;
}

const INCOME_SOURCES: IncomeSource[] = [
  'Salaire',
  'Prime',
  'Dividendes',
  'Business',
  'Remboursement',
  'Autres',
];

const SOURCE_COLORS: Record<IncomeSource, string> = {
  Salaire: '#10b981',
  Prime: '#6366f1',
  Dividendes: '#06b6d4',
  Business: '#f59e0b',
  Remboursement: '#ec4899',
  Autres: '#64748b',
};

export function IncomesView({
  state,
  selectedMonth,
  onSelectMonth,
  onAddIncome,
  onUpdateIncome,
  onDeleteIncome,
}: IncomesViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Income | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [source, setSource] = useState<IncomeSource>('Salaire');
  const [accountId, setAccountId] = useState(state.accounts[0]?.id || '');
  const [notes, setNotes] = useState('');

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const i of state.incomes) set.add(i.date.slice(0, 7));
    for (const e of state.expenses) set.add(e.date.slice(0, 7));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [state.incomes, state.expenses]);

  const monthIncomes = useMemo(() => {
    return state.incomes
      .filter((i) => (selectedMonth === 'all' ? true : i.date.startsWith(selectedMonth)))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.incomes, selectedMonth]);

  const monthExpensesTotal = useMemo(() => {
    return state.expenses
      .filter((e) => (selectedMonth === 'all' ? true : e.date.startsWith(selectedMonth)))
      .reduce((sum, e) => sum + e.amount, 0);
  }, [state.expenses, selectedMonth]);

  const monthIncomesTotal = useMemo(
    () => monthIncomes.reduce((sum, i) => sum + i.amount, 0),
    [monthIncomes]
  );

  const netCashflow = monthIncomesTotal - monthExpensesTotal;
  const savingsRate = monthIncomesTotal > 0 ? (netCashflow / monthIncomesTotal) * 100 : 0;

  // Cashflow chart (last 6 months: Revenus vs Dépenses vs Cashflow net)
  const cashflowChartData = useMemo(() => {
    const months = [...availableMonths].slice(0, 6).reverse();
    return months.map((m) => {
      const rev = state.incomes
        .filter((i) => i.date.startsWith(m))
        .reduce((s, i) => s + i.amount, 0);
      const dep = state.expenses
        .filter((e) => e.date.startsWith(m))
        .reduce((s, e) => s + e.amount, 0);
      return {
        month: m,
        label: formatShortMonth(m),
        revenus: Math.round(rev),
        depenses: Math.round(dep),
        cashflow: Math.round(rev - dep),
      };
    });
  }, [availableMonths, state.incomes, state.expenses]);

  const accountNameMap = useMemo(
    () => new Map(state.accounts.map((a) => [a.id, a.name])),
    [state.accounts]
  );

  const openCreate = () => {
    const today = new Date().toISOString().slice(0, 10);
    setEditing(null);
    setTitle('');
    setAmount('');
    setDate(
      selectedMonth !== 'all'
        ? today.startsWith(selectedMonth)
          ? today
          : `${selectedMonth}-01`
        : today
    );
    setSource('Salaire');
    setAccountId(state.accounts[0]?.id || '');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (item: Income) => {
    setEditing(item);
    setTitle(item.title);
    setAmount(String(item.amount));
    setDate(item.date);
    setSource(item.source);
    setAccountId(item.accountId || state.accounts[0]?.id || '');
    setNotes(item.notes || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amount.replace(',', '.'));
    if (!title.trim() || Number.isNaN(numeric) || numeric <= 0) return;

    const payload = {
      title: title.trim(),
      amount: Math.round(numeric * 100) / 100,
      date,
      source,
      accountId,
      notes: notes.trim() || undefined,
    };

    if (editing) {
      onUpdateIncome(editing.id, payload);
    } else {
      onAddIncome(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="animate-view space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Revenus & Cashflow net
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Enregistrez toutes vos sources de revenus et comparez-les à vos dépenses mois par mois.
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
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-emerald-500 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Ajouter un revenu
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <span className="text-[11px] font-medium uppercase tracking-wider sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
            Revenus
          </span>
          <div className="tabular-nums mt-2 text-xl font-bold text-emerald-400 sm:text-3xl">
            +{formatCurrency(monthIncomesTotal, false)}
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {monthIncomes.length} entrée{monthIncomes.length > 1 ? 's' : ''}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <span className="text-[11px] font-medium uppercase tracking-wider sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
            Dépenses
          </span>
          <div className="tabular-nums mt-2 text-xl font-bold text-rose-400 sm:text-3xl">
            -{formatCurrency(monthExpensesTotal, false)}
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Toutes catégories
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <span className="text-[11px] font-medium uppercase tracking-wider sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
            Cashflow net
          </span>
          <div
            className={`tabular-nums mt-2 text-xl font-bold sm:text-3xl ${
              netCashflow >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {netCashflow >= 0 ? '+' : ''}
            {formatCurrency(netCashflow, false)}
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Reste épargnable
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <span className="text-[11px] font-medium uppercase tracking-wider sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
            Taux d&apos;épargne
          </span>
          <div className="tabular-nums mt-2 text-xl font-bold sm:text-3xl">
            {formatPercent(savingsRate)}
          </div>
          <div className="mt-1 inline-flex items-center gap-1 text-xs">
            {savingsRate >= 20 ? (
              <span className="inline-flex items-center gap-0.5 text-emerald-400">
                <ArrowUpRight className="h-3.5 w-3.5" /> Excellent rythme
              </span>
            ) : savingsRate >= 0 ? (
              <span className="inline-flex items-center gap-0.5 text-amber-400">
                <TrendingUp className="h-3.5 w-3.5" /> Positif
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-rose-400">
                <ArrowDownRight className="h-3.5 w-3.5" /> Déficitaire
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Revenus vs Dépenses + Cashflow Net Chart */}
      <div className="surface-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Revenus vs Dépenses & Cashflow net</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Comparaison mensuelle sur les 6 derniers mois
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span style={{ color: 'var(--text-secondary)' }}>Revenus</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              <span style={{ color: 'var(--text-secondary)' }}>Dépenses</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
              <span style={{ color: 'var(--text-secondary)' }}>Cashflow net</span>
            </span>
          </div>
        </div>

        <div className="h-64 w-full sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={cashflowChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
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
              <Bar dataKey="revenus" name="Revenus" fill="#10b981" radius={[6, 6, 0, 0]} barSize={22} />
              <Bar dataKey="depenses" name="Dépenses" fill="#f43f5e" radius={[6, 6, 0, 0]} barSize={22} />
              <Line
                type="monotone"
                dataKey="cashflow"
                name="Cashflow net"
                stroke="#6366f1"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#6366f1' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Incomes List (Mobile Cards + Desktop Table) */}
      <div className="surface-card overflow-hidden rounded-2xl">
        <div
          className="flex items-center justify-between border-b p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="text-base font-bold">Historique des revenus ({monthIncomes.length})</h2>
        </div>

        {/* Mobile Cards */}
        <div className="divide-y md:hidden" style={{ borderColor: 'var(--border-subtle)' }}>
          {monthIncomes.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              Aucun revenu enregistré pour cette période.
            </div>
          ) : (
            monthIncomes.map((inc) => {
              const color = SOURCE_COLORS[inc.source];
              return (
                <div key={inc.id} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{inc.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                      <span
                        className="rounded-full px-2 py-0.5 font-medium"
                        style={{ backgroundColor: `${color}1f`, color }}
                      >
                        {inc.source}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        • {formatShortDate(inc.date)} • {accountNameMap.get(inc.accountId) || '—'}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="tabular-nums text-sm font-bold text-emerald-400">
                      +{formatCurrency(inc.amount)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(inc)}
                        aria-label={`Modifier ${inc.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-500/10"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteIncome(inc.id)}
                        aria-label={`Supprimer ${inc.title}`}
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

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <th className="px-5 py-3.5 font-medium">Date</th>
                <th className="px-5 py-3.5 font-medium">Libellé</th>
                <th className="px-5 py-3.5 font-medium">Source</th>
                <th className="px-5 py-3.5 font-medium">Compte crédité</th>
                <th className="px-5 py-3.5 text-right font-medium">Montant</th>
                <th className="px-5 py-3.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {monthIncomes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                    Aucun revenu enregistré pour cette période.
                  </td>
                </tr>
              ) : (
                monthIncomes.map((inc) => {
                  const color = SOURCE_COLORS[inc.source];
                  return (
                    <tr key={inc.id} className="transition-colors hover:bg-slate-500/5">
                      <td className="tabular-nums whitespace-nowrap px-5 py-3.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {formatShortDate(inc.date)}
                      </td>
                      <td className="px-5 py-3.5 font-semibold">
                        <div>{inc.title}</div>
                        {inc.notes && (
                          <div className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                            {inc.notes}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                          style={{ backgroundColor: `${color}1f`, color }}
                        >
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                          {inc.source}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {accountNameMap.get(inc.accountId) || '—'}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-5 py-3.5 text-right font-bold text-emerald-400">
                        +{formatCurrency(inc.amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(inc)}
                            aria-label={`Modifier ${inc.title}`}
                            className="rounded-lg p-1.5 hover:bg-slate-500/15"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteIncome(inc.id)}
                            aria-label={`Supprimer ${inc.title}`}
                            className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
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

      {/* Add / Edit Income Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Modifier le revenu' : 'Nouveau revenu'}
        subtitle="Salaire, prime, dividendes, activité secondaire ou remboursement."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Libellé
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Salaire, Dividendes IBKR, Prime..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Montant (€)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input-field tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Source
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as IncomeSource)}
                className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {INCOME_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Compte crédité
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {state.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Notes (optionnel)
            </label>
            <input
              type="text"
              placeholder="Précisions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl px-4 py-2.5 text-sm font-medium hover:bg-slate-500/15"
              style={{ color: 'var(--text-secondary)' }}
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500"
            >
              {editing ? 'Enregistrer' : 'Ajouter'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
