import {
  ArrowUpRight,
  Camera,
  Check,
  Landmark,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Account, AccountType, FinanceState } from '../types/finance';
import {
  computeWealthBreakdown,
  formatCompactCurrency,
  formatCurrency,
  formatPercent,
} from '../utils/format';
import { Modal } from './Modal';

interface PatrimoineViewProps {
  state: FinanceState;
  onAddAccount: (account: Omit<Account, 'id' | 'updatedAt'>) => void;
  onUpdateAccount: (id: string, updates: Partial<Omit<Account, 'id'>>) => void;
  onDeleteAccount: (id: string) => void;
  onRecordSnapshot: (month: string) => void;
}

const ACCOUNT_TYPES: AccountType[] = [
  'Compte courant',
  'Épargne',
  'Bourse / CTO',
  'PEA',
  'Crypto',
  'Immobilier',
  'Autres',
];

const TYPE_COLORS: Record<AccountType, string> = {
  'Compte courant': '#06b6d4',
  Épargne: '#10b981',
  'Bourse / CTO': '#6366f1',
  PEA: '#8b5cf6',
  Crypto: '#f59e0b',
  Immobilier: '#ec4899',
  Autres: '#64748b',
};

export function PatrimoineView({
  state,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
  onRecordSnapshot,
}: PatrimoineViewProps) {
  const [chartMode, setChartMode] = useState<'total' | 'stacked'>('total');
  const [snapshotSaved, setSnapshotSaved] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineBalance, setInlineBalance] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('Épargne');
  const [balance, setBalance] = useState('');
  const [institution, setInstitution] = useState('');

  const breakdown = useMemo(() => computeWealthBreakdown(state.accounts), [state.accounts]);

  const growth = useMemo(() => {
    if (state.snapshots.length === 0) return { diff: 0, pct: 0, monthDiff: 0 };
    const first = state.snapshots[0].total;
    const prev = state.snapshots.length >= 2 ? state.snapshots[state.snapshots.length - 2].total : first;
    const diff = breakdown.total - first;
    const pct = first > 0 ? (diff / first) * 100 : 0;
    const monthDiff = breakdown.total - prev;
    return { diff, pct, monthDiff };
  }, [state.snapshots, breakdown.total]);

  const allocationData = useMemo(() => {
    const items = [
      { name: 'Bourse / CTO & PEA', value: breakdown.bourse, color: '#6366f1' },
      { name: 'Épargne sécurisée', value: breakdown.epargne, color: '#10b981' },
      { name: 'Liquidités courantes', value: breakdown.liquidites, color: '#06b6d4' },
      { name: 'Crypto', value: breakdown.crypto, color: '#f59e0b' },
      { name: 'Autres actifs', value: breakdown.autres, color: '#ec4899' },
    ];
    return items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  }, [breakdown]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setType('Épargne');
    setBalance('');
    setInstitution('');
    setModalOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setBalance(String(acc.balance));
    setInstitution(acc.institution);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(balance.replace(',', '.'));
    if (!name.trim() || Number.isNaN(numeric)) return;

    const payload = {
      name: name.trim(),
      type,
      balance: Math.round(numeric * 100) / 100,
      institution: institution.trim() || 'Banque',
      color: TYPE_COLORS[type],
    };

    if (editing) {
      onUpdateAccount(editing.id, payload);
    } else {
      onAddAccount(payload);
    }
    setModalOpen(false);
  };

  const handleSaveSnapshot = () => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    onRecordSnapshot(currentMonth);
    setSnapshotSaved(true);
    setTimeout(() => setSnapshotSaved(false), 2400);
  };

  return (
    <div className="animate-view space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Patrimoine & évolution
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Suivez la valeur de vos comptes, investissements et la courbe de votre patrimoine net.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSaveSnapshot}
            className="surface-card surface-card-interactive inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            {snapshotSaved ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-400">Point mensuel enregistré !</span>
              </>
            ) : (
              <>
                <Camera className="h-4 w-4 text-emerald-400" />
                <span>Enregistrer le point du mois</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-emerald-500 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Ajouter un compte
          </button>
        </div>
      </div>

      {/* Hero Wealth Banner */}
      <div className="surface-card relative overflow-hidden rounded-2xl p-6">
        <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <Landmark className="h-4 w-4" />
              Patrimoine net consolidé
            </div>
            <div className="tabular-nums mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">
              {formatCurrency(breakdown.total)}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-400">
                <ArrowUpRight className="h-3.5 w-3.5" />
                {formatPercent(growth.pct, true)} ({growth.diff >= 0 ? '+' : ''}
                {formatCurrency(growth.diff, false)} sur 12 mois)
              </span>
              <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                Dernier mois :{' '}
                <strong className={growth.monthDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {growth.monthDiff >= 0 ? '+' : ''}
                  {formatCurrency(growth.monthDiff, false)}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Bourse / CTO', value: breakdown.bourse, color: '#6366f1' },
              { label: 'Épargne', value: breakdown.epargne, color: '#10b981' },
              { label: 'Liquidités', value: breakdown.liquidites, color: '#06b6d4' },
              { label: 'Crypto', value: breakdown.crypto, color: '#f59e0b' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border px-3.5 py-2.5"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.label}
                </div>
                <div className="tabular-nums mt-1 text-base font-bold">
                  {formatCurrency(item.value, false)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Evolution Area Chart */}
        <div className="surface-card rounded-2xl p-5 xl:col-span-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Courbe d&apos;évolution patrimoniale</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Mettez à jour vos soldes puis cliquez sur « Enregistrer le point du mois » pour enrichir l&apos;historique
              </p>
            </div>
            <div
              className="flex rounded-xl p-1 text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <button
                type="button"
                onClick={() => setChartMode('total')}
                className={`rounded-lg px-3 py-1.5 transition-all ${
                  chartMode === 'total' ? 'bg-emerald-600 text-white shadow-sm' : ''
                }`}
                style={chartMode !== 'total' ? { color: 'var(--text-secondary)' } : undefined}
              >
                Courbe totale
              </button>
              <button
                type="button"
                onClick={() => setChartMode('stacked')}
                className={`rounded-lg px-3 py-1.5 transition-all ${
                  chartMode === 'stacked' ? 'bg-indigo-600 text-white shadow-sm' : ''
                }`}
                style={chartMode !== 'stacked' ? { color: 'var(--text-secondary)' } : undefined}
              >
                Empilé par classe
              </button>
            </div>
          </div>

          <div className="h-56 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={state.snapshots} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="patrimoineTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.38} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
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
                  }}
                  formatter={(value) => formatCurrency(Number(value), false)}
                />
                {chartMode === 'total' ? (
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Patrimoine total"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#patrimoineTotal)"
                    activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                  />
                ) : (
                  <>
                    <Area type="monotone" dataKey="bourse" name="Bourse / CTO" stackId="1" stroke="#6366f1" fill="#6366f1" fillOpacity={0.4} />
                    <Area type="monotone" dataKey="epargne" name="Épargne" stackId="1" stroke="#10b981" fill="#10b981" fillOpacity={0.4} />
                    <Area type="monotone" dataKey="liquidites" name="Liquidités" stackId="1" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.4} />
                    <Area type="monotone" dataKey="crypto" name="Crypto" stackId="1" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.4} />
                    <Area type="monotone" dataKey="autres" name="Autres" stackId="1" stroke="#ec4899" fill="#ec4899" fillOpacity={0.4} />
                  </>
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Allocation Donut */}
        <div className="surface-card rounded-2xl p-5 xl:col-span-4">
          <h2 className="text-base font-bold">Allocation d&apos;actifs</h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Répartition actuelle de votre patrimoine
          </p>

          <div className="my-3 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={allocationData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={78}
                  paddingAngle={3}
                  stroke="none"
                >
                  {allocationData.map((entry) => (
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
                  formatter={(value) => formatCurrency(Number(value), false)}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2.5">
            {allocationData.map((item) => {
              const pct = breakdown.total > 0 ? (item.value / breakdown.total) * 100 : 0;
              return (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </span>
                    <span className="tabular-nums font-semibold">
                      {pct.toFixed(1).replace('.', ',')} %
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-500/15">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Accounts Grid */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Mes comptes & actifs ({state.accounts.length})</h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Cliquez sur un solde pour le mettre à jour instantanément
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.accounts.map((acc) => {
            const share = breakdown.total > 0 ? (acc.balance / breakdown.total) * 100 : 0;
            return (
              <div key={acc.id} className="surface-card surface-card-interactive rounded-2xl p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${acc.color}20`, color: acc.color }}
                    >
                      <Wallet className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold">{acc.name}</h3>
                      <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                        {acc.institution} • {acc.type}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(acc)}
                      aria-label={`Modifier ${acc.name}`}
                      className="rounded-lg p-1.5 transition-colors hover:bg-slate-500/15"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAccount(acc.id)}
                      aria-label={`Supprimer ${acc.name}`}
                      className="rounded-lg p-1.5 text-rose-400 transition-colors hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between">
                  {inlineEditId === acc.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = parseFloat(inlineBalance.replace(',', '.'));
                        if (!Number.isNaN(val)) {
                          onUpdateAccount(acc.id, { balance: Math.round(val * 100) / 100 });
                        }
                        setInlineEditId(null);
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="number"
                        step="0.01"
                        value={inlineBalance}
                        onChange={(e) => setInlineBalance(e.target.value)}
                        className="input-field tabular-nums w-32 rounded-lg px-2.5 py-1.5 text-base font-bold"
                        autoFocus
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        OK
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setInlineEditId(acc.id);
                        setInlineBalance(String(acc.balance));
                      }}
                      title="Cliquer pour mettre à jour le solde"
                      className="tabular-nums text-left text-2xl font-bold tracking-tight transition-opacity hover:opacity-80"
                    >
                      {formatCurrency(acc.balance)}
                    </button>
                  )}
                  <span
                    className="tabular-nums rounded-full px-2 py-0.5 text-xs font-medium"
                    style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                  >
                    {share.toFixed(1).replace('.', ',')} %
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add / Edit Account Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Modifier le compte / actif' : 'Ajouter un compte ou actif'}
        subtitle="Compte bancaire, livret, PEA, CTO, crypto ou immobilier."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Nom du compte
            </label>
            <input
              type="text"
              required
              placeholder="Ex: PEA BoursoBank, Livret A, CTO..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Type d&apos;actif
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as AccountType)}
                className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Solde actuel (€)
              </label>
              <input
                type="number"
                step="0.01"
                required
                placeholder="0.00"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="input-field tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Établissement / Plateforme
            </label>
            <input
              type="text"
              placeholder="Ex: LCL, Interactive Brokers, Revolut..."
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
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
