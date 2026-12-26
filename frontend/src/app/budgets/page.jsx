'use client';

import { Edit3, PiggyBank, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { EmptyState } from '@/components/EmptyState';
import { CardSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currencies';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

export default function BudgetsPage() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId, workspaces } = useAppSelector((s) => s.auth);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const canEdit = activeWs?.role !== 'viewer';

  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);

  const [name, setName] = useState('');
  const [module, setModule] = useState('expense');
  const [limit, setLimit] = useState('');
  const [period, setPeriod] = useState('monthly');
  const [startDate, setStartDate] = useState('');

  const loadBudgets = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const res = await api.get('/budgets');
      setBudgets(res.data.data || []);
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load budgets' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadBudgets());
  }, [loadBudgets]);

  async function handleCreate(e) {
    e.preventDefault();
    try {
      if (editingBudget) {
        await api.patch(`/budgets/${editingBudget._id}`, {
          name,
          module,
          limit: Number(limit),
          period,
          startDate,
        });
        dispatch(addToast({ type: 'success', title: 'Budget updated' }));
      } else {
        await api.post('/budgets', {
          name,
          module,
          limit: Number(limit),
          period,
          startDate,
        });
        dispatch(addToast({ type: 'success', title: 'Budget created' }));
      }
      setModalOpen(false);
      setEditingBudget(null);
      setName('');
      setLimit('');
      loadBudgets();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not save budget' }));
    }
  }

  async function handleDelete(id) {
    try {
      await api.delete(`/budgets/${id}`);
      dispatch(addToast({ type: 'success', title: 'Budget deleted' }));
      loadBudgets();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to delete budget' }));
    }
  }

  function openCreateModal() {
    setEditingBudget(null);
    setName('');
    setModule('expense');
    setLimit('');
    setPeriod('monthly');
    setStartDate(
      new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
    );
    setModalOpen(true);
  }

  function openEditModal(b) {
    setEditingBudget(b);
    setName(b.name);
    setModule(b.module);
    setLimit(String(b.limit));
    setPeriod(b.period);
    setStartDate(b.startDate ? new Date(b.startDate).toISOString().slice(0, 10) : '');
    setModalOpen(true);
  }

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Budgets</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Set spending limits for Household, Marriage, Daily Expenses, or Overall cashbook
            </p>
          </div>
          {canEdit && (
            <button
              onClick={openCreateModal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0755E9] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[#082B70] shrink-0"
            >
              <Plus className="h-4 w-4" /> Create Budget
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : budgets.length === 0 ? (
          <EmptyState
            icon={PiggyBank}
            title="No budgets set"
            description="Create a monthly, yearly, or one-time budget (such as a Marriage Budget) with automatic threshold alerts."
            actionLabel={canEdit ? 'Create Budget' : undefined}
            onAction={canEdit ? openCreateModal : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {budgets.map((b) => (
              <div
                key={b._id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-3 min-w-0"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#0755E9]">
                      {b.module} · {b.period.replace('_', ' ')}
                    </span>
                    <h3 className="mt-2 text-base font-bold truncate">{b.name}</h3>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditModal(b)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:text-[#0755E9]"
                        aria-label="Edit budget"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(b._id)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:text-rose-600"
                        aria-label="Delete budget"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <span>
                    Spent: <strong>{formatCurrency(b.spent, b.currency)}</strong>
                  </span>
                  <span>
                    Limit: <strong>{formatCurrency(b.limit, b.currency)}</strong>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      b.percentUsed >= 90 ? 'bg-rose-500' : 'bg-[#0755E9]'
                    }`}
                    style={{ width: `${b.percentUsed}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">
                  {b.percentUsed}% used · {formatCurrency(b.remaining, b.currency)} remaining
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[92dvh] w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold">{editingBudget ? 'Edit Budget' : 'New Budget'}</h2>
              <button onClick={() => setModalOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Budget Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Family Wedding Budget"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Module</label>
                  <select
                    value={module}
                    onChange={(e) => setModule(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  >
                    <option value="overall">Overall</option>
                    <option value="expense">Daily Expenses</option>
                    <option value="house">House Expenses</option>
                    <option value="marriage">Marriage Expenses</option>
                    <option value="other">Other Expenses</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Period</label>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="one_time">One Time</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Limit ({activeWs?.baseCurrency || 'USD'})
                  </label>
                  <input
                    type="number"
                    required
                    value={limit}
                    onChange={(e) => setLimit(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto min-h-[44px] rounded-xl bg-[#0755E9] px-5 py-2 text-sm font-semibold text-white"
                >
                  Save Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
