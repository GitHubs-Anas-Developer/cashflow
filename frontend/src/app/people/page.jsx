'use client';

import { BookOpen, Globe, Mail, Phone, Plus, UserCheck, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { CountrySelect } from '@/components/CountrySelect';
import { EmptyState } from '@/components/EmptyState';
import { TableSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currencies';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

export default function PeoplePage() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId, workspaces } = useAppSelector((s) => s.auth);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const canEdit = activeWs?.role !== 'viewer';

  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [ledger, setLedger] = useState(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState(activeWs?.country || 'US');
  const [notes, setNotes] = useState('');

  const loadPeople = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const res = await api.get('/people');
      setPeople(res.data.data || []);
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load people' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadPeople());
  }, [loadPeople]);

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await api.post('/people', { name, phone, email, country, notes });
      dispatch(addToast({ type: 'success', title: 'Contact added' }));
      setModalOpen(false);
      setName('');
      setPhone('');
      setEmail('');
      setNotes('');
      loadPeople();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not add contact' }));
    }
  }

  async function openLedger(id) {
    try {
      const res = await api.get(`/people/${id}/ledger`);
      setLedger(res.data.data);
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not load person ledger' }));
    }
  }

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">People & Ledgers</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Contacts linked to receivables, payables, and person-wise financial ledgers
            </p>
          </div>
          {canEdit && (
            <button
              onClick={() => setModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0755E9] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white hover:bg-[#082B70] shrink-0"
            >
              <Plus className="h-4 w-4" /> Add Person
            </button>
          )}
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : people.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title="No contacts yet"
            description="Add people to track person-wise receivables, payables, and transaction history."
            actionLabel={canEdit ? 'Add Person' : undefined}
            onAction={canEdit ? () => setModalOpen(true) : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {people.map((p) => (
              <div
                key={p._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs min-w-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white truncate">
                      {p.country && <Globe className="h-3.5 w-3.5 shrink-0 text-[#0755E9]" />}
                      <span className="truncate">{p.name}</span>
                    </h3>
                    <span className="text-xs text-slate-500 shrink-0">{p.loansCount} loans</span>
                  </div>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500 truncate">
                    {p.phone ? (
                      <>
                        <Phone className="h-3 w-3 shrink-0" /> {p.phone}
                      </>
                    ) : p.email ? (
                      <>
                        <Mail className="h-3 w-3 shrink-0" /> {p.email}
                      </>
                    ) : (
                      'No contact info'
                    )}
                  </p>
                </div>
                <button
                  onClick={() => openLedger(p._id)}
                  className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 min-h-[40px] text-xs font-semibold text-[#0755E9] hover:bg-[#EFF6FF] dark:hover:bg-blue-950/40"
                >
                  <BookOpen className="h-3.5 w-3.5" /> View Person Ledger
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[92dvh] w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold">Add Person</h2>
              <button onClick={() => setModalOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Phone</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Country</label>
                <CountrySelect value={country} onChange={(c) => setCountry(c)} className="min-h-[44px] text-base sm:text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
                />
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
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {ledger && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[88dvh] w-full sm:max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold truncate pr-2">Ledger — {ledger.person.name}</h2>
              <button onClick={() => setLedger(null)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <h3 className="text-xs font-bold uppercase text-slate-500">Loans</h3>
              {ledger.loans.length === 0 ? (
                <p className="text-sm text-slate-400">No loans recorded.</p>
              ) : (
                ledger.loans.map((l) => (
                  <div key={l._id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 p-3 text-sm">
                    <span className="capitalize font-medium">
                      {l.direction === 'given' ? 'Money Given' : 'Money Borrowed'} ({l.status})
                    </span>
                    <span className="font-bold">
                      {formatCurrency(l.remainingMinor / 100, l.currency)} remaining
                    </span>
                  </div>
                ))
              )}
              <h3 className="text-xs font-bold uppercase text-slate-500 pt-2">Transactions</h3>
              {ledger.transactions.length === 0 ? (
                <p className="text-sm text-slate-400">No transactions linked.</p>
              ) : (
                ledger.transactions.map((t) => (
                  <div key={t._id} className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{t.description}</p>
                      <p className="text-xs text-slate-500">{new Date(t.date).toLocaleDateString()}</p>
                    </div>
                    <span className="font-semibold shrink-0">
                      {formatCurrency(t.amountMinor / 100, t.currency)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
