'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Edit2,
  Globe,
  Paperclip,
  Plus,
  Receipt,
  Repeat,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api } from '@/lib/api';
import { formatCurrency, getAllCurrencies } from '@/lib/currencies';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';
import { ConfirmDialog } from './ConfirmDialog';
import { CountrySelect } from './CountrySelect';
import { CurrencySelect } from './CurrencySelect';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './Skeleton';

const txFormSchema = z.object({
  accountId: z.string().min(1, 'Account is required'),
  toAccountId: z.string().optional(),
  type: z.enum(['income', 'expense', 'transfer']),
  categoryName: z.string().min(1, 'Category is required'),
  subcategory: z.string().optional(),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  currency: z.string().length(3),
  paymentMethod: z.enum(['cash', 'bank_transfer', 'card', 'upi', 'wallet', 'cheque', 'other']),
  date: z.string().min(1),
  description: z.string().min(1, 'Description is required').max(250),
  notes: z.string().optional(),
  personId: z.string().optional(),
  isRecurring: z.boolean().default(false),
  recurringFrequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
  country: z.string().length(2),
});

export function TransactionModuleView({
  moduleFilter,
  title,
  subtitle,
  defaultType = 'expense',
  showMarriageBudget = false,
}) {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId, workspaces } = useAppSelector((s) => s.auth);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const baseCurrency = activeWs?.baseCurrency || 'USD';
  const canEdit = activeWs?.role !== 'viewer';
  const allCurrencies = useMemo(() => getAllCurrencies(), []);

  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [people, setPeople] = useState([]);
  const [marriageBudget, setMarriageBudget] = useState(null);
  const [loading, setLoading] = useState(true);

  // Advanced Filters & Sort
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterAccount, setFilterAccount] = useState('');
  const [filterCurrency, setFilterCurrency] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [detailTx, setDetailTx] = useState(null);

  // Modal & Attachments
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [liveRate, setLiveRate] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(txFormSchema),
    defaultValues: {
      type: defaultType,
      paymentMethod: 'bank_transfer',
      date: '',
      currency: baseCurrency,
      country: activeWs?.country || 'US',
      isRecurring: false,
      personId: '',
    },
  });

  const watchedCurrency = watch('currency');
  const watchedType = watch('type');
  const watchedRecurring = watch('isRecurring');
  const watchedAmount = watch('amount');

  useEffect(() => {
    if (!modalOpen || !watchedCurrency || watchedCurrency === baseCurrency) {
      setLiveRate(null);
      return;
    }
    api
      .get('/fx/convert', { params: { from: watchedCurrency, to: baseCurrency, amount: 1 } })
      .then((res) => setLiveRate(res.data?.data?.rate ?? null))
      .catch(() => setLiveRate(null));
  }, [modalOpen, watchedCurrency, baseCurrency]);

  const fetchData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const params = { page: String(page), limit: '25' };
      if (moduleFilter !== 'all') params.module = moduleFilter;
      if (search) params.search = search;
      if (filterCategory) params.categoryName = filterCategory;
      if (filterAccount) params.accountId = filterAccount;
      if (filterCurrency) params.currency = filterCurrency;
      if (filterType) params.type = filterType;
      if (filterStartDate) params.startDate = filterStartDate;
      if (filterEndDate) params.endDate = filterEndDate;

      const catModule = moduleFilter === 'all' ? undefined : moduleFilter;

      const [txRes, accRes, catRes, pplRes, budgetRes] = await Promise.all([
        api.get('/transactions', { params }),
        api.get('/accounts'),
        api.get('/categories', { params: catModule ? { module: catModule } : {} }),
        api.get('/people'),
        showMarriageBudget ? api.get('/budgets') : Promise.resolve(null),
      ]);

      setTransactions(txRes.data.data || []);
      setTotalPages(txRes.data.meta?.totalPages || 1);
      setTotalRecords(txRes.data.meta?.total || 0);
      setAccounts(accRes.data.data || []);
      setCategories(catRes.data.data || []);
      setPeople(pplRes.data.data || []);

      if (showMarriageBudget && budgetRes?.data?.data) {
        const mb = budgetRes.data.data.find((b) => b.module === 'marriage');
        setMarriageBudget(mb || null);
      }
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load transactions' }));
    } finally {
      setLoading(false);
    }
  }, [
    activeWorkspaceId,
    moduleFilter,
    search,
    filterCategory,
    filterAccount,
    filterCurrency,
    filterType,
    filterStartDate,
    filterEndDate,
    page,
    showMarriageBudget,
    dispatch,
  ]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const sortedTransactions = useMemo(() => {
    const list = [...transactions];
    list.sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.date) - new Date(b.date);
      if (sortBy === 'amount_desc') return b.baseAmount - a.baseAmount;
      if (sortBy === 'amount_asc') return a.baseAmount - b.baseAmount;
      return new Date(b.date) - new Date(a.date);
    });
    return list;
  }, [transactions, sortBy]);

  function openCreateModal() {
    setEditingTx(null);
    setAttachments([]);
    const defaultAcc = accounts[0];
    reset({
      accountId: defaultAcc?._id || '',
      type: defaultType,
      categoryName: categories[0]?.name || '',
      subcategory: '',
      amount: '',
      currency: defaultAcc?.currency || baseCurrency,
      paymentMethod: 'bank_transfer',
      date: new Date().toISOString().slice(0, 10),
      description: '',
      notes: '',
      personId: '',
      isRecurring: false,
      country: defaultAcc?.country || activeWs?.country || 'US',
    });
    setModalOpen(true);
  }

  function openEditModal(tx) {
    setEditingTx(tx);
    setAttachments(tx.attachments || []);
    const accId = typeof tx.accountId === 'string' ? tx.accountId : tx.accountId._id;
    const pId = typeof tx.personId === 'object' ? tx.personId?._id : tx.personId || '';
    reset({
      accountId: accId,
      type: tx.type,
      categoryName: tx.categoryName,
      subcategory: tx.subcategory || '',
      amount: tx.amount,
      currency: tx.currency,
      paymentMethod: tx.paymentMethod,
      date: tx.date.slice(0, 10),
      description: tx.description,
      notes: tx.notes || '',
      personId: pId,
      isRecurring: tx.isRecurring,
      recurringFrequency: tx.recurringFrequency || undefined,
      country: tx.country || activeWs?.country || 'US',
    });
    setModalOpen(true);
  }

  function handleFileAttachment(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      dispatch(addToast({ type: 'error', title: 'Attachment must be under 1 MB' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachments((prev) => [
        ...prev,
        { name: file.name, url: String(reader.result || ''), mimeType: file.type },
      ]);
    };
    reader.readAsDataURL(file);
  }

  async function onSubmit(values) {
    setSubmitting(true);
    try {
      const targetModule =
        moduleFilter === 'all'
          ? values.type === 'transfer'
            ? 'transfer'
            : values.type
          : moduleFilter;

      const payload = {
        ...values,
        personId: values.personId || undefined,
        attachments,
      };

      if (editingTx) {
        await api.patch(`/transactions/${editingTx._id}`, {
          ...payload,
          module: editingTx.module,
        });
        dispatch(addToast({ type: 'success', title: 'Transaction updated' }));
      } else {
        await api.post('/transactions', {
          ...payload,
          module: targetModule,
        });
        dispatch(addToast({ type: 'success', title: 'Transaction recorded' }));
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      const msg = err?.response?.data?.message || 'Operation failed';
      dispatch(addToast({ type: 'error', title: msg }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddCustomCategory() {
    if (!newCategoryName.trim()) return;
    const targetMod = moduleFilter === 'all' ? defaultType : moduleFilter;
    try {
      const res = await api.post('/categories', {
        name: newCategoryName.trim(),
        module: targetMod,
      });
      setCategories((prev) => [...prev, res.data.data]);
      setValue('categoryName', res.data.data.name);
      setNewCategoryName('');
      dispatch(addToast({ type: 'success', title: 'Category added' }));
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not add category' }));
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/transactions/${deleteTarget._id}`);
      dispatch(addToast({ type: 'success', title: 'Transaction deleted' }));
      setDeleteTarget(null);
      fetchData();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to delete transaction' }));
    } finally {
      setSubmitting(false);
    }
  }

  const totalBase = sortedTransactions.reduce(
    (sum, t) => sum + (t.type === 'income' ? t.baseAmount : -t.baseAmount),
    0
  );

  function renderTypeIcon(type) {
    if (type === 'income') {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#12B76A]">
          <TrendingUp className="h-4 w-4" />
        </div>
      );
    }
    if (type === 'transfer') {
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] dark:bg-[#172554] text-[#0755E9]">
          <ArrowLeftRight className="h-4 w-4" />
        </div>
      );
    }
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/60 text-[#F04438]">
        <TrendingDown className="h-4 w-4" />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#101828] dark:text-white">{title}</h1>
          <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">{subtitle}</p>
        </div>
        {canEdit && (
          <button
            onClick={openCreateModal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0755E9] px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white shadow-xs hover:bg-[#082B70] transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add {defaultType === 'income' ? 'Income' : 'Transaction'}
          </button>
        )}
      </div>

      {showMarriageBudget && (
        <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs">
          {marriageBudget ? (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#667085]">
                    Total Marriage Budget
                  </p>
                  <p className="text-xl font-bold text-[#101828] dark:text-white tabular-nums">
                    {formatCurrency(marriageBudget.limit, baseCurrency)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-4 sm:gap-6 text-sm tabular-nums">
                  <div>
                    <span className="text-[#667085]">Spent: </span>
                    <span className="font-semibold text-[#F04438]">
                      {formatCurrency(marriageBudget.spent, baseCurrency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#667085]">Remaining: </span>
                    <span className="font-semibold text-[#12B76A]">
                      {formatCurrency(marriageBudget.remaining, baseCurrency)}
                    </span>
                  </div>
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#0755E9] transition-all"
                  style={{ width: `${marriageBudget.percentUsed}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#667085]">
              No marriage budget configured yet. Create a &quot;Marriage&quot; budget in the Budgets module to track total vs remaining wedding budget.
            </p>
          )}
        </div>
      )}

      {/* Search, Sort & Advanced Filters */}
      <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-3.5 sm:p-4 space-y-3 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-3 h-4 w-4 text-[#667085]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, category, notes..."
              className="w-full min-h-[42px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/70 pl-9 pr-3 py-2 text-base sm:text-sm focus:border-[#0755E9] focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1 sm:w-44">
              <ArrowUpDown className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#667085]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:border-[#0755E9] focus:outline-none"
                aria-label="Sort transactions"
              >
                <option value="date_desc">Newest First</option>
                <option value="date_asc">Oldest First</option>
                <option value="amount_desc">Highest Amount</option>
                <option value="amount_asc">Lowest Amount</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={`inline-flex items-center gap-1.5 min-h-[42px] rounded-xl border px-3.5 text-xs font-semibold transition-colors shrink-0 ${
                showFilters
                  ? 'border-[#0755E9] bg-[#EFF6FF] dark:bg-[#172554] text-[#0755E9]'
                  : 'border-[#E8EDF5] dark:border-[#1E2B45] text-[#667085] hover:text-[#101828]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-[#E8EDF5] dark:border-[#1E2B45] sm:grid-cols-2 lg:grid-cols-3">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/70 px-3 py-2 text-sm"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterAccount}
              onChange={(e) => setFilterAccount(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/70 px-3 py-2 text-sm"
            >
              <option value="">All Accounts</option>
              {accounts.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>

            <select
              value={filterCurrency}
              onChange={(e) => setFilterCurrency(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/70 px-3 py-2 text-sm"
            >
              <option value="">All Currencies</option>
              {allCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>

            {moduleFilter === 'all' && (
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/70 px-3 py-2 text-sm"
              >
                <option value="">All Types</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
                <option value="transfer">Transfer</option>
              </select>
            )}

            <input
              type="date"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
              className="w-full min-w-0 min-h-[40px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/70 px-3 py-2 text-sm"
              aria-label="Start date"
            />
            <input
              type="date"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
              className="w-full min-w-0 min-h-[40px] rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/70 px-3 py-2 text-sm"
              aria-label="End date"
            />
          </div>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : sortedTransactions.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No transactions found"
          description="Record your first entry to see real-time multi-currency balances and analytics."
          actionLabel={canEdit ? 'Add Transaction' : undefined}
          onAction={canEdit ? openCreateModal : undefined}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] px-4 py-3 text-xs font-medium text-[#667085]">
            <span>
              {totalRecords} total · Page {page} of {totalPages}
            </span>
            <span className="tabular-nums">
              Page Net in {baseCurrency}:{' '}
              <strong className={totalBase >= 0 ? 'text-[#12B76A]' : 'text-[#F04438]'}>
                {formatCurrency(totalBase, baseCurrency)}
              </strong>
            </span>
          </div>

          {/* Mobile Card View */}
          <div className="space-y-2.5 md:hidden">
            {sortedTransactions.map((tx) => {
              const acc = typeof tx.accountId === 'object' ? tx.accountId : null;
              return (
                <div
                  key={tx._id}
                  className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {renderTypeIcon(tx.type)}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 font-semibold text-sm text-[#101828] dark:text-slate-100">
                          {tx.country && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#F7F9FC] dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-[#667085] shrink-0">
                              <Globe className="h-2.5 w-2.5" /> {tx.country}
                            </span>
                          )}
                          <span className="truncate">{tx.description}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#667085] truncate">
                          {new Date(tx.date).toLocaleDateString()} · {acc?.name || 'Account'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p
                        className={`text-sm font-bold ${
                          tx.type === 'income'
                            ? 'text-[#12B76A]'
                            : tx.type === 'expense'
                            ? 'text-[#F04438]'
                            : 'text-[#0755E9]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                        {formatCurrency(tx.amount, tx.currency)}
                      </p>
                      {tx.currency !== tx.baseCurrency && (
                        <p className="text-[11px] text-[#667085]">
                          ≈ {formatCurrency(tx.baseAmount, tx.baseCurrency)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E8EDF5] dark:border-[#1E2B45]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="inline-flex rounded-full bg-[#F7F9FC] dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-[#667085] dark:text-slate-300 truncate">
                        {tx.categoryName}
                        {tx.subcategory ? ` / ${tx.subcategory}` : ''}
                      </span>
                      {tx.isRecurring && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EFF6FF] dark:bg-[#172554] px-2 py-0.5 text-[10px] font-semibold text-[#0755E9]">
                          <Repeat className="h-3 w-3" /> Recurring
                        </span>
                      )}
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => openEditModal(tx)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-[#667085] hover:bg-[#F7F9FC] dark:hover:bg-slate-800 hover:text-[#0755E9]"
                          aria-label="Edit transaction"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(tx)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-[#667085] hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-[#F04438]"
                          aria-label="Delete transaction"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F9FC] dark:bg-slate-800/50 text-xs uppercase tracking-wider text-[#667085]">
                  <tr>
                    <th className="px-5 py-3">Transaction</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Account</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3 text-right">Base ({baseCurrency})</th>
                    <th className="px-5 py-3">Status</th>
                    {canEdit && <th className="px-5 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EDF5] dark:divide-[#1E2B45]">
                  {sortedTransactions.map((tx) => {
                    const acc = typeof tx.accountId === 'object' ? tx.accountId : null;
                    return (
                      <tr
                        key={tx._id}
                        onClick={() => setDetailTx(tx)}
                        className="cursor-pointer hover:bg-[#F7F9FC]/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            {renderTypeIcon(tx.type)}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-semibold text-[#101828] dark:text-slate-100">
                                {tx.country && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-[#F7F9FC] dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-[#667085] shrink-0">
                                    <Globe className="h-2.5 w-2.5" /> {tx.country}
                                  </span>
                                )}
                                <span className="truncate max-w-[220px]">{tx.description}</span>
                              </div>
                              <p className="text-xs text-[#667085]">
                                {tx.createdBy?.name ? `By ${tx.createdBy.name}` : 'Recorded'}
                                {tx.attachments?.length > 0 ? ` · ${tx.attachments.length} file(s)` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#667085]">
                          {new Date(tx.date).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex rounded-full bg-[#F7F9FC] dark:bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-[#101828] dark:text-slate-300">
                            {tx.categoryName}
                            {tx.subcategory ? ` / ${tx.subcategory}` : ''}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-[#667085] dark:text-slate-300">
                          {acc?.name || 'Account'}
                        </td>
                        <td
                          className={`whitespace-nowrap px-5 py-3.5 text-right font-bold tabular-nums ${
                            tx.type === 'income'
                              ? 'text-[#12B76A]'
                              : tx.type === 'expense'
                              ? 'text-[#F04438]'
                              : 'text-[#0755E9]'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatCurrency(tx.amount, tx.currency)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs text-[#667085] tabular-nums">
                          {formatCurrency(tx.baseAmount, tx.baseCurrency)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 text-[11px] font-semibold text-[#12B76A]">
                            {tx.isRecurring ? 'Recurring' : 'Cleared'}
                          </span>
                        </td>
                        {canEdit && (
                          <td
                            className="whitespace-nowrap px-5 py-3.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => openEditModal(tx)}
                                className="rounded-lg p-1.5 text-[#667085] hover:bg-[#EFF6FF] dark:hover:bg-slate-800 hover:text-[#0755E9]"
                                aria-label="Edit transaction"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget(tx)}
                                className="rounded-lg p-1.5 text-[#667085] hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-[#F04438]"
                                aria-label="Delete transaction"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] px-4 py-3 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-xl border border-[#E8EDF5] dark:border-slate-700 px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="font-medium text-[#667085]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-xl border border-[#E8EDF5] dark:border-slate-700 px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Transaction Details Modal */}
      {detailTx && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[88dvh] w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8EDF5] dark:border-[#1E2B45] pb-3">
              <h3 className="text-base font-bold">Transaction Details</h3>
              <button onClick={() => setDetailTx(null)} className="rounded-xl p-1 text-[#667085]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#667085]">Description</span>
                <span className="font-semibold text-right">{detailTx.description}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Original Amount</span>
                <span className="font-bold tabular-nums">{formatCurrency(detailTx.amount, detailTx.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Converted ({detailTx.baseCurrency})</span>
                <span className="font-semibold tabular-nums">{formatCurrency(detailTx.baseAmount, detailTx.baseCurrency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">FX Rate</span>
                <span className="tabular-nums">{detailTx.exchangeRateToBase}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Payment Method</span>
                <span className="capitalize">{detailTx.paymentMethod?.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Created By</span>
                <span>{detailTx.createdBy?.name || '—'}</span>
              </div>
              {detailTx.updatedBy?.name && (
                <div className="flex justify-between">
                  <span className="text-[#667085]">Last Updated By</span>
                  <span>{detailTx.updatedBy.name}</span>
                </div>
              )}
              {detailTx.notes && (
                <div className="pt-2 border-t border-[#E8EDF5] dark:border-[#1E2B45]">
                  <p className="text-xs font-semibold text-[#667085] mb-1">Notes</p>
                  <p className="text-xs">{detailTx.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Polished Add/Edit Transaction Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[92dvh] w-full sm:max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8EDF5] dark:border-[#1E2B45] pb-3 sm:pb-4">
              <h2 className="text-lg font-bold text-[#101828] dark:text-white">
                {editingTx ? 'Edit Transaction' : `New ${title}`}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#667085] hover:bg-[#F7F9FC] dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-4 sm:mt-5 space-y-4">
              {moduleFilter === 'all' && !editingTx && (
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#F7F9FC] dark:bg-slate-800/80 p-1">
                  {['expense', 'income', 'transfer'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setValue('type', t)}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold capitalize transition-all ${
                        watchedType === t
                          ? 'bg-white dark:bg-[#0F172A] text-[#0755E9] shadow-xs'
                          : 'text-[#667085] hover:text-[#101828]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                    Amount
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    placeholder="0.00"
                    {...register('amount')}
                    className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-lg font-bold tabular-nums focus:border-[#0755E9] focus:outline-none"
                  />
                  {errors.amount && (
                    <p className="mt-1 text-xs text-[#F04438]">{errors.amount.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                    Currency
                  </label>
                  <CurrencySelect
                    value={watchedCurrency}
                    onChange={(val) => setValue('currency', val)}
                    className="min-h-[44px] text-base sm:text-sm"
                  />
                </div>
              </div>

              {liveRate && watchedCurrency !== baseCurrency && (
                <div className="flex items-center justify-between rounded-xl bg-[#EFF6FF] dark:bg-[#172554] px-3.5 py-2 text-xs font-medium text-[#082B70] dark:text-blue-200 tabular-nums">
                  <span>
                    1 {watchedCurrency} = {liveRate} {baseCurrency}
                  </span>
                  {Number(watchedAmount) > 0 && (
                    <strong>
                      ≈ {formatCurrency(Number(watchedAmount) * liveRate, baseCurrency)}
                    </strong>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                    Account
                  </label>
                  <select
                    {...register('accountId')}
                    onChange={(e) => {
                      setValue('accountId', e.target.value);
                      const acc = accounts.find((a) => a._id === e.target.value);
                      if (acc) {
                        setValue('currency', acc.currency);
                        setValue('country', acc.country);
                      }
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm"
                  >
                    <option value="">Select account</option>
                    {accounts.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name} ({a.currency})
                      </option>
                    ))}
                  </select>
                  {errors.accountId && (
                    <p className="mt-1 text-xs text-[#F04438]">{errors.accountId.message}</p>
                  )}
                </div>

                {watchedType === 'transfer' ? (
                  <div>
                    <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                      Destination Account
                    </label>
                    <select
                      {...register('toAccountId')}
                      className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm"
                    >
                      <option value="">Select destination</option>
                      {accounts.map((a) => (
                        <option key={a._id} value={a._id}>
                          {a.name} ({a.currency})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      {...register('date')}
                      className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    {...register('categoryName')}
                    className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm"
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <div className="mt-1.5 flex gap-1.5">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="New custom category..."
                      className="flex-1 min-w-0 rounded-lg border border-[#E8EDF5] dark:border-slate-700 px-2.5 py-1.5 text-sm sm:text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomCategory}
                      className="rounded-lg bg-[#F7F9FC] dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold hover:bg-slate-200 shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                    Person / Contact (Optional)
                  </label>
                  <select
                    {...register('personId')}
                    className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm"
                  >
                    <option value="">None</option>
                    {people.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    {...register('paymentMethod')}
                    className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm"
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="upi">UPI</option>
                    <option value="wallet">Digital Wallet</option>
                    <option value="cheque">Cheque</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                    Country
                  </label>
                  <CountrySelect
                    value={watch('country')}
                    onChange={(code) => setValue('country', code)}
                    className="min-h-[44px] text-base sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  {...register('description')}
                  placeholder="What was this transaction for?"
                  className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm"
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-[#F04438]">{errors.description.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  {...register('notes')}
                  className="w-full rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#667085] dark:text-slate-300 mb-1">
                  Attachments (Receipts / Invoices)
                </label>
                <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#E8EDF5] dark:border-slate-700 px-3 py-2 text-xs font-medium text-[#667085] hover:border-[#0755E9] hover:text-[#0755E9]">
                  <Paperclip className="h-4 w-4" />
                  <span>Attach receipt image or PDF (max 1 MB)</span>
                  <input type="file" accept="image/*,.pdf" onChange={handleFileAttachment} className="hidden" />
                </label>
                {attachments.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {attachments.map((att, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] dark:bg-[#172554] px-2.5 py-1 text-xs font-medium text-[#0755E9]"
                      >
                        <span className="truncate max-w-[140px]">{att.name}</span>
                        <button
                          type="button"
                          onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-[#101828] dark:text-slate-300 min-h-[36px]">
                  <input type="checkbox" {...register('isRecurring')} className="h-4 w-4 rounded" />
                  Recurring transaction
                </label>
                {watchedRecurring && (
                  <select
                    {...register('recurringFrequency')}
                    className="rounded-xl border border-[#E8EDF5] dark:border-slate-700 px-3 py-1.5 text-sm sm:text-xs"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="weekly">Weekly</option>
                    <option value="daily">Daily</option>
                    <option value="yearly">Yearly</option>
                  </select>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 border-t border-[#E8EDF5] dark:border-[#1E2B45] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 px-4 py-2 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto min-h-[44px] rounded-xl bg-[#0755E9] px-5 py-2 text-sm font-semibold text-white hover:bg-[#082B70] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editingTx ? 'Update' : 'Save Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Transaction"
        description={`Are you sure you want to delete "${deleteTarget?.description}"? Account balances will be recalculated automatically.`}
        confirmLabel="Delete"
        loading={submitting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
