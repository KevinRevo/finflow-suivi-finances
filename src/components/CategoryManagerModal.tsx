import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BudgetCategory, Expense, RecurringItem } from '../types/finance';
import { formatCurrency } from '../utils/format';
import { Modal } from './Modal';

const COLOR_PALETTE = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#22c55e',
  '#3b82f6',
  '#64748b',
];

interface CategoryManagerModalProps {
  open: boolean;
  onClose: () => void;
  categories: BudgetCategory[];
  expenses: Expense[];
  recurring: RecurringItem[];
  onAddCategory: (cat: { name: string; budget: number; color: string }) => boolean;
  onUpdateCategory: (id: string, updates: { name?: string; budget?: number; color?: string }) => void;
  onDeleteCategory: (id: string) => void;
}

export function CategoryManagerModal({
  open,
  onClose,
  categories,
  expenses,
  recurring,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}: CategoryManagerModalProps) {
  // New category form
  const [newName, setNewName] = useState('');
  const [newBudget, setNewBudget] = useState('');
  const [newColor, setNewColor] = useState(COLOR_PALETTE[0]);
  const [error, setError] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editBudget, setEditBudget] = useState('');
  const [editColor, setEditColor] = useState(COLOR_PALETTE[0]);

  const usageCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of expenses) {
      counts.set(e.category, (counts.get(e.category) || 0) + 1);
    }
    for (const r of recurring) {
      counts.set(r.category, (counts.get(r.category) || 0) + 1);
    }
    return counts;
  }, [expenses, recurring]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const duplicate = categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase());
    if (duplicate) {
      setError('Cette catégorie existe déjà.');
      return;
    }
    const parsedBudget = parseFloat(newBudget.replace(',', '.'));
    onAddCategory({
      name: trimmed,
      budget: Number.isNaN(parsedBudget) ? 0 : parsedBudget,
      color: newColor,
    });
    setNewName('');
    setNewBudget('');
    setNewColor(COLOR_PALETTE[(categories.length + 1) % COLOR_PALETTE.length]);
    setError('');
  };

  const startEdit = (cat: BudgetCategory) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditBudget(String(cat.budget));
    setEditColor(cat.color);
    setError('');
  };

  const saveEdit = (catId: string) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    const duplicate = categories.some(
      (c) => c.id !== catId && c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setError('Une autre catégorie porte déjà ce nom.');
      return;
    }
    const parsedBudget = parseFloat(editBudget.replace(',', '.'));
    onUpdateCategory(catId, {
      name: trimmed,
      budget: Number.isNaN(parsedBudget) ? 0 : parsedBudget,
      color: editColor,
    });
    setEditingId(null);
    setError('');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Gérer les catégories"
      subtitle="Créez, renommez ou personnalisez la couleur et le budget de vos catégories. Les dépenses liées sont renommées automatiquement."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {/* Create New Category Form */}
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border p-4 space-y-3"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Nouvelle catégorie
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              placeholder="Ex: Sport, Investissements, Animaux..."
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (error) setError('');
              }}
              className="input-field rounded-xl px-3.5 py-2.5 text-sm sm:col-span-7"
            />
            <input
              type="number"
              min="0"
              step="1"
              placeholder="Budget €/mois"
              value={newBudget}
              onChange={(e) => setNewBudget(e.target.value)}
              className="input-field tabular-nums rounded-xl px-3.5 py-2.5 text-sm sm:col-span-5"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {COLOR_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewColor(c)}
                  aria-label={`Couleur ${c}`}
                  className={`h-6 w-6 rounded-full transition-transform ${
                    newColor === c ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-900' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
              Créer
            </button>
          </div>

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}
        </form>

        {/* Existing Categories List */}
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {categories.map((cat) => {
            const isEditing = editingId === cat.id;
            const count = usageCountMap.get(cat.name) || 0;

            if (isEditing) {
              return (
                <div
                  key={cat.id}
                  className="rounded-xl border p-3 space-y-2.5"
                  style={{ borderColor: 'var(--accent-indigo)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="input-field rounded-lg px-3 py-2 text-sm font-medium sm:col-span-7"
                      autoFocus
                    />
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="Budget €"
                      value={editBudget}
                      onChange={(e) => setEditBudget(e.target.value)}
                      className="input-field tabular-nums rounded-lg px-3 py-2 text-sm sm:col-span-5"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {COLOR_PALETTE.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setEditColor(c)}
                          aria-label={`Couleur ${c}`}
                          className={`h-5 w-5 rounded-full transition-transform ${
                            editColor === c ? 'scale-110 ring-2 ring-white ring-offset-1 ring-offset-slate-900' : 'opacity-70 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium hover:bg-slate-500/15"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <X className="h-3.5 w-3.5" />
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(cat.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Enregistrer
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors hover:bg-slate-500/5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{cat.name}</div>
                    <div className="tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
                      {cat.budget > 0 ? `Budget : ${formatCurrency(cat.budget, false)}/mois` : 'Sans plafond'} • {count} élément{count > 1 ? 's' : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(cat)}
                    aria-label={`Renommer ${cat.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-slate-500/15"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const msg =
                          count > 0
                            ? `Supprimer « ${cat.name} » ? Les ${count} élément(s) associés seront déplacés vers « Autres ».`
                            : `Supprimer la catégorie « ${cat.name} » ?`;
                        if (window.confirm(msg)) {
                          onDeleteCategory(cat.id);
                        }
                      }}
                      aria-label={`Supprimer ${cat.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-400 transition-colors hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
