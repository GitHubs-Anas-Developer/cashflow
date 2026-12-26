'use client';

import { ArrowLeftRight, Banknote, CreditCard, Globe, Landmark, Plus, RefreshCw, Smartphone, Trash2, Wallet, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { CountrySelect } from '@/components/CountrySelect';
import { CurrencySelect } from '@/components/CurrencySelect';
import { EmptyState } from '@/components/EmptyState';
import { CardSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currencies';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

export default function AccountsPage() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId, workspaces } = useAppSelector((s) => s.auth);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const canEdit = activeWs?.role !== 'viewer';

  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));
  const [transferNotes, setTransferNotes] = useState('');

  const [name, setName] = useState('');
  const [type, setType] = useState('bank');
  const [currency, setCurrency] = useState(activeWs?.baseCurrency || 'USD');
  const [country, setCountry] = useState(activeWs?.country || 'US');
  const [initialBalance, setInitialBalance] = useState('0');
  const [institutionName, setInstitutionName] = useState('');
  const [accountNumberLast4, setAccountNumberLast4] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAccounts = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const res = await api.get('/accounts');
      const accs = res.data.data || [];
      setAccounts(accs);
      if (accs.length >= 2) {
        setFromAccountId((p) => p || accs[0]._id);
        setToAccountId((p) => p || accs[1]._id);
      }
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load accounts' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadAccounts());
  }, [loadAccounts]);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/accounts', {
        name,
        type,
        currency,
        country,
        initialBalance: Number(initialBalance),
        institutionName: institutionName || undefined,
        accountNumberLast4: accountNumberLast4 || undefined,
      });
      dispatch(addToast({ type: 'success', title: 'Account created' }));
      setModalOpen(false);
      setName('');
      setInitialBalance('0');
      setInstitutionName('');
      setAccountNumberLast4('');
      loadAccounts();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not create account' }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecalculate(id) {
    try {
      await api.post(`/accounts/${id}/recalculate`);
      dispatch(addToast({ type: 'success', title: 'Balance recalculated from ledger' }));
      loadAccounts();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Recalculation requires Admin role' }));
    }
  }

  async function handleTransfer(e) {
    e.preventDefault();
    if (fromAccountId === toAccountId) {
      dispatch(addToast({ type: 'error', title: 'Select two different accounts' }));
      return;
    }
    setSubmitting(true);
    try {
      const fromAcc = accounts.find((a) => a._id === fromAccountId);
      await api.post('/transactions', {
        accountId: fromAccountId,
        toAccountId,
        type: 'transfer',
        module: 'transfer',
        categoryName: 'Account Transfer',
        amount: Number(transferAmount),
        currency: fromAcc?.currency,
        date: transferDate,
        description: transferNotes || `Transfer to ${accounts.find((a) => a._id === toAccountId)?.name || 'Account'}`,
      });
      dispatch(addToast({ type: 'success', title: 'Transfer completed' }));
      setTransferOpen(false);
      setTransferAmount('');
      setTransferNotes('');
      loadAccounts();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Transfer failed' }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/accounts/${deleteTarget._id}`);
      dispatch(addToast({ type: 'success', title: 'Account removed/archived' }));
      setDeleteTarget(null);
      loadAccounts();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to remove account' }));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Accounts</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Cash, Bank accounts, Credit cards, Digital wallets, UPI, and International accounts
            </p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              {accounts.length >= 2 && (
                <button
                  onClick={() => setTransferOpen(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#0755E9] bg-[#EFF6FF] dark:bg-blue-950/40 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#0755E9] dark:text-blue-400 hover:bg-[#0755E9] hover:text-white transition-colors shrink-0"
                >
                  <ArrowLeftRight className="h-4 w-4" /> Transfer
                </button>
              )}
              <button
                onClick={() => setModalOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0755E9] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[#082B70] shrink-0"
              >
                <Plus className="h-4 w-4" /> Add Account
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title="No accounts configured"
            description="Create your first cash, bank, UPI, or international account."
            actionLabel={canEdit ? 'Add Account' : undefined}
            onAction={canEdit ? () => setModalOpen(true) : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((acc) => (
              <div
                key={acc._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs min-w-0"
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#0755E9]">
                        {acc.type === 'cash' ? (
                          <Banknote className="h-3.5 w-3.5" />
                        ) : acc.type === 'credit_card' || acc.type === 'debit_card' ? (
                          <CreditCard className="h-3.5 w-3.5" />
                        ) : acc.type === 'digital_wallet' ? (
                          <Wallet className="h-3.5 w-3.5" />
                        ) : acc.type === 'upi' ? (
                          <Smartphone className="h-3.5 w-3.5" />
                        ) : acc.type === 'international' ? (
                          <Globe className="h-3.5 w-3.5" />
                        ) : (
                          <Landmark className="h-3.5 w-3.5" />
                        )}
                        {acc.country} · {acc.type.replace('_', ' ')}
                      </span>
                      <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white truncate">
                        {acc.name}
                      </h3>
                      {acc.institutionName && (
                        <p className="text-xs text-slate-500 truncate">
                          {acc.institutionName}{' '}
                          {acc.accountNumberLast4 ? `•••• ${acc.accountNumberLast4}` : ''}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs font-bold">
                      {acc.currency}
                    </span>
                  </div>

                  <p className="mt-4 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white break-words">
                    {formatCurrency(acc.balance, acc.currency)}
                  </p>
                  {acc.currency !== acc.baseCurrency && (
                    <p className="text-xs text-slate-500">
                      ≈ {formatCurrency(acc.baseBalance, acc.baseCurrency)}
                    </p>
                  )}
                </div>

                {canEdit && (
                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <button
                      onClick={() => handleRecalculate(acc._id)}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 min-h-[36px] text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Sync
                    </button>
                    <button
                      onClick={() => setDeleteTarget(acc)}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 min-h-[36px] text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {transferOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[92dvh] w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold">Transfer Between Accounts</h2>
              <button
                onClick={() => setTransferOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleTransfer} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">From Account</label>
                <select
                  required
                  value={fromAccountId}
                  onChange={(e) => setFromAccountId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({formatCurrency(a.balance, a.currency)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">To Account</label>
                <select
                  required
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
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
                  <label className="block text-xs font-semibold mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Notes (Optional)</label>
                <input
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  placeholder="e.g. Monthly savings transfer"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-xl bg-[#0755E9] py-2.5 text-sm font-semibold text-white hover:bg-[#082B70] disabled:opacity-60"
              >
                {submitting ? 'Transferring...' : 'Confirm Transfer'}
              </button>
            </form>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[92dvh] w-full sm:max-w-lg overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold">Add Account</h2>
              <button
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Account Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Emirates NBD, HDFC UPI"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Account Type</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  >
                    <option value="bank">Bank Account</option>
                    <option value="cash">Cash</option>
                    <option value="credit_card">Credit Card</option>
                    <option value="debit_card">Debit Card</option>
                    <option value="digital_wallet">Digital Wallet</option>
                    <option value="upi">UPI</option>
                    <option value="international">International Account</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Country</label>
                  <CountrySelect
                    value={country}
                    onChange={(code, defCur) => {
                      setCountry(code);
                      if (defCur) setCurrency(defCur);
                    }}
                    className="min-h-[44px] text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Account Currency</label>
                  <CurrencySelect
                    value={currency}
                    onChange={setCurrency}
                    className="min-h-[44px] text-base sm:text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Opening Balance</label>
                  <input
                    type="number"
                    step="0.001"
                    value={initialBalance}
                    onChange={(e) => setInitialBalance(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Institution</label>
                  <input
                    value={institutionName}
                    onChange={(e) => setInstitutionName(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Last 4 Digits</label>
                  <input
                    maxLength={4}
                    value={accountNumberLast4}
                    onChange={(e) => setAccountNumberLast4(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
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
                  disabled={submitting}
                  className="w-full sm:w-auto min-h-[44px] rounded-xl bg-[#0755E9] px-5 py-2 text-sm font-semibold text-white"
                >
                  {submitting ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Remove Account"
        description={`Remove "${deleteTarget?.name}"? Accounts with existing transactions will be archived to preserve ledger history.`}
        loading={submitting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
