'use client';

import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { CardSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currencies';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

export default function RecurringPage() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId, workspaces } = useAppSelector((s) => s.auth);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const canEdit = activeWs?.role !== 'viewer';

  const [items, setItems] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [type, setType] = useState('expense');
  const [categoryName, setCategoryName] = useState('Bills');
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState('monthly');
  const [nextDueDate, setNextDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [reminderDaysBefore, setReminderDaysBefore] = useState('3');
  const [isBill, setIsBill] = useState(true);

  const loadData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const [rRes, aRes] = await Promise.all([api.get('/recurring'), api.get('/accounts')]);
      setItems(rRes.data.data || []);
      const accs = aRes.data.data || [];
      setAccounts(accs);
      if (accs[0]) setAccountId((prev) => prev || accs[0]._id);
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load recurring items' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadData());
  }, [loadData]);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/recurring', {
        title,
        type,
        module: type === 'income' ? 'income' : 'expense',
        categoryName,
        accountId,
        amount: Number(amount),
        frequency,
        nextDueDate,
        reminderDaysBefore: Number(reminderDaysBefore),
        isBill,
      });
      dispatch(addToast({ type: 'success', title: 'Recurring schedule created' }));
      setModalOpen(false);
      setTitle('');
      setAmount('');
      loadData();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not create recurring entry' }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExecute(item) {
    try {
      await api.post(`/recurring/${item._id}/execute`);
      dispatch(
        addToast({
          type: 'success',
          title: `"${item.title}" recorded & next due date updated`,
        })
      );
      loadData();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to execute recurring entry' }));
    }
  }

  async function toggleActive(item) {
    try {
      await api.patch(`/recurring/${item._id}`, { isActive: !item.isActive });
      dispatch(
        addToast({
          type: 'success',
          title: item.isActive ? 'Schedule paused' : 'Schedule resumed',
        })
      );
      loadData();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not update schedule' }));
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/recurring/${deleteTarget._id}`);
      dispatch(addToast({ type: 'success', title: 'Recurring item deleted' }));
      setDeleteTarget(null);
      loadData();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to delete item' }));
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
              Recurring Transactions & Bills
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Manage monthly salary, rent, electricity, internet, subscriptions, and due date reminders
            </p>
          </div>
          {canEdit && (
            <button
              onClick={() => setModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0755E9] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[#082B70] shrink-0"
            >
              <Plus className="h-4 w-4" /> Add Recurring / Bill
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Repeat}
            title="No recurring transactions or bills"
            description="Add your monthly salary, rent, utilities, or subscriptions to track upcoming due dates."
            actionLabel={canEdit ? 'Add Recurring Entry' : undefined}
            onAction={canEdit ? () => setModalOpen(true) : undefined}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item._id}
                className={`rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-4 ${
                  !item.isActive
                    ? 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 opacity-75'
                    : item.isOverdue
                    ? 'border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900'
                    : item.isDueSoon
                    ? 'border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#0755E9] dark:text-blue-400">
                          {item.frequency}
                        </span>
                        {item.isOverdue && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 text-[11px] font-semibold text-[#F04438]">
                            <AlertCircle className="h-3 w-3" /> Overdue
                          </span>
                        )}
                        {item.isDueSoon && !item.isOverdue && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[11px] font-semibold text-[#F79009]">
                            <CalendarClock className="h-3 w-3" /> Due Soon
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-bold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {item.categoryName} · {item.accountId?.name || 'Account'}
                      </p>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => toggleActive(item)}
                          className="p-2 rounded-lg text-slate-400 hover:text-[#0755E9]"
                          title={item.isActive ? 'Pause' : 'Resume'}
                        >
                          {item.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        </button>
                        <button
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600"
                          aria-label="Delete recurring"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-baseline justify-between">
                    <span
                      className={`text-xl font-bold tabular-nums ${
                        item.type === 'income' ? 'text-[#12B76A]' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {item.type === 'income' ? '+' : '-'}
                      {formatCurrency(item.amount, item.currency)}
                    </span>
                    <span className="text-xs text-slate-500">
                      Next: {new Date(item.nextDueDate).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {canEdit && item.isActive && (
                  <button
                    onClick={() => handleExecute(item)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0755E9] bg-[#EFF6FF] dark:bg-blue-950/40 py-2.5 text-xs font-semibold text-[#0755E9] dark:text-blue-400 hover:bg-[#0755E9] hover:text-white transition-colors"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.type === 'income' ? 'Record Income Now' : 'Mark Paid & Record'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  New Recurring Transaction / Bill
                </h2>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Title
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Monthly Rent, Internet Bill, Salary"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Type
                    </label>
                    <select
                      value={type}
                      onChange={(e) => {
                        setType(e.target.value);
                        setCategoryName(e.target.value === 'income' ? 'Salary' : 'Bills');
                      }}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    >
                      <option value="expense">Expense / Bill</option>
                      <option value="income">Income</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Frequency
                    </label>
                    <select
                      value={frequency}
                      onChange={(e) => setFrequency(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="weekly">Weekly</option>
                      <option value="daily">Daily</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Account
                    </label>
                    <select
                      required
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    >
                      {accounts.map((a) => (
                        <option key={a._id} value={a._id}>
                          {a.name} ({a.currency})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Amount
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Category
                    </label>
                    <input
                      required
                      value={categoryName}
                      onChange={(e) => setCategoryName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Next Due Date
                    </label>
                    <input
                      type="date"
                      required
                      value={nextDueDate}
                      onChange={(e) => setNextDueDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={isBill}
                      onChange={(e) => setIsBill(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Show as Upcoming Bill
                  </label>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    Remind
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={reminderDaysBefore}
                      onChange={(e) => setReminderDaysBefore(e.target.value)}
                      className="w-14 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-center text-xs"
                    />
                    days before
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#0755E9] py-2.5 text-sm font-semibold text-white hover:bg-[#082B70] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Create Recurring Schedule'}
                </button>
              </form>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Recurring Schedule"
          message={`Delete "${deleteTarget?.title}"? Past transactions already recorded will remain intact.`}
          loading={submitting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </AppShell>
  );
}
