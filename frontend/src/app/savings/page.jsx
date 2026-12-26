'use client';

import {
  Calendar,
  CheckCircle2,
  Edit3,
  Plus,
  Target,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { CurrencySelect } from '@/components/CurrencySelect';
import { EmptyState } from '@/components/EmptyState';
import { CardSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currencies';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

const GOAL_CATEGORIES = [
  { value: 'emergency_fund', label: 'Emergency Fund' },
  { value: 'travel', label: 'Travel' },
  { value: 'education', label: 'Education' },
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'home', label: 'Home' },
  { value: 'marriage', label: 'Marriage' },
  { value: 'other', label: 'Other' },
];

export default function SavingsGoalsPage() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId, workspaces } = useAppSelector((s) => s.auth);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const canEdit = activeWs?.role !== 'viewer';

  const [goals, setGoals] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [contributeGoal, setContributeGoal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('emergency_fund');
  const [targetAmount, setTargetAmount] = useState('');
  const [initialSaved, setInitialSaved] = useState('0');
  const [currency, setCurrency] = useState(activeWs?.baseCurrency || 'USD');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');

  const [contribAccountId, setContribAccountId] = useState('');
  const [contribAmount, setContribAmount] = useState('');
  const [contribDate, setContribDate] = useState(new Date().toISOString().slice(0, 10));
  const [contribNotes, setContribNotes] = useState('');
  const [deductFromAccount, setDeductFromAccount] = useState(true);

  const loadData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const [gRes, aRes] = await Promise.all([api.get('/savings-goals'), api.get('/accounts')]);
      setGoals(gRes.data.data || []);
      const accs = aRes.data.data || [];
      setAccounts(accs);
      if (accs[0]) setContribAccountId((prev) => prev || accs[0]._id);
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load savings goals' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadData());
  }, [loadData]);

  function openCreateModal() {
    setEditingGoal(null);
    setName('');
    setCategory('emergency_fund');
    setTargetAmount('');
    setInitialSaved('0');
    setCurrency(activeWs?.baseCurrency || 'USD');
    setTargetDate('');
    setNotes('');
    setModalOpen(true);
  }

  function openEditModal(goal) {
    setEditingGoal(goal);
    setName(goal.name);
    setCategory(goal.category || 'other');
    setTargetAmount(String(goal.target));
    setCurrency(goal.currency);
    setTargetDate(goal.targetDate ? new Date(goal.targetDate).toISOString().slice(0, 10) : '');
    setNotes(goal.notes || '');
    setModalOpen(true);
  }

  async function handleSaveGoal(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingGoal) {
        await api.patch(`/savings-goals/${editingGoal._id}`, {
          name,
          category,
          targetAmount: Number(targetAmount),
          targetDate: targetDate || null,
          notes: notes || undefined,
        });
        dispatch(addToast({ type: 'success', title: 'Savings goal updated' }));
      } else {
        await api.post('/savings-goals', {
          name,
          category,
          targetAmount: Number(targetAmount),
          initialSaved: Number(initialSaved || 0),
          currency,
          targetDate: targetDate || undefined,
          notes: notes || undefined,
        });
        dispatch(addToast({ type: 'success', title: 'Savings goal created' }));
      }
      setModalOpen(false);
      loadData();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not save goal' }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleContribute(e) {
    e.preventDefault();
    if (!contributeGoal) return;
    setSubmitting(true);
    try {
      await api.post(`/savings-goals/${contributeGoal._id}/contribute`, {
        accountId: contribAccountId,
        amount: Number(contribAmount),
        date: contribDate,
        notes: contribNotes || undefined,
        deductFromAccount,
      });
      dispatch(addToast({ type: 'success', title: 'Contribution added to savings goal' }));
      setContributeGoal(null);
      setContribAmount('');
      setContribNotes('');
      loadData();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to record contribution' }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/savings-goals/${deleteTarget._id}`);
      dispatch(addToast({ type: 'success', title: 'Savings goal deleted' }));
      setDeleteTarget(null);
      loadData();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to delete goal' }));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Savings Goals
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Track Emergency Fund, Travel, Education, Vehicle, Home, and Marriage targets
            </p>
          </div>
          {canEdit && (
            <button
              onClick={openCreateModal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0755E9] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[#082B70] shrink-0"
            >
              <Plus className="h-4 w-4" /> New Savings Goal
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : goals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No savings goals yet"
            description="Set a financial target for your emergency fund, home, travel, or education."
            actionLabel={canEdit ? 'Create Savings Goal' : undefined}
            onAction={canEdit ? openCreateModal : undefined}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {goals.map((g) => {
              const catLabel =
                GOAL_CATEGORIES.find((c) => c.value === g.category)?.label || 'Goal';
              return (
                <div
                  key={g._id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-[#0755E9] dark:text-blue-400">
                          {catLabel}
                        </span>
                        <h3 className="mt-2 font-bold text-slate-900 dark:text-white truncate">
                          {g.name}
                        </h3>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => openEditModal(g)}
                            className="p-2 rounded-lg text-slate-400 hover:text-[#0755E9]"
                            aria-label="Edit goal"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(g)}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-600"
                            aria-label="Delete goal"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-4">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(g.saved, g.currency)}
                        </span>
                        <span className="text-xs text-slate-500 tabular-nums">
                          of {formatCurrency(g.target, g.currency)}
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            g.status === 'completed' ? 'bg-[#12B76A]' : 'bg-[#0755E9]'
                          }`}
                          style={{ width: `${g.percentComplete}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                        <span>{g.percentComplete}% saved</span>
                        <span className="tabular-nums">
                          {formatCurrency(g.remaining, g.currency)} left
                        </span>
                      </div>
                    </div>

                    {g.targetDate && (
                      <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar className="h-3.5 w-3.5" />
                        Target: {new Date(g.targetDate).toLocaleDateString()}
                      </p>
                    )}
                  </div>

                  {g.status === 'completed' ? (
                    <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 py-2.5 text-xs font-semibold text-[#12B76A]">
                      <CheckCircle2 className="h-4 w-4" /> Goal Completed
                    </div>
                  ) : (
                    canEdit && (
                      <button
                        onClick={() => {
                          setContributeGoal(g);
                          setContribAmount('');
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0755E9] bg-[#EFF6FF] dark:bg-blue-950/40 py-2.5 text-xs font-semibold text-[#0755E9] dark:text-blue-400 hover:bg-[#0755E9] hover:text-white transition-colors"
                      >
                        <Wallet className="h-3.5 w-3.5" /> Add Contribution
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Create / Edit Goal Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
                </h2>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveGoal} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Goal Name
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. 6-Month Emergency Fund"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    >
                      {GOAL_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Currency
                    </label>
                    <CurrencySelect
                      value={currency}
                      onChange={setCurrency}
                      disabled={Boolean(editingGoal)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Target Amount
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={targetAmount}
                      onChange={(e) => setTargetAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    />
                  </div>
                  {!editingGoal && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Initial Saved
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={initialSaved}
                        onChange={(e) => setInitialSaved(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                      />
                    </div>
                  )}
                  <div className={editingGoal ? '' : 'col-span-2'}>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Target Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#0755E9] py-2.5 text-sm font-semibold text-white hover:bg-[#082B70] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editingGoal ? 'Update Goal' : 'Create Goal'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Contribute Modal */}
        {contributeGoal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Contribute to {contributeGoal.name}
                </h2>
                <button
                  onClick={() => setContributeGoal(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleContribute} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Source Account
                  </label>
                  <select
                    required
                    value={contribAccountId}
                    onChange={(e) => setContribAccountId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                  >
                    {accounts.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name} ({formatCurrency(a.balance, a.currency)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Amount ({contributeGoal.currency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={contribAmount}
                      onChange={(e) => setContribAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={contribDate}
                      onChange={(e) => setContribDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={deductFromAccount}
                    onChange={(e) => setDeductFromAccount(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Deduct amount from selected account balance
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#0755E9] py-2.5 text-sm font-semibold text-white hover:bg-[#082B70] disabled:opacity-60"
                >
                  {submitting ? 'Recording...' : 'Confirm Contribution'}
                </button>
              </form>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Savings Goal"
          message={`Delete "${deleteTarget?.name}"? Existing account transactions will remain intact.`}
          loading={submitting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </AppShell>
  );
}
