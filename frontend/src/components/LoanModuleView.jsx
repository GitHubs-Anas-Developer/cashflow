'use client';

import { ArrowDownLeft, ArrowUpRight, CheckCircle2, History, Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CurrencySelect } from './CurrencySelect';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './Skeleton';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currencies';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

export function LoanModuleView({ direction, title, subtitle }) {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId, workspaces } = useAppSelector((s) => s.auth);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const canEdit = activeWs?.role !== 'viewer';

  const [loans, setLoans] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [repayLoan, setRepayLoan] = useState(null);
  const [historyLoan, setHistoryLoan] = useState(null);
  const [repayments, setRepayments] = useState([]);

  const [personName, setPersonName] = useState('');
  const [personPhone, setPersonPhone] = useState('');
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(activeWs?.baseCurrency || 'USD');
  const [loanDate, setLoanDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');

  const [repayAccountId, setRepayAccountId] = useState('');
  const [repayAmount, setRepayAmount] = useState('');
  const [repayDate, setRepayDate] = useState('');
  const [repayNotes, setRepayNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const [loanRes, accRes] = await Promise.all([
        api.get('/loans', { params: { direction } }),
        api.get('/accounts'),
      ]);
      setLoans(loanRes.data.data || []);
      const accs = accRes.data.data || [];
      setAccounts(accs);
      if (accs[0]) {
        setAccountId((prev) => prev || accs[0]._id);
        setRepayAccountId((prev) => prev || accs[0]._id);
        setCurrency((prev) => prev || accs[0].currency);
      }
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load records' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, direction, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadData());
  }, [loadData]);

  function openCreateLoanModal() {
    setLoanDate(new Date().toISOString().slice(0, 10));
    setCreateOpen(true);
  }

  async function handleCreateLoan(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/loans', {
        direction,
        personName,
        personPhone: personPhone || undefined,
        accountId,
        amount: Number(amount),
        currency,
        loanDate,
        dueDate: dueDate || undefined,
        description,
      });
      dispatch(addToast({ type: 'success', title: 'Record created' }));
      setCreateOpen(false);
      setPersonName('');
      setPersonPhone('');
      setAmount('');
      setDescription('');
      loadData();
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to create record';
      dispatch(addToast({ type: 'error', title: msg }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRepayment(e) {
    e.preventDefault();
    if (!repayLoan) return;
    setSubmitting(true);
    try {
      await api.post(`/loans/${repayLoan._id}/repayments`, {
        accountId: repayAccountId,
        amount: Number(repayAmount),
        date: repayDate,
        notes: repayNotes || undefined,
      });
      dispatch(addToast({ type: 'success', title: 'Repayment recorded' }));
      setRepayLoan(null);
      setRepayAmount('');
      setRepayNotes('');
      loadData();
    } catch (err) {
      const msg = err?.response?.data?.message || 'Repayment failed';
      dispatch(addToast({ type: 'error', title: msg }));
    } finally {
      setSubmitting(false);
    }
  }

  async function openHistory(loan) {
    setHistoryLoan(loan);
    try {
      const res = await api.get(`/loans/${loan._id}/repayments`);
      setRepayments(res.data.data || []);
    } catch {
      setRepayments([]);
    }
  }

  const statusStyles = {
    pending: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    partially_paid: 'bg-blue-50 text-[#0755E9] dark:bg-blue-950/60 dark:text-blue-300',
    paid: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    overdue: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  };

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        {canEdit && (
          <button
            onClick={openCreateLoanModal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0755E9] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[#082B70] shrink-0"
          >
            <Plus className="h-4 w-4" />
            {direction === 'given' ? 'Record Money Given' : 'Record Money Borrowed'}
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : loans.length === 0 ? (
        <EmptyState
          icon={direction === 'given' ? ArrowUpRight : ArrowDownLeft}
          title={`No ${direction === 'given' ? 'receivables' : 'payables'} yet`}
          description="Track amounts, due dates, partial repayments, and status automatically."
          actionLabel={canEdit ? 'Add Record' : undefined}
          onAction={canEdit ? openCreateLoanModal : undefined}
        />
      ) : (
        <>
          {/* Mobile Card View (< md) */}
          <div className="space-y-3 md:hidden">
            {loans.map((l) => (
              <div
                key={l._id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white truncate">{l.personName}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {l.personPhone || l.description || '—'}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      statusStyles[l.status] || ''
                    }`}
                  >
                    {l.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5 text-center">
                  <div>
                    <p className="text-[10px] uppercase text-slate-500">Principal</p>
                    <p className="text-xs font-semibold">{formatCurrency(l.principal, l.currency)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-500">Paid</p>
                    <p className="text-xs font-semibold text-emerald-600">{formatCurrency(l.paid, l.currency)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-slate-500">Remaining</p>
                    <p className="text-xs font-bold">{formatCurrency(l.remaining, l.currency)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {new Date(l.loanDate).toLocaleDateString()}
                    {l.dueDate ? ` · Due ${new Date(l.dueDate).toLocaleDateString()}` : ''}
                  </span>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => openHistory(l)}
                    className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <History className="inline h-3.5 w-3.5 mr-1" />
                    History
                  </button>
                  {canEdit && l.remaining > 0 && (
                    <button
                      onClick={() => {
                        setRepayLoan(l);
                        setRepayAmount(String(l.remaining));
                        setRepayDate(new Date().toISOString().slice(0, 10));
                      }}
                      className="flex-1 min-h-[40px] rounded-xl bg-[#0755E9] px-3 py-2 text-xs font-semibold text-white hover:bg-[#082B70]"
                    >
                      <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" />
                      {direction === 'given' ? 'Receive' : 'Pay'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View (>= md) */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Person</th>
                    <th className="px-5 py-3">Date / Due</th>
                    <th className="px-5 py-3 text-right">Principal</th>
                    <th className="px-5 py-3 text-right">Paid</th>
                    <th className="px-5 py-3 text-right">Remaining</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loans.map((l) => (
                    <tr key={l._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-white">{l.personName}</p>
                        <p className="text-xs text-slate-500">
                          {l.personPhone || l.description || '—'}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        <p>Date: {new Date(l.loanDate).toLocaleDateString()}</p>
                        {l.dueDate && <p>Due: {new Date(l.dueDate).toLocaleDateString()}</p>}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium">
                        {formatCurrency(l.principal, l.currency)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-emerald-600">
                        {formatCurrency(l.paid, l.currency)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold">
                        {formatCurrency(l.remaining, l.currency)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            statusStyles[l.status] || ''
                          }`}
                        >
                          {l.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openHistory(l)}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <History className="inline h-3.5 w-3.5 mr-1" />
                            History
                          </button>
                          {canEdit && l.remaining > 0 && (
                            <button
                              onClick={() => {
                                setRepayLoan(l);
                                setRepayAmount(String(l.remaining));
                                setRepayDate(new Date().toISOString().slice(0, 10));
                              }}
                              className="rounded-lg bg-[#0755E9] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#082B70]"
                            >
                              <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" />
                              {direction === 'given' ? 'Receive' : 'Pay'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Create Bottom-Sheet / Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[92dvh] w-full sm:max-w-lg overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold">
                {direction === 'given' ? 'Record Money Given' : 'Record Money Borrowed'}
              </h2>
              <button
                onClick={() => setCreateOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateLoan} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {direction === 'given' ? 'Person Name' : 'Lender Name'}
                  </label>
                  <input
                    required
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Phone Number</label>
                  <input
                    value={personPhone}
                    onChange={(e) => setPersonPhone(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Account</label>
                  <select
                    required
                    value={accountId}
                    onChange={(e) => {
                      setAccountId(e.target.value);
                      const a = accounts.find((x) => x._id === e.target.value);
                      if (a) setCurrency(a.currency);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  >
                    {accounts.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name} ({a.currency})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Currency</label>
                  <CurrencySelect
                    value={currency}
                    onChange={setCurrency}
                    className="min-h-[44px] text-base sm:text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.001"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={loanDate}
                    onChange={(e) => setLoanDate(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="w-full sm:w-auto min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto min-h-[44px] rounded-xl bg-[#0755E9] px-5 py-2 text-sm font-semibold text-white"
                >
                  {submitting ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Repayment Modal */}
      {repayLoan && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[92dvh] w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold">
                {direction === 'given' ? 'Record Repayment Received' : 'Record Payment Made'}
              </h2>
              <button
                onClick={() => setRepayLoan(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRepayment} className="mt-4 space-y-4">
              <p className="text-sm text-slate-500">
                Remaining: <strong>{formatCurrency(repayLoan.remaining, repayLoan.currency)}</strong>
              </p>
              <div>
                <label className="block text-xs font-semibold mb-1">Account</label>
                <select
                  value={repayAccountId}
                  onChange={(e) => setRepayAccountId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                >
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Amount ({repayLoan.currency})
                </label>
                <input
                  type="number"
                  step="0.001"
                  max={repayLoan.remaining}
                  required
                  value={repayAmount}
                  onChange={(e) => setRepayAmount(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={repayDate}
                  onChange={(e) => setRepayDate(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Notes</label>
                <input
                  value={repayNotes}
                  onChange={(e) => setRepayNotes(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRepayLoan(null)}
                  className="w-full sm:w-auto min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto min-h-[44px] rounded-xl bg-[#0755E9] px-5 py-2 text-sm font-semibold text-white"
                >
                  {submitting ? 'Processing...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyLoan && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[85dvh] w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold truncate pr-2">Repayment History — {historyLoan.personName}</h2>
              <button
                onClick={() => setHistoryLoan(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {repayments.length === 0 ? (
                <p className="text-sm text-slate-500">No repayments recorded yet.</p>
              ) : (
                repayments.map((r) => (
                  <div
                    key={r._id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        {formatCurrency(r.amount, r.currency)}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {new Date(r.date).toLocaleDateString()} · {r.accountId?.name}
                      </p>
                      {r.notes && <p className="text-xs text-slate-400 break-words">{r.notes}</p>}
                    </div>
                    <span className="text-xs text-slate-500 shrink-0">{r.createdBy?.name}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
