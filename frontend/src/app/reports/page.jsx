'use client';

import { FileSpreadsheet, FileText, Globe } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import { TableSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currencies';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

export default function ReportsPage() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId } = useAppSelector((s) => s.auth);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const [repRes, budRes] = await Promise.all([
        api.get('/reports/summary', { params }),
        api.get('/budgets'),
      ]);
      setReport(repRes.data.data);
      setBudgets(budRes.data.data || []);
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load reports' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, startDate, endDate, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadReport());
  }, [loadReport]);

  async function handleExport(format) {
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await api.get(`/reports/export/${format}`, {
        params,
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        format === 'excel'
          ? 'cashflow-report.xlsx'
          : format === 'csv'
          ? 'cashflow-report.csv'
          : 'cashflow-report.pdf'
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      dispatch(addToast({ type: 'success', title: `Exported ${format.toUpperCase()} report` }));
    } catch {
      dispatch(addToast({ type: 'error', title: 'Export failed' }));
    }
  }

  const base = report?.baseCurrency || 'USD';

  function applyPreset(preset) {
    const now = new Date();
    const fmt = (d) => d.toISOString().slice(0, 10);
    if (preset === 'daily') {
      const today = fmt(now);
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'weekly') {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      setStartDate(fmt(start));
      setEndDate(fmt(now));
    } else if (preset === 'monthly') {
      setStartDate(fmt(new Date(now.getFullYear(), now.getMonth(), 1)));
      setEndDate(fmt(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    } else if (preset === 'yearly') {
      setStartDate(fmt(new Date(now.getFullYear(), 0, 1)));
      setEndDate(fmt(new Date(now.getFullYear(), 11, 31)));
    } else {
      setStartDate('');
      setEndDate('');
    }
  }

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'daily', label: 'Daily' },
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
            { id: 'yearly', label: 'Yearly' },
            { id: 'all', label: 'All Time' },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p.id)}
              className="rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-[#667085] dark:text-slate-300 hover:border-[#0755E9] hover:text-[#0755E9] transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#101828] dark:text-white">
              Reports & Analytics
            </h1>
            <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">
              Multi-currency, country-wise, category-wise, and budget utilization reports
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full sm:w-auto min-w-0 min-h-[40px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] px-3 py-2 text-sm sm:text-xs"
              aria-label="Report start date"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full sm:w-auto min-w-0 min-h-[40px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] px-3 py-2 text-sm sm:text-xs"
              aria-label="Report end date"
            />
            <button
              onClick={() => handleExport('csv')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-[#101828] dark:text-white hover:border-[#0755E9]"
            >
              <FileText className="h-4 w-4 shrink-0 text-[#0755E9]" /> Export CSV
            </button>
            <button
              onClick={() => handleExport('excel')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl bg-[#12B76A] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" /> Export Excel
            </button>
            <button
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl bg-[#0755E9] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#082B70]"
            >
              <FileText className="h-4 w-4 shrink-0" /> Export PDF
            </button>
          </div>
        </div>

        {loading || !report ? (
          <TableSkeleton rows={6} />
        ) : (
          <div className="space-y-4 sm:space-y-6">
            {/* Interactive Category Spending Chart */}
            {report.byCategory.length > 0 && (
              <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
                <h2 className="text-sm sm:text-base font-bold mb-4">
                  Spending by Category ({base})
                </h2>
                <div className="h-56 sm:h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.byCategory.slice(0, 8)} margin={{ top: 5, right: 5, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF5" vertical={false} />
                      <XAxis dataKey="category" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={52} />
                      <Tooltip />
                      <Bar dataKey="amount" name={`Spent (${base})`} fill="#0755E9" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
                <h2 className="text-sm sm:text-base font-bold mb-4">Category-wise Expenses ({base})</h2>
                <div className="space-y-2.5 tabular-nums">
                  {report.byCategory.length === 0 ? (
                    <p className="text-sm text-[#667085]">No expense data</p>
                  ) : (
                    report.byCategory.map((c) => (
                      <div key={c.category} className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate">
                          {c.category} <span className="text-xs text-[#667085]">({c.count})</span>
                        </span>
                        <span className="font-semibold shrink-0">{formatCurrency(c.amount, base)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
                <h2 className="text-sm sm:text-base font-bold mb-4">Currency-wise Breakdown</h2>
                <div className="space-y-2.5 tabular-nums">
                  {report.byCurrency.length === 0 ? (
                    <p className="text-sm text-[#667085]">No currency data</p>
                  ) : (
                    report.byCurrency.map((c, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 text-sm">
                        <span className="capitalize truncate">
                          {c.currency} ({c.type})
                        </span>
                        <div className="text-right shrink-0">
                          <p className="font-semibold">
                            {formatCurrency(c.nativeAmount, c.currency)}
                          </p>
                          <p className="text-[11px] text-[#667085]">
                            ≈ {formatCurrency(c.baseAmount, base)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
                <h2 className="text-sm sm:text-base font-bold mb-4">Country-wise Report ({base})</h2>
                <div className="space-y-2.5 tabular-nums">
                  {report.byCountry.length === 0 ? (
                    <p className="text-sm text-[#667085]">No country data</p>
                  ) : (
                    report.byCountry.map((c, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 text-sm">
                        <span className="inline-flex items-center gap-1.5 capitalize truncate">
                          <Globe className="h-3.5 w-3.5 shrink-0 text-[#0755E9]" />
                          {c.country} ({c.type})
                        </span>
                        <span className="font-semibold shrink-0">{formatCurrency(c.amount, base)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
                <h2 className="text-sm sm:text-base font-bold mb-4">Budget Utilization</h2>
                <div className="space-y-3">
                  {budgets.length === 0 ? (
                    <p className="text-sm text-[#667085]">No active budgets</p>
                  ) : (
                    budgets.map((b) => (
                      <div key={b._id} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="truncate">{b.name}</span>
                          <span className="tabular-nums shrink-0">{b.percentUsed}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              b.percentUsed >= 90 ? 'bg-[#F04438]' : 'bg-[#0755E9]'
                            }`}
                            style={{ width: `${b.percentUsed}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
