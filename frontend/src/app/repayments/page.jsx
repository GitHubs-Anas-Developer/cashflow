'use client';

import { ArrowDownLeft, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { EmptyState } from '@/components/EmptyState';
import { TableSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currencies';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

export default function RepaymentsPage() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId } = useAppSelector((s) => s.auth);
  const [repayments, setRepayments] = useState([]);
  const [filterDir, setFilterDir] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadRepayments = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const res = await api.get('/loans/repayments/all');
      setRepayments(res.data.data || []);
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load repayments' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadRepayments());
  }, [loadRepayments]);

  const visible = repayments.filter((r) =>
    filterDir === 'all' ? true : r.loanId?.direction === filterDir
  );

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#101828] dark:text-white">
              Repayments
            </h1>
            <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">
              Complete history of repayments received from borrowers and payments made to lenders
            </p>
          </div>
          <div className="flex gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'given', label: 'Received' },
              { id: 'borrowed', label: 'Paid' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterDir(tab.id)}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                  filterDir === tab.id
                    ? 'bg-[#082B70] text-white'
                    : 'border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] text-[#667085]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="No repayments recorded"
            description="Record partial or full repayments from Money Given or Money Borrowed to see them here."
          />
        ) : (
          <>
            <div className="space-y-2.5 md:hidden">
              {visible.map((r) => {
                const isReceived = r.loanId?.direction === 'given';
                return (
                  <div
                    key={r._id}
                    className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 shadow-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isReceived
                              ? 'bg-emerald-50 text-[#12B76A] dark:bg-emerald-950/60'
                              : 'bg-rose-50 text-[#F04438] dark:bg-rose-950/60'
                          }`}
                        >
                          {isReceived ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{r.loanId?.personName || 'Contact'}</p>
                          <p className="text-xs text-[#667085] truncate">
                            {new Date(r.date).toLocaleDateString()} · {r.accountId?.name}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-bold tabular-nums shrink-0 ${
                          isReceived ? 'text-[#12B76A]' : 'text-[#F04438]'
                        }`}
                      >
                        {isReceived ? '+' : '-'}
                        {formatCurrency(r.amount, r.currency)}
                      </span>
                    </div>
                    {r.notes && <p className="text-xs text-[#667085]">{r.notes}</p>}
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-hidden rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] shadow-xs">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F9FC] dark:bg-slate-800/50 text-xs uppercase text-[#667085]">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Person / Lender</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Account</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3">Recorded By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EDF5] dark:divide-[#1E2B45]">
                  {visible.map((r) => {
                    const isReceived = r.loanId?.direction === 'given';
                    return (
                      <tr key={r._id} className="hover:bg-[#F7F9FC]/80 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3.5 text-xs text-[#667085]">
                          {new Date(r.date).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3.5 font-semibold">{r.loanId?.personName || '—'}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              isReceived
                                ? 'bg-emerald-50 text-[#12B76A] dark:bg-emerald-950/50'
                                : 'bg-rose-50 text-[#F04438] dark:bg-rose-950/50'
                            }`}
                          >
                            {isReceived ? 'Repayment Received' : 'Repayment Paid'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-[#667085]">{r.accountId?.name}</td>
                        <td
                          className={`px-5 py-3.5 text-right font-bold tabular-nums ${
                            isReceived ? 'text-[#12B76A]' : 'text-[#F04438]'
                          }`}
                        >
                          {isReceived ? '+' : '-'}
                          {formatCurrency(r.amount, r.currency)}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#667085]">{r.createdBy?.name || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
