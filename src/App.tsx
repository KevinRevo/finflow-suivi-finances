import {
  CalendarClock,
  Cloud,
  CloudOff,
  Download,
  Landmark,
  LayoutDashboard,
  Moon,
  Plus,
  Receipt,
  RotateCcw,
  Settings2,
  Sun,
  Tags,
  Target,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { CloudSyncModal } from './components/CloudSyncModal';
import { DashboardView } from './components/DashboardView';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ExpensesView } from './components/ExpensesView';
import { GoalsView } from './components/GoalsView';
import { IncomesView } from './components/IncomesView';
import { MandatoryView } from './components/MandatoryView';
import { Modal } from './components/Modal';
import { PatrimoineView } from './components/PatrimoineView';
import { useFinanceStore } from './hooks/useFinanceStore';
import type { Expense, NavTab } from './types/finance';
import { computeWealthBreakdown, formatCompactCurrency } from './utils/format';

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Tableau de bord', shortLabel: 'Accueil', icon: LayoutDashboard },
  { id: 'expenses', label: 'Dépenses & Budgets', shortLabel: 'Dépenses', icon: Receipt },
  { id: 'incomes', label: 'Revenus & Cashflow', shortLabel: 'Revenus', icon: TrendingUp },
  { id: 'mandatory', label: 'Charges obligatoires', shortLabel: 'Fixes', icon: CalendarClock },
  { id: 'patrimoine', label: 'Patrimoine', shortLabel: 'Patrimoine', icon: Landmark },
  { id: 'goals', label: 'Objectifs & Projection', shortLabel: 'Objectifs', icon: Target },
];

const MOBILE_BOTTOM_LEFT: NavTab[] = ['dashboard', 'expenses'];
const MOBILE_BOTTOM_RIGHT: NavTab[] = ['patrimoine', 'goals'];

