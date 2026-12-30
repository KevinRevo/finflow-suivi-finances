import {
  CalendarClock,
  Check,
  CheckCircle2,
  PauseCircle,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Tags,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  FinanceState,
  RecurringFrequency,
  RecurringItem,
} from '../types/finance';
import {
  formatCurrency,
  getAnnualEquivalent,
  getMonthlyEquivalent,
} from '../utils/format';
import { Modal } from './Modal';

interface MandatoryViewProps {
  state: FinanceState;
  onAddRecurring: (item: Omit<RecurringItem, 'id'>) => void;
  onUpdateRecurring: (id: string, updates: Partial<Omit<RecurringItem, 'id'>>) => void;
  onToggleActive: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
  onOpenCategoryManager: () => void;
  onGenerateRecurring: (month: string) => { addedCount: number; skippedCount: number };
}

export function MandatoryView({
  state,
  onAddRecurring,
  onUpdateRecurring,
  onToggleActive,
  onDeleteRecurring,
  onOpenCategoryManager,
  onGenerateRecurring,
}: MandatoryViewProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [genMessage, setGenMessage] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringItem | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('Mensuel');
  const [category, setCategory] = useState('Appartement');
  const [dayOfMonth, setDayOfMonth] = useState('5');
  const [notes, setNotes] = useState('');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setAmount('');
    setFrequency('Mensuel');
    setCategory(state.categories[0]?.name || 'Appartement');
    setDayOfMonth('5');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (item: RecurringItem) => {
    setEditing(item);
    setName(item.name);
    setAmount(String(item.amount));
    setFrequency(item.frequency);
    setCategory(item.category);
    setDayOfMonth(String(item.dayOfMonth));
    setNotes(item.notes || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amount.replace(',', '.'));
    if (!name.trim() || Number.isNaN(numeric) || numeric <= 0) return;

    const payload = {
      name: name.trim(),
      amount: Math.round(numeric * 100) / 100,
      frequency,
      category,
      active: editing ? editing.active : true,
      dayOfMonth: Math.min(31, Math.max(1, parseInt(dayOfMonth, 10) || 1)),
      notes: notes.trim() || undefined,
    };

    if (editing) {
      onUpdateRecurring(editing.id, payload);
    } else {
      onAddRecurring(payload);
    }
    setModalOpen(false);
  };

  const activeItems = useMemo(() => state.recurring.filter((r) => r.active), [state.recurring]);

  const stats = useMemo(() => {
    const monthly = activeItems.reduce(
      (sum, item) => sum + getMonthlyEquivalent(item.amount, item.frequency),
      0
    );
    const annual = activeItems.reduce(
      (sum, item) => sum + getAnnualEquivalent(item.amount, item.frequency),
      0
    );
    const daily = monthly / 30;
    const incomeShare = state.monthlyIncome > 0 ? (monthly / state.monthlyIncome) * 100 : 0;
    return { monthly, annual, daily, incomeShare };
  }, [activeItems, state.monthlyIncome]);

  const categoryColorMap = useMemo(
    () => new Map(state.categories.map((c) => [c.name, c.color])),
    [state.categories]
  );

  // Bar chart by category (monthly equivalent)
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of activeItems) {
      const m = getMonthlyEquivalent(item.amount, item.frequency);
      map.set(item.category, (map.get(item.category) || 0) + m);
    }
    return Array.from(map.entries())
      .map(([cat, value]) => ({
        category: cat,
        monthly: Math.round(value * 100) / 100,
        color: categoryColorMap.get(cat) || '#f59e0b',
      }))
      .sort((a, b) => b.monthly - a.monthly);
  }, [activeItems, categoryColorMap]);

  const displayedItems = useMemo(() => {
    return state.recurring
      .filter((r) =>
        filterStatus === 'all' ? true : filterStatus === 'active' ? r.active : !r.active
      )
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return (
          getMonthlyEquivalent(b.amount, b.frequency) -
          getMonthlyEquivalent(a.amount, a.frequency)
        );
      });
  }, [state.recurring, filterStatus]);

  return (
    <div className="animate-view space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Dépenses obligatoires & abonnements
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Maîtrisez vos charges fixes incompressibles (loyer, assurances, crédits, abonnements).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const currentMonth = new Date().toISOString().slice(0, 7);
              const { addedCount } = onGenerateRecurring(currentMonth);
              setGenMessage(
                addedCount > 0
                  ? `${addedCount} ajoutée${addedCount > 1 ? 's' : ''} ce mois !`
                  : 'Déjà générées ce mois'
              );
              setTimeout(() => setGenMessage(null), 2600);
            }}
            className="surface-card surface-card-interactive inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold"
          >
            {genMessage ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-400">{genMessage}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-amber-400" />
                <span>Générer ce mois</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenCategoryManager}
            className="surface-card surface-card-interactive inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold"
          >
            <Tags className="h-4 w-4 text-amber-400" />
            Catégories
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition-all hover:bg-amber-400 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Nouvelle charge fixe
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Coût mensuel lissé
            </span>
            <CalendarClock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="tabular-nums mt-2.5 text-2xl font-bold text-amber-400">
            {formatCurrency(stats.monthly)}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {activeItems.length} charges actives
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Coût annuel total
            </span>
            <Repeat className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="tabular-nums mt-2.5 text-2xl font-bold">
            {formatCurrency(stats.annual, false)}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Sur 12 mois glissants
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Part des revenus
          </span>
          <p className="tabular-nums mt-2.5 text-2xl font-bold">
            {stats.incomeShare.toFixed(1).replace('.', ',')} %
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-500/15">
            <div
              className="h-full rounded-full bg-amber-500 transition-all"
              style={{ width: `${Math.min(100, stats.incomeShare)}%` }}
            />
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Coût fixe / jour
          </span>
          <p className="tabular-nums mt-2.5 text-2xl font-bold">
            {formatCurrency(stats.daily)}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Avant dépenses quotidiennes
          </p>
        </div>
      </div>

      {/* Category Breakdown Chart */}
      <div className="surface-card rounded-2xl p-5">
        <div className="mb-4">
          <h2 className="text-base font-bold">Répartition mensuelle des charges obligatoires</h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Les abonnements annuels et trimestriels sont automatiquement lissés au mois
          </p>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={categoryBreakdown}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(v) => `${v}€`}
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="category"
                width={120}
                tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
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
                formatter={(value) => [`${formatCurrency(Number(value))} / mois`, 'Coût lissé']}
              />
              <Bar dataKey="monthly" radius={[0, 8, 8, 0]} barSize={22}>
                {categoryBreakdown.map((entry) => (
                  <Cell key={entry.category} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* List of Mandatory / Recurring Bills */}
      <div className="surface-card overflow-hidden rounded-2xl">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="text-base font-bold">Liste des engagements ({displayedItems.length})</h2>
          <div
            className="flex rounded-xl p-1 text-xs font-medium"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
          >
            {(
              [
                { id: 'all', label: 'Tous' },
                { id: 'active', label: 'Actifs' },
                { id: 'inactive', label: 'Inactifs' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`rounded-lg px-3 py-1.5 transition-all ${
                  filterStatus === tab.id ? 'bg-amber-500 text-slate-950 shadow-sm' : ''
                }`}
                style={filterStatus !== tab.id ? { color: 'var(--text-secondary)' } : undefined}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Card List (< md) */}
        <div className="divide-y md:hidden" style={{ borderColor: 'var(--border-subtle)' }}>
          {displayedItems.map((item) => {
            const monthlyEq = getMonthlyEquivalent(item.amount, item.frequency);
            const color = categoryColorMap.get(item.category) || '#f59e0b';
            return (
              <div
                key={item.id}
                className={`space-y-2.5 p-4 ${!item.active ? 'opacity-55' : ''}`}
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{item.name}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium"
                        style={{ backgroundColor: `${color}1f`, color }}
                      >
                        {item.category}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        • {item.frequency} (le {item.dayOfMonth})
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="tabular-nums text-sm font-bold text-amber-400">
                      {formatCurrency(monthlyEq)}/mois
                    </div>
                    {item.frequency !== 'Mensuel' && (
                      <div className="tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {formatCurrency(item.amount)} ({item.frequency})
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <button
                    type="button"
                    onClick={() => onToggleActive(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      item.active
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-slate-500/15 text-slate-400'
                    }`}
                  >
                    {item.active ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <PauseCircle className="h-3.5 w-3.5" />
                    )}
                    {item.active ? 'Actif' : 'Inactif'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      aria-label={`Modifier ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-500/10"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRecurring(item.id)}
                      aria-label={`Supprimer ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <th className="px-5 py-3.5 font-medium">Statut</th>
                <th className="px-5 py-3.5 font-medium">Nom</th>
                <th className="px-5 py-3.5 font-medium">Catégorie</th>
                <th className="px-5 py-3.5 font-medium">Fréquence</th>
                <th className="px-5 py-3.5 font-medium">Prélèvement</th>
                <th className="px-5 py-3.5 text-right font-medium">Montant</th>
                <th className="px-5 py-3.5 text-right font-medium">Coût / mois</th>
                <th className="px-5 py-3.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {displayedItems.map((item) => {
                const monthlyEq = getMonthlyEquivalent(item.amount, item.frequency);
                const color = categoryColorMap.get(item.category) || '#f59e0b';
                return (
                  <tr
                    key={item.id}
                    className={`transition-colors hover:bg-slate-500/5 ${
                      !item.active ? 'opacity-55' : ''
                    }`}
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => onToggleActive(item.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-all ${
                          item.active
                            ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                            : 'bg-slate-500/15 text-slate-400 hover:bg-slate-500/25'
                        }`}
                      >
                        {item.active ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <PauseCircle className="h-3.5 w-3.5" />
                        )}
                        {item.active ? 'Actif' : 'Inactif'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 font-semibold">
                      <div>{item.name}</div>
                      {item.notes && (
                        <div className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                          {item.notes}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                        style={{ backgroundColor: `${color}1f`, color }}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                        {item.category}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span
                        className="rounded-lg px-2 py-0.5 text-xs font-medium"
                        style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                      >
                        {item.frequency}
                      </span>
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-5 py-3.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      Le {item.dayOfMonth} du mois
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-5 py-3.5 text-right font-medium">
                      {formatCurrency(item.amount)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-5 py-3.5 text-right font-bold text-amber-400">
                      {formatCurrency(monthlyEq)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Modifier ${item.name}`}
                          className="rounded-lg p-1.5 transition-colors hover:bg-slate-500/15"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecurring(item.id)}
                          aria-label={`Supprimer ${item.name}`}
                          className="rounded-lg p-1.5 text-rose-400 transition-colors hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Recurring Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Modifier la charge obligatoire' : 'Nouvelle charge obligatoire'}
        subtitle="Loyer, assurance, crédit, abonnement mensuel ou annuel."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Nom de la charge
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Loyer, Internet, Assurance..."
              value={name}
              onChange={(e) => setName(e.target.value)}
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
                Fréquence
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                <option value="Mensuel">Mensuel</option>
                <option value="Trimestriel">Trimestriel</option>
                <option value="Annuel">Annuel</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Catégorie
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {state.categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Jour de prélèvement (1-31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                className="input-field tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Notes (optionnel)
            </label>
            <input
              type="text"
              placeholder="Infos contrat, date d'échéance..."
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
              className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-sm hover:bg-amber-400"
            >
              {editing ? 'Enregistrer' : 'Ajouter'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
