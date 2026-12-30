import {
  Calculator,
  Calendar,
  Link2,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FinanceState, FinancialGoal } from '../types/finance';
import {
  computeWealthBreakdown,
  formatCompactCurrency,
  formatCurrency,
} from '../utils/format';
import { Modal } from './Modal';

interface GoalsViewProps {
  state: FinanceState;
  onAddGoal: (goal: Omit<FinancialGoal, 'id'>) => void;
  onUpdateGoal: (id: string, updates: Partial<Omit<FinancialGoal, 'id'>>) => void;
  onContributeGoal: (id: string, delta: number) => void;
  onDeleteGoal: (id: string) => void;
}

const GOAL_CATEGORIES: FinancialGoal['category'][] = [
  'Épargne',
  'Patrimoine',
  'Voyage',
  'Immobilier',
  'Projet',
];

const GOAL_COLORS: Record<FinancialGoal['category'], string> = {
  Épargne: '#10b981',
  Patrimoine: '#6366f1',
  Voyage: '#06b6d4',
  Immobilier: '#f59e0b',
  Projet: '#ec4899',
};

export function GoalsView({
  state,
  onAddGoal,
  onUpdateGoal,
  onContributeGoal,
  onDeleteGoal,
}: GoalsViewProps) {
  const wealth = useMemo(() => computeWealthBreakdown(state.accounts), [state.accounts]);

  // Compound interest projection simulator states
  const [monthlySaving, setMonthlySaving] = useState(800);
  const [annualReturn, setAnnualReturn] = useState(7);
  const [horizonYears, setHorizonYears] = useState(10);

  // Goal Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialGoal | null>(null);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [category, setCategory] = useState<FinancialGoal['category']>('Épargne');
  const [linkToTotalWealth, setLinkToTotalWealth] = useState(false);

  const projectionData = useMemo(() => {
    const startYear = new Date().getFullYear();
    const monthlyRate = annualReturn / 100 / 12;
    const points: {
      year: string;
      capitalVerse: number;
      interets: number;
      total: number;
    }[] = [];

    let total = wealth.total;
    let contributed = wealth.total;

    points.push({
      year: String(startYear),
      capitalVerse: Math.round(contributed),
      interets: 0,
      total: Math.round(total),
    });

    for (let y = 1; y <= horizonYears; y++) {
      for (let m = 0; m < 12; m++) {
        total = total * (1 + monthlyRate) + monthlySaving;
        contributed += monthlySaving;
      }
      points.push({
        year: String(startYear + y),
        capitalVerse: Math.round(contributed),
        interets: Math.max(0, Math.round(total - contributed)),
        total: Math.round(total),
      });
    }

    return points;
  }, [wealth.total, monthlySaving, annualReturn, horizonYears]);

  const finalProjection = projectionData[projectionData.length - 1];

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setTargetAmount('');
    setCurrentAmount('0');
    setDeadline('');
    setCategory('Épargne');
    setLinkToTotalWealth(false);
    setModalOpen(true);
  };

  const openEdit = (g: FinancialGoal) => {
    setEditing(g);
    setTitle(g.title);
    setTargetAmount(String(g.targetAmount));
    setCurrentAmount(String(g.currentAmount));
    setDeadline(g.deadline || '');
    setCategory(g.category);
    setLinkToTotalWealth(Boolean(g.linkToTotalWealth));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(targetAmount.replace(',', '.'));
    const current = parseFloat(currentAmount.replace(',', '.')) || 0;
    if (!title.trim() || Number.isNaN(target) || target <= 0) return;

    const payload = {
      title: title.trim(),
      targetAmount: Math.round(target * 100) / 100,
      currentAmount: Math.max(0, Math.round(current * 100) / 100),
      deadline: deadline || undefined,
      category,
      color: GOAL_COLORS[category],
      linkToTotalWealth,
    };

    if (editing) {
      onUpdateGoal(editing.id, payload);
    } else {
      onAddGoal(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="animate-view space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Objectifs & Projection
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Suivez vos objectifs financiers et simulez la croissance de votre patrimoine avec les intérêts composés.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Nouvel objectif
        </button>
      </div>

      {/* Financial Goals Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {state.goals.map((goal) => {
          const effectiveCurrent = goal.linkToTotalWealth ? wealth.total : goal.currentAmount;
          const pct = Math.min(100, (effectiveCurrent / goal.targetAmount) * 100);
          const remaining = Math.max(0, goal.targetAmount - effectiveCurrent);

          return (
            <div key={goal.id} className="surface-card rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${goal.color}20`, color: goal.color }}
                  >
                    <Target className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold">{goal.title}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span>{goal.category}</span>
                      {goal.deadline && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(goal.deadline).toLocaleDateString('fr-FR', {
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </>
                      )}
                      {goal.linkToTotalWealth && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-400">
                          <Link2 className="h-2.5 w-2.5" /> Lié au patrimoine
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(goal)}
                    aria-label={`Modifier ${goal.title}`}
                    className="rounded-lg p-1.5 hover:bg-slate-500/15"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(goal.id)}
                    aria-label={`Supprimer ${goal.title}`}
                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-baseline justify-between gap-2">
                <div className="tabular-nums text-2xl font-bold">
                  {formatCurrency(effectiveCurrent, false)}
                  <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
                    {' '}
                    / {formatCurrency(goal.targetAmount, false)}
                  </span>
                </div>
                <span className="tabular-nums text-sm font-bold" style={{ color: goal.color }}>
                  {pct.toFixed(0)} %
                </span>
              </div>

              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-500/15">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: goal.color }}
                />
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {remaining > 0
                    ? `Reste ${formatCurrency(remaining, false)} à atteindre`
                    : 'Objectif atteint !'}
                </span>

                {!goal.linkToTotalWealth && (
                  <div className="flex items-center gap-1.5">
                    {[100, 500].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => onContributeGoal(goal.id, amt)}
                        className="tabular-nums rounded-lg border px-2.5 py-1 font-semibold transition-colors hover:bg-emerald-500/15 hover:text-emerald-400"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                      >
                        +{amt} €
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compound Interest Projection Simulator */}
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Calculator className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">Simulateur de projection de patrimoine</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Basé sur votre patrimoine actuel ({formatCurrency(wealth.total, false)}) + épargne mensuelle et intérêts composés
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-400">
            <Sparkles className="h-3.5 w-3.5" />
            Horizon {horizonYears} ans
          </span>
        </div>

        {/* Sliders */}
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div
            className="rounded-xl border p-4"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
          >
            <div className="flex items-center justify-between text-xs font-medium">
              <span style={{ color: 'var(--text-secondary)' }}>Épargne mensuelle</span>
              <span className="tabular-nums text-sm font-bold text-emerald-400">
                {formatCurrency(monthlySaving, false)}/mois
              </span>
            </div>
            <input
              type="range"
              min={100}
              max={4000}
              step={50}
              value={monthlySaving}
              onChange={(e) => setMonthlySaving(Number(e.target.value))}
              className="mt-3 w-full accent-emerald-500"
            />
          </div>

          <div
            className="rounded-xl border p-4"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
          >
            <div className="flex items-center justify-between text-xs font-medium">
              <span style={{ color: 'var(--text-secondary)' }}>Rendement annuel moyen</span>
              <span className="tabular-nums text-sm font-bold text-indigo-400">
                {annualReturn} % / an
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={0.5}
              value={annualReturn}
              onChange={(e) => setAnnualReturn(Number(e.target.value))}
              className="mt-3 w-full accent-indigo-500"
            />
          </div>

          <div
            className="rounded-xl border p-4"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
          >
            <div className="flex items-center justify-between text-xs font-medium">
              <span style={{ color: 'var(--text-secondary)' }}>Horizon de placement</span>
              <span className="tabular-nums text-sm font-bold text-cyan-400">
                {horizonYears} ans ({new Date().getFullYear() + horizonYears})
              </span>
            </div>
            <input
              type="range"
              min={3}
              max={30}
              step={1}
              value={horizonYears}
              onChange={(e) => setHorizonYears(Number(e.target.value))}
              className="mt-3 w-full accent-cyan-500"
            />
          </div>
        </div>

        {/* Result KPI strip */}
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Patrimoine projeté ({finalProjection.year})
            </div>
            <div className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-400">
              {formatCurrency(finalProjection.total, false)}
            </div>
          </div>
          <div className="rounded-xl border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Total capital versé
            </div>
            <div className="tabular-nums mt-1 text-2xl font-bold">
              {formatCurrency(finalProjection.capitalVerse, false)}
            </div>
          </div>
          <div className="rounded-xl border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Gains d&apos;intérêts composés
            </div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-indigo-400">
              +{formatCurrency(finalProjection.interets, false)}
            </div>
          </div>
        </div>

        {/* Projection Area Chart */}
        <div className="h-64 w-full sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={projectionData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="projCap" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.04} />
                </linearGradient>
                <linearGradient id="projInt" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0.08} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="year"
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
                }}
                formatter={(value) => formatCurrency(Number(value), false)}
              />
              <Area
                type="monotone"
                dataKey="capitalVerse"
                name="Capital versé"
                stackId="1"
                stroke="#06b6d4"
                strokeWidth={2}
                fill="url(#projCap)"
              />
              <Area
                type="monotone"
                dataKey="interets"
                name="Intérêts composés"
                stackId="1"
                stroke="#6366f1"
                strokeWidth={2}
                fill="url(#projInt)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Add / Edit Goal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Modifier l’objectif' : 'Nouvel objectif financier'}
        subtitle="Définissez un cap clair pour suivre votre progression."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Nom de l&apos;objectif
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Fonds d'urgence, Cap 100 k€, Voyage..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Montant cible (€)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="input-field tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Montant actuel (€)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                disabled={linkToTotalWealth}
                value={linkToTotalWealth ? Math.round(wealth.total) : currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
                className="input-field tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm disabled:opacity-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Catégorie
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FinancialGoal['category'])}
                className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Échéance (optionnel)
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            <input
              type="checkbox"
              checked={linkToTotalWealth}
              onChange={(e) => setLinkToTotalWealth(e.target.checked)}
              className="h-4 w-4 accent-indigo-600"
            />
            <span>Synchroniser automatiquement la progression avec mon patrimoine total</span>
          </label>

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
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
            >
              {editing ? 'Enregistrer' : 'Créer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
