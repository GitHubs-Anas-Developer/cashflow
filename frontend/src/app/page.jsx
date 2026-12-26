'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  Globe2,
  Plus,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import { CardSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currencies';
import { useAppSelector } from '@/store';

const CHART_COLORS = ['#0755E9', '#12B76A', '#F79009', '#6366F1', '#0EA5E9', '#F04438'];

export default function DashboardPage() {
  const { user, activeWorkspaceId, workspaces } = useAppSelector((s) => s.auth);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);

  const [range, setRange] = useState('month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hideBalances, setHideBalances] = useState(false);
  const [greeting, setGreeting] = useState('Welcome back');
  const [todayLabel, setTodayLabel] = useState('');

  useEffect(() => {
    Promise.resolve().then(() => {
      const now = new Date();
      const h = now.getHours();
      setGreeting(h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');
      setTodayLabel(
        now.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      );
    });
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const params = { range };
      if (range === 'custom' && startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
      }
      const [dashRes, budRes] = await Promise.all([
        api.get('/dashboard', { params }),
        api.get('/budgets'),
      ]);
      setData(dashRes.data.data);
      setBudgets(budRes.data.data || []);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, range, startDate, endDate]);

  useEffect(() => {
    Promise.resolve().then(() => loadDashboard());
  }, [loadDashboard]);

  const base = data?.baseCurrency || activeWs?.baseCurrency || 'USD';

  const balanceTrend = useMemo(() => {
    if (!data?.monthlyOverview) return [];
    let running = 0;
    return data.monthlyOverview.map((m) => {
      running += m.income - m.expense;
      return { month: m.month, net: Number(running.toFixed(2)) };
    });
  }, [data]);

  function displayMoney(val, currency = base) {
    if (hideBalances) return '••••••••';
    return formatCurrency(val, currency);
  }

  return (
    <AppShell>
      <div className="space-y-5 sm:space-y-6 min-w-0">
        {/* Welcome Header & Date Filter Bar */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0755E9] dark:text-blue-400">
              {todayLabel || 'CashFlow Private Banking'}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#101828] dark:text-white truncate">
              {greeting}, {user?.name?.split(' ')[0] || 'there'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#667085] dark:text-slate-400">
              {data ? (
                <>
                  Consolidated in <strong>{base}</strong> · FX updated{' '}
                  {new Date(data.fxFetchedAt).toLocaleString()} ({data.fxSource})
                </>
              ) : (
                'Real-time multi-currency cashbook & wealth overview'
              )}
            </p>
          </div>

          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {['today', 'week', 'month', 'year', 'custom'].map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold capitalize transition-all min-h-[36px] ${
                    range === r
                      ? 'bg-[#082B70] text-white shadow-xs'
                      : 'border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] text-[#667085] dark:text-slate-300 hover:border-[#0755E9]/40'
                  }`}
                >
                  {r === 'week' ? 'This Week' : r === 'month' ? 'This Month' : r === 'year' ? 'This Year' : r}
                </button>
              ))}
              <button
                onClick={loadDashboard}
                className="shrink-0 rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-2 text-[#667085] hover:text-[#0755E9] min-h-[36px] min-w-[36px] flex items-center justify-center transition-colors"
                aria-label="Refresh dashboard"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>

            {range === 'custom' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] px-3 py-2 text-sm sm:text-xs"
                  aria-label="Custom start date"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] px-3 py-2 text-sm sm:text-xs"
                  aria-label="Custom end date"
                />
              </div>
            )}
          </div>
        </div>

        {/* Main Balance Hero Card + Subtle Balance Trend */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 min-w-0">
          <div className="lg:col-span-2 rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-5 sm:p-6 shadow-xs flex flex-col justify-between min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
                    Total Consolidated Balance
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] dark:bg-[#172554] px-2 py-0.5 text-[11px] font-semibold text-[#0755E9] dark:text-blue-300">
                    {base}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <p className="text-3xl sm:text-4xl font-bold tracking-tight text-[#101828] dark:text-white tabular-nums break-words">
                    {data ? displayMoney(data.summary.totalBalance) : '—'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setHideBalances((h) => !h)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] text-[#667085] hover:text-[#0755E9] transition-colors"
                    aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
                  >
                    {hideBalances ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#667085]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#12B76A]" />
                  Multi-currency accounts converted via explicit FX rates
                </p>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
                <Link
                  href="/income"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0755E9] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#082B70] transition-colors min-h-[40px]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Income
                </Link>
                <Link
                  href="/expenses"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-[#101828] dark:text-white hover:border-[#0755E9]/40 transition-colors min-h-[40px]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#0755E9]" /> Add Expense
                </Link>
                <Link
                  href="/money-given"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] px-3 py-2 text-xs font-semibold text-[#667085] hover:text-[#101828] dark:hover:text-white transition-colors min-h-[40px]"
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#F79009]" /> Lend
                </Link>
                <Link
                  href="/money-borrowed"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] px-3 py-2 text-xs font-semibold text-[#667085] hover:text-[#101828] dark:hover:text-white transition-colors min-h-[40px]"
                >
                  <ArrowDownLeft className="h-3.5 w-3.5 text-[#F04438]" /> Borrow
                </Link>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-5 shadow-xs min-w-0">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
                6-Month Net Cashflow Trend
              </h2>
              <span className="text-[11px] font-semibold text-[#0755E9]">{base}</span>
            </div>
            <div className="mt-3 h-36 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={balanceTrend} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="netTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0755E9" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0755E9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={48} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="net"
                    name="Cumulative Net"
                    stroke="#0755E9"
                    strokeWidth={2}
                    fill="url(#netTrendFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 6 Refined Financial KPI Cards */}
        {loading || !data ? (
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <SummaryCard
              title="Total Balance"
              value={displayMoney(data.summary.totalBalance)}
              subtitle="All active accounts"
              icon={<Wallet className="h-4 w-4 sm:h-5 sm:w-5 text-[#0755E9]" />}
              accent="bg-[#EFF6FF] dark:bg-[#172554]"
            />
            <SummaryCard
              title="Total Income"
              value={displayMoney(data.summary.totalIncome)}
              subtitle="Selected period earnings"
              icon={<TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-[#12B76A]" />}
              accent="bg-emerald-50 dark:bg-emerald-950/50"
            />
            <SummaryCard
              title="Total Expenses"
              value={displayMoney(data.summary.totalExpenses)}
              subtitle="Selected period spending"
              icon={<TrendingDown className="h-4 w-4 sm:h-5 sm:w-5 text-[#F04438]" />}
              accent="bg-rose-50 dark:bg-rose-950/50"
            />
            <SummaryCard
              title="Money to Receive"
              value={displayMoney(data.summary.moneyToReceive)}
              subtitle="Outstanding receivables"
              icon={<ArrowUpRight className="h-4 w-4 sm:h-5 sm:w-5 text-[#F79009]" />}
              accent="bg-amber-50 dark:bg-amber-950/50"
            />
            <SummaryCard
              title="Money to Pay"
              value={displayMoney(data.summary.moneyToPay)}
              subtitle="Outstanding payables"
              icon={<ArrowDownLeft className="h-4 w-4 sm:h-5 sm:w-5 text-indigo-600" />}
              accent="bg-indigo-50 dark:bg-indigo-950/50"
            />
            <SummaryCard
              title="Net Worth"
              value={displayMoney(data.summary.netWorth)}
              subtitle="Balances + Receivables − Payables"
              icon={<Globe2 className="h-4 w-4 sm:h-5 sm:w-5 text-[#082B70] dark:text-blue-400" />}
              accent="bg-[#F7F9FC] dark:bg-slate-800"
            />
          </div>
        )}

        {/* Charts Row */}
        {data && (
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3 min-w-0">
            <div className="lg:col-span-2 rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-bold text-[#101828] dark:text-white">
                  Income vs Expense (6 Months)
                </h2>
                <span className="text-xs text-[#667085]">{base}</span>
              </div>
              <div className="mt-4 h-56 sm:h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlyOverview} margin={{ top: 5, right: 5, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF5" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={52} />
                    <Tooltip />
                    <Bar dataKey="income" name="Income" fill="#12B76A" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expense" name="Expense" fill="#0755E9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#101828] dark:text-white">
                Category Breakdown
              </h2>
              {data.expenseCategoryBreakdown.length === 0 ? (
                <p className="mt-10 text-center text-sm text-[#667085]">No expenses in this period</p>
              ) : (
                <div className="mt-4 h-56 sm:h-72 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.expenseCategoryBreakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {data.expenseCategoryBreakdown.map((_, idx) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Currency Balances, Country Accounts & Recent Transactions */}
        {data && (
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3 min-w-0">
            <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs space-y-4 min-w-0">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-bold text-[#101828] dark:text-white">
                  Currency-wise Balances
                </h2>
                <Link href="/accounts" className="text-xs font-semibold text-[#0755E9] hover:underline">
                  Manage
                </Link>
              </div>
              {data.currencyBalances.length === 0 ? (
                <p className="text-sm text-[#667085]">No accounts yet</p>
              ) : (
                <div className="space-y-2.5">
                  {data.currencyBalances.map((cb) => (
                    <div
                      key={cb.currency}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/50 px-3.5 py-2.5"
                    >
                      <span className="text-sm font-bold text-[#082B70] dark:text-blue-300">{cb.currency}</span>
                      <div className="text-right min-w-0 tabular-nums">
                        <p className="text-sm font-bold truncate">
                          {displayMoney(cb.nativeBalance, cb.currency)}
                        </p>
                        <p className="text-[11px] text-[#667085] truncate">
                          ≈ {displayMoney(cb.baseBalance)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <h3 className="pt-2 text-xs font-bold uppercase tracking-wider text-[#667085]">
                Country-wise Accounts
              </h3>
              <div className="space-y-2">
                {data.countryAccounts.map((ca) => (
                  <div key={ca.country} className="flex items-center justify-between gap-2 text-sm tabular-nums">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Globe2 className="h-3.5 w-3.5 shrink-0 text-[#0755E9]" />
                      <span>{ca.country} ({ca.count})</span>
                    </span>
                    <span className="font-semibold shrink-0">{displayMoney(ca.baseBalance)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-3 sm:mb-4">
                <h2 className="text-sm sm:text-base font-bold text-[#101828] dark:text-white">
                  Recent Transactions
                </h2>
                <Link href="/transactions" className="text-xs font-semibold text-[#0755E9] hover:underline">
                  View all
                </Link>
              </div>
              {data.recentTransactions.length === 0 ? (
                <p className="text-sm text-[#667085]">No recent transactions recorded.</p>
              ) : (
                <div className="divide-y divide-[#E8EDF5] dark:divide-[#1E2B45]">
                  {data.recentTransactions.map((tx) => (
                    <div key={tx._id} className="flex items-center justify-between gap-3 py-3 min-w-0">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#101828] dark:text-slate-100 truncate">
                          {tx.description}
                        </p>
                        <p className="text-xs text-[#667085] truncate">
                          {tx.categoryName} · {new Date(tx.date).toLocaleDateString()}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-bold shrink-0 tabular-nums ${
                          tx.type === 'income' ? 'text-[#12B76A]' : 'text-[#F04438]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {displayMoney(tx.amount, tx.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Outstanding Receivables, Upcoming Payables & Monthly Budget Progress */}
        {data && (
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3 min-w-0">
            <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm sm:text-base font-bold text-[#101828] dark:text-white">
                  Outstanding Receivables
                </h2>
                <Link href="/money-given" className="text-xs font-semibold text-[#0755E9] hover:underline">
                  View all
                </Link>
              </div>
              {data.outstandingReceivables?.length === 0 ? (
                <p className="text-sm text-[#667085]">No pending receivables.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.outstandingReceivables.map((r) => (
                    <div key={r._id} className="flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{r.personName}</p>
                        <p className="text-[11px] text-[#667085]">
                          {r.dueDate ? `Due ${new Date(r.dueDate).toLocaleDateString()}` : r.status}
                        </p>
                      </div>
                      <span className="font-bold text-[#12B76A] shrink-0 tabular-nums">
                        {displayMoney(r.remaining, r.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm sm:text-base font-bold text-[#101828] dark:text-white">
                  Upcoming Payments (Payables)
                </h2>
                <Link href="/money-borrowed" className="text-xs font-semibold text-[#0755E9] hover:underline">
                  View all
                </Link>
              </div>
              {data.upcomingPayments?.length === 0 ? (
                <p className="text-sm text-[#667085]">No pending payables.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.upcomingPayments.map((p) => (
                    <div key={p._id} className="flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{p.personName}</p>
                        <p className="text-[11px] text-[#667085]">
                          {p.dueDate ? `Due ${new Date(p.dueDate).toLocaleDateString()}` : p.status}
                        </p>
                      </div>
                      <span className="font-bold text-[#F04438] shrink-0 tabular-nums">
                        {displayMoney(p.remaining, p.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm sm:text-base font-bold text-[#101828] dark:text-white">
                  Budget Progress
                </h2>
                <Link href="/budgets" className="text-xs font-semibold text-[#0755E9] hover:underline">
                  Manage
                </Link>
              </div>
              {budgets.length === 0 ? (
                <p className="text-sm text-[#667085]">No active budgets configured.</p>
              ) : (
                <div className="space-y-3">
                  {budgets.slice(0, 4).map((b) => (
                    <div key={b._id} className="space-y-1">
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
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {data && (
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2 min-w-0">
            <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm sm:text-base font-bold text-[#101828] dark:text-white">
                  Upcoming Bills & Recurring
                </h2>
                <Link href="/recurring" className="text-xs font-semibold text-[#0755E9] hover:underline">
                  Manage
                </Link>
              </div>
              {!data.upcomingBills?.length ? (
                <p className="text-sm text-[#667085]">No upcoming recurring bills scheduled.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.upcomingBills.map((bill) => (
                    <div key={bill._id} className="flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{bill.title}</p>
                        <p className="text-[11px] text-[#667085]">
                          Due {new Date(bill.nextDueDate).toLocaleDateString()} · {bill.frequency}
                        </p>
                      </div>
                      <span
                        className={`font-bold shrink-0 tabular-nums ${
                          bill.type === 'income' ? 'text-[#12B76A]' : 'text-[#101828] dark:text-white'
                        }`}
                      >
                        {bill.type === 'income' ? '+' : '-'}
                        {displayMoney(bill.amount, bill.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm sm:text-base font-bold text-[#101828] dark:text-white">
                  Savings Progress
                </h2>
                <Link href="/savings" className="text-xs font-semibold text-[#0755E9] hover:underline">
                  View all
                </Link>
              </div>
              {!data.savingsGoals?.length ? (
                <p className="text-sm text-[#667085]">No active savings goals yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.savingsGoals.map((g) => (
                    <div key={g._id} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span className="truncate">{g.name}</span>
                        <span className="tabular-nums shrink-0">
                          {displayMoney(g.saved, g.currency)} / {displayMoney(g.target, g.currency)} ({g.percentComplete}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            g.status === 'completed' ? 'bg-[#12B76A]' : 'bg-[#0755E9]'
                          }`}
                          style={{ width: `${g.percentComplete}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function SummaryCard({ title, value, subtitle, icon, accent }) {
  return (
    <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#667085] truncate">
          {title}
        </span>
        <div className={`flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl ${accent}`}>
          {icon}
        </div>
      </div>
      <p className="mt-2.5 text-lg sm:text-2xl font-bold tracking-tight text-[#101828] dark:text-white tabular-nums break-words">
        {value}
      </p>
      <p className="mt-1 text-[11px] sm:text-xs text-[#667085] dark:text-slate-400 truncate">{subtitle}</p>
    </div>
  );
}