export function App() {
  const {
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
  } = useFinanceStore();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('finflow_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const latestMonth = useMemo(() => {
    const months = state.expenses.map((e) => e.date.slice(0, 7)).sort();
    return months[months.length - 1] || new Date().toISOString().slice(0, 7);
  }, [state.expenses]);

  const [selectedMonth, setSelectedMonth] = useState<string>(latestMonth);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('finflow_theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#090d16' : '#f4f6fb');
    }
  }, [theme]);

  const wealth = useMemo(() => computeWealthBreakdown(state.accounts), [state.accounts]);

  const handleOpenNewExpense = () => {
    setEditingExpense(null);
    setExpenseModalOpen(true);
  };

  const handleEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseModalOpen(true);
  };

  const handleSaveExpense = (data: Omit<Expense, 'id'>, editId?: string) => {
    if (editId) {
      updateExpense(editId, data);
    } else {
      addExpense(data);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const ok = importData(reader.result);
        if (!ok) {
          window.alert('Fichier JSON invalide.');
        } else {
          setMobileToolsOpen(false);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const isSynced = cloud.status === 'synced';

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop Sidebar */}
      <aside
        className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r p-5 lg:flex"
        style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          {/* Brand */}
          <div className="mb-7 flex items-center gap-3 px-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-emerald-500 text-white shadow-md">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-lg font-extrabold leading-tight tracking-tight">
                FinFlow
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Finances & Patrimoine
              </div>
            </div>
          </div>

          {/* Quick Action */}
          <button
            type="button"
            onClick={handleOpenNewExpense}
            className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Nouvelle dépense
          </button>

          {/* Navigation */}
          <nav className="space-y-1" aria-label="Navigation principale">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    active ? 'bg-indigo-500/12 font-semibold text-indigo-400' : 'hover:bg-slate-500/10'
                  }`}
                  style={!active ? { color: 'var(--text-secondary)' } : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Summary & Cloud Sync & Tools */}
        <div className="space-y-2.5">
          {/* Cloud Sync Button */}
          <button
            type="button"
            onClick={() => setCloudModalOpen(true)}
            className="flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors hover:bg-slate-500/10"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
          >
            <span className="flex items-center gap-2">
              {isSynced ? (
                <Cloud className="h-4 w-4 text-emerald-400" />
              ) : (
                <CloudOff className="h-4 w-4 text-indigo-400" />
              )}
              <span>{isSynced ? 'Synchro Cloud active' : 'Synchro PC ↔ Mobile'}</span>
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                isSynced ? 'bg-emerald-400' : 'bg-slate-500'
              }`}
            />
          </button>

          <div
            className="rounded-xl border p-3.5"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
          >
            <div className="text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Patrimoine net
            </div>
            <div className="tabular-nums mt-1 text-lg font-bold text-emerald-400">
              {formatCompactCurrency(wealth.total)}
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title="Changer de thème"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium transition-colors hover:bg-slate-500/10"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {theme === 'dark' ? 'Clair' : 'Sombre'}
            </button>

            <button
              type="button"
              onClick={exportData}
              title="Exporter une sauvegarde JSON"
              aria-label="Exporter JSON"
              className="rounded-xl border p-2 transition-colors hover:bg-slate-500/10"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <Download className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Importer une sauvegarde JSON"
              aria-label="Importer JSON"
              className="rounded-xl border p-2 transition-colors hover:bg-slate-500/10"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <Upload className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.confirm('Réinitialiser toutes les données aux valeurs initiales ?')) {
                  resetData();
                }
              }}
              title="Réinitialiser les données"
              aria-label="Réinitialiser"
              className="rounded-xl border p-2 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header
          className="safe-top sticky top-0 z-20 border-b backdrop-blur-lg lg:hidden"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-sidebar) 88%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between px-4 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-white shadow-sm">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <div className="font-display text-base font-extrabold leading-none">FinFlow</div>
                <div className="tabular-nums mt-0.5 text-[11px] font-semibold text-emerald-400">
                  {formatCompactCurrency(wealth.total)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCloudModalOpen(true)}
                aria-label="Synchro Cloud"
                className="flex h-10 w-10 items-center justify-center rounded-xl border transition-colors active:scale-95"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {isSynced ? (
                  <Cloud className="h-4 w-4 text-emerald-400" />
                ) : (
                  <CloudOff className="h-4 w-4 text-indigo-400" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                aria-label="Changer de thème"
                className="flex h-10 w-10 items-center justify-center rounded-xl border transition-colors active:scale-95"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setMobileToolsOpen(true)}
                aria-label="Paramètres et sauvegarde"
                className="flex h-10 w-10 items-center justify-center rounded-xl border transition-colors active:scale-95"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <Settings2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mobile Secondary Quick-Pills for Revenus & Charges Fixes */}
          <div className="flex items-center gap-2 overflow-x-auto px-4 pb-2.5">
            {(['incomes', 'mandatory'] as NavTab[]).map((tabId) => {
              const item = NAV_ITEMS.find((n) => n.id === tabId)!;
              const Icon = item.icon;
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    active ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-400' : ''
                  }`}
                  style={
                    !active
                      ? { borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }
                      : undefined
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              onNavigate={setActiveTab}
              onOpenNewExpense={handleOpenNewExpense}
              onUpdateIncome={setMonthlyIncome}
            />
          )}

          {activeTab === 'expenses' && (
            <ExpensesView
              state={state}
              selectedMonth={selectedMonth}
              onSelectMonth={setSelectedMonth}
              onOpenNewExpense={handleOpenNewExpense}
              onEditExpense={handleEditExpense}
              onDeleteExpense={deleteExpense}
              onUpdateCategoryBudget={updateCategoryBudget}
              onOpenCategoryManager={() => setCategoryModalOpen(true)}
              onGenerateRecurring={generateRecurringForMonth}
            />
          )}

          {activeTab === 'incomes' && (
            <IncomesView
              state={state}
              selectedMonth={selectedMonth}
              onSelectMonth={setSelectedMonth}
              onAddIncome={addIncome}
              onUpdateIncome={updateIncome}
              onDeleteIncome={deleteIncome}
            />
          )}

          {activeTab === 'mandatory' && (
            <MandatoryView
              state={state}
              onAddRecurring={addRecurring}
              onUpdateRecurring={updateRecurring}
              onToggleActive={toggleRecurringActive}
              onDeleteRecurring={deleteRecurring}
              onOpenCategoryManager={() => setCategoryModalOpen(true)}
              onGenerateRecurring={generateRecurringForMonth}
            />
          )}

          {activeTab === 'patrimoine' && (
            <PatrimoineView
              state={state}
              onAddAccount={addAccount}
              onUpdateAccount={updateAccount}
              onDeleteAccount={deleteAccount}
              onRecordSnapshot={recordSnapshotForMonth}
            />
          )}

          {activeTab === 'goals' && (
            <GoalsView
              state={state}
              onAddGoal={addGoal}
              onUpdateGoal={updateGoal}
              onContributeGoal={contributeToGoal}
              onDeleteGoal={deleteGoal}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation with centered Quick-Add FAB */}
        <nav
          className="safe-bottom fixed bottom-0 left-0 right-0 z-20 grid grid-cols-5 items-center border-t px-1 pt-1.5 backdrop-blur-xl lg:hidden"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-sidebar) 94%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
          aria-label="Navigation mobile"
        >
          {MOBILE_BOTTOM_LEFT.map((tabId) => {
            const item = NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                  active ? 'text-indigo-400' : ''
                }`}
                style={!active ? { color: 'var(--text-muted)' } : undefined}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-indigo-500/15' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}

          {/* Centered Quick Add Expense Button */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleOpenNewExpense}
              aria-label="Ajouter une dépense"
              className="flex h-12 w-12 -translate-y-2 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-600 text-white shadow-lg shadow-indigo-500/30 transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>

          {MOBILE_BOTTOM_RIGHT.map((tabId) => {
            const item = NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                  active ? 'text-indigo-400' : ''
                }`}
                style={!active ? { color: 'var(--text-muted)' } : undefined}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-indigo-500/15' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Tools Bottom Sheet */}
      <Modal
        open={mobileToolsOpen}
        onClose={() => setMobileToolsOpen(false)}
        title="Outils & sauvegarde"
        subtitle="Gérez vos catégories, votre synchro Cloud et vos sauvegardes."
      >
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              setMobileToolsOpen(false);
              setCloudModalOpen(true);
            }}
            className="surface-card surface-card-interactive flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold"
          >
            <Cloud className="h-4 w-4 text-emerald-400" />
            Synchro PC ↔ Téléphone (Cloud)
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileToolsOpen(false);
              setCategoryModalOpen(true);
            }}
            className="surface-card surface-card-interactive flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold"
          >
            <Tags className="h-4 w-4 text-amber-400" />
            Gérer mes catégories
          </button>

          <button
            type="button"
            onClick={() => {
              exportData();
              setMobileToolsOpen(false);
            }}
            className="surface-card surface-card-interactive flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold"
          >
            <Download className="h-4 w-4 text-indigo-400" />
            Exporter mes données (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="surface-card surface-card-interactive flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold"
          >
            <Upload className="h-4 w-4 text-emerald-400" />
            Importer une sauvegarde (JSON)
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('Réinitialiser toutes les données aux valeurs initiales ?')) {
                resetData();
                setMobileToolsOpen(false);
              }
            }}
            className="surface-card flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-sm font-semibold text-rose-400 transition-colors hover:bg-rose-500/10"
          >
            <RotateCcw className="h-4 w-4" />
            Réinitialiser les données
          </button>
        </div>
      </Modal>

      {/* Cloud Sync Modal */}
      <CloudSyncModal
        open={cloudModalOpen}
        onClose={() => setCloudModalOpen(false)}
        cloud={cloud}
        onConnectConfig={connectCloudConfig}
        onSignIn={signInCloud}
        onSignOut={signOutFromCloud}
        onDisconnect={disconnectCloud}
        onForcePush={forcePushToCloud}
      />

      {/* Category Manager Modal */}
      <CategoryManagerModal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        categories={state.categories}
        expenses={state.expenses}
        recurring={state.recurring}
        onAddCategory={addCategory}
        onUpdateCategory={updateCategory}
        onDeleteCategory={deleteCategory}
      />

      {/* Global Expense Modal */}
      <ExpenseFormModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        onSave={handleSaveExpense}
        categories={state.categories}
        accounts={state.accounts}
        editingExpense={editingExpense}
        defaultMonth={selectedMonth}
      />
    </div>
  );
}

export default App;
