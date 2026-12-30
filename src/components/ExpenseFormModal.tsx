import { useEffect, useState } from 'react';
import type { Account, BudgetCategory, Expense, ExpenseKind } from '../types/finance';
import { Modal } from './Modal';

interface ExpenseFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: Omit<Expense, 'id'>, editId?: string) => void;
  categories: BudgetCategory[];
  accounts: Account[];
  editingExpense?: Expense | null;
  defaultMonth?: string;
}

export function ExpenseFormModal({
  open,
  onClose,
  onSave,
  categories,
  accounts,
  editingExpense,
  defaultMonth,
}: ExpenseFormModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const initialDate =
    editingExpense?.date ||
    (defaultMonth && defaultMonth !== 'all' ? `${defaultMonth}-15` : today);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(initialDate);
  const [category, setCategory] = useState(categories[0]?.name || 'Courses');
  const [kind, setKind] = useState<ExpenseKind>('quotidienne');
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmount(String(editingExpense.amount));
      setDate(editingExpense.date);
      setCategory(editingExpense.category);
      setKind(editingExpense.kind);
      setAccountId(editingExpense.accountId || accounts[0]?.id || '');
      setNotes(editingExpense.notes || '');
    } else {
      setTitle('');
      setAmount('');
      setDate(
        defaultMonth && defaultMonth !== 'all'
          ? today.startsWith(defaultMonth)
            ? today
            : `${defaultMonth}-15`
          : today
      );
      setCategory(categories[1]?.name || categories[0]?.name || 'Courses');
      setKind('quotidienne');
      setAccountId(accounts[0]?.id || '');
      setNotes('');
    }
  }, [editingExpense, open, categories, accounts, defaultMonth, today]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount.replace(',', '.'));
    if (!title.trim() || Number.isNaN(numericAmount) || numericAmount <= 0) return;

    onSave(
      {
        title: title.trim(),
        amount: Math.round(numericAmount * 100) / 100,
        date,
        category,
        kind,
        accountId,
        notes: notes.trim() || undefined,
      },
      editingExpense?.id
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingExpense ? 'Modifier la dépense' : 'Nouvelle dépense'}
      subtitle="Ajoutez une dépense quotidienne ou obligatoire à votre suivi."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl p-1" style={{ backgroundColor: 'var(--bg-elevated)' }}>
          <button
            type="button"
            onClick={() => setKind('quotidienne')}
            className={`rounded-lg py-2 text-sm font-medium transition-all ${
              kind === 'quotidienne'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'hover:opacity-80'
            }`}
            style={kind !== 'quotidienne' ? { color: 'var(--text-secondary)' } : undefined}
          >
            Quotidienne / Variable
          </button>
          <button
            type="button"
            onClick={() => setKind('obligatoire')}
            className={`rounded-lg py-2 text-sm font-medium transition-all ${
              kind === 'obligatoire'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'hover:opacity-80'
            }`}
            style={kind !== 'obligatoire' ? { color: 'var(--text-secondary)' } : undefined}
          >
            Obligatoire / Fixe
          </button>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Libellé
          </label>
          <input
            type="text"
            required
            placeholder="Ex: Carrefour, Restaurant, Loyer..."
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
              placeholder="0.00"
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
              Catégorie
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Compte débité
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
            >
              {accounts.map((acc) => (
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
            placeholder="Détails supplémentaires..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-field w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2.5 text-sm font-medium transition-colors hover:bg-slate-500/15"
            style={{ color: 'var(--text-secondary)' }}
          >
            Annuler
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 active:scale-[0.98]"
          >
            {editingExpense ? 'Enregistrer' : 'Ajouter la dépense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
