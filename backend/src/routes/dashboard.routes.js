const { Router } = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const { requireWorkspace } = require('../middleware/workspace');
const { Account } = require('../models/Account');
const { Loan } = require('../models/Loan');
const { RecurringTransaction } = require('../models/RecurringTransaction');
const { SavingsGoal } = require('../models/SavingsGoal');
const { Transaction } = require('../models/Transaction');
const { getExchangeRates } = require('../services/fx.service');
const { convertMinorUnits, fromMinorUnits } = require('../utils/money');

const router = Router();
router.use(requireAuth);

function resolveDateRange(range, startDate, endDate) {
  const now = new Date();
  let start = new Date(now.getFullYear(), now.getMonth(), 1);
  let end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  if (range === 'today') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  } else if (range === 'week') {
    const day = now.getDay();
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day, 0, 0, 0, 0);
    end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
  } else if (range === 'year') {
    start = new Date(now.getFullYear(), 0, 1);
    end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
  } else if (range === 'custom' && startDate && endDate) {
    start = new Date(startDate);
    end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
  }

  return { start, end };
}

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const workspaceId = new mongoose.Types.ObjectId(req.workspace.id);
  const baseCurrency = req.workspace.baseCurrency;
  const { range = 'month', startDate, endDate } = req.query;
  const { start, end } = resolveDateRange(range, startDate, endDate);

  const [accounts, loans, periodTxs, recentTxs, fx, savingsGoals, recurringItems] = await Promise.all([
    Account.find({ workspaceId, isArchived: false }).lean(),
    Loan.find({ workspaceId, status: { $ne: 'paid' } }).lean(),
    Transaction.find({
      workspaceId,
      date: { $gte: start, $lte: end },
      type: { $in: ['income', 'expense'] },
    }).lean(),
    Transaction.find({ workspaceId })
      .populate('accountId', 'name currency type')
      .populate('createdBy', 'name')
      .sort({ date: -1, createdAt: -1 })
      .limit(8)
      .lean(),
    getExchangeRates(baseCurrency),
    SavingsGoal.find({ workspaceId, status: { $ne: 'paused' } })
      .sort({ targetDate: 1, createdAt: -1 })
      .lean(),
    RecurringTransaction.find({ workspaceId, isActive: true })
      .populate('accountId', 'name currency')
      .sort({ nextDueDate: 1 })
      .limit(6)
      .lean(),
  ]);

  let totalBalanceMinor = 0;
  const currencyBalancesMap = new Map();
  const countryAccountsMap = new Map();

  for (const acc of accounts) {
    const accCur = acc.currency.toUpperCase();
    const baseToAcc = fx.rates[accCur] || 1;
    const accToBaseRate = accCur === baseCurrency ? 1 : 1 / baseToAcc;
    const baseMinor = convertMinorUnits(acc.balanceMinor, accCur, baseCurrency, accToBaseRate);
    totalBalanceMinor += baseMinor;

    const curEntry = currencyBalancesMap.get(accCur) || { currency: accCur, nativeMinor: 0, baseMinor: 0 };
    curEntry.nativeMinor += acc.balanceMinor;
    curEntry.baseMinor += baseMinor;
    currencyBalancesMap.set(accCur, curEntry);

    const countryEntry = countryAccountsMap.get(acc.country) || { country: acc.country, count: 0, baseMinor: 0 };
    countryEntry.count += 1;
    countryEntry.baseMinor += baseMinor;
    countryAccountsMap.set(acc.country, countryEntry);
  }

  let totalIncomeBaseMinor = 0;
  let totalExpenseBaseMinor = 0;
  const expenseByCategory = new Map();

  for (const tx of periodTxs) {
    if (tx.type === 'income') {
      totalIncomeBaseMinor += tx.baseAmountMinor;
    } else if (tx.type === 'expense') {
      totalExpenseBaseMinor += tx.baseAmountMinor;
      expenseByCategory.set(
        tx.categoryName,
        (expenseByCategory.get(tx.categoryName) || 0) + tx.baseAmountMinor
      );
    }
  }

  let receivablesBaseMinor = 0;
  let payablesBaseMinor = 0;
  const outstandingReceivables = [];
  const upcomingPayments = [];

  for (const loan of loans) {
    const cur = loan.currency.toUpperCase();
    const baseToLoan = fx.rates[cur] || 1;
    const loanToBase = cur === baseCurrency ? 1 : 1 / baseToLoan;
    const remBaseMinor = convertMinorUnits(loan.remainingMinor, cur, baseCurrency, loanToBase);

    if (loan.direction === 'given') {
      receivablesBaseMinor += remBaseMinor;
      outstandingReceivables.push({
        _id: loan._id,
        personName: loan.personName,
        currency: cur,
        remaining: fromMinorUnits(loan.remainingMinor, cur),
        dueDate: loan.dueDate,
        status: loan.status,
      });
    } else {
      payablesBaseMinor += remBaseMinor;
      upcomingPayments.push({
        _id: loan._id,
        personName: loan.personName,
        currency: cur,
        remaining: fromMinorUnits(loan.remainingMinor, cur),
        dueDate: loan.dueDate,
        status: loan.status,
      });
    }
  }

  const netWorthBaseMinor = totalBalanceMinor + receivablesBaseMinor - payablesBaseMinor;

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  const monthlyAgg = await Transaction.aggregate([
    {
      $match: {
        workspaceId,
        date: { $gte: sixMonthsAgo },
        type: { $in: ['income', 'expense'] },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' },
          type: '$type',
        },
        totalBaseMinor: { $sum: '$baseAmountMinor' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
  ]);

  const monthMap = new Map();
  for (let i = 0; i < 6; i++) {
    const d = new Date(sixMonthsAgo.getFullYear(), sixMonthsAgo.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
    monthMap.set(key, { month: label, income: 0, expense: 0 });
  }
  for (const row of monthlyAgg) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    const entry = monthMap.get(key);
    if (entry) {
      const val = fromMinorUnits(row.totalBaseMinor, baseCurrency);
      if (row._id.type === 'income') entry.income = val;
      if (row._id.type === 'expense') entry.expense = val;
    }
  }

  res.json({
    success: true,
    data: {
      baseCurrency,
      fxFetchedAt: fx.fetchedAt,
      fxSource: fx.source,
      summary: {
        totalBalance: fromMinorUnits(totalBalanceMinor, baseCurrency),
        totalIncome: fromMinorUnits(totalIncomeBaseMinor, baseCurrency),
        totalExpenses: fromMinorUnits(totalExpenseBaseMinor, baseCurrency),
        moneyToReceive: fromMinorUnits(receivablesBaseMinor, baseCurrency),
        moneyToPay: fromMinorUnits(payablesBaseMinor, baseCurrency),
        netWorth: fromMinorUnits(netWorthBaseMinor, baseCurrency),
      },
      monthlyOverview: Array.from(monthMap.values()),
      expenseCategoryBreakdown: Array.from(expenseByCategory.entries()).map(([name, minor]) => ({
        name,
        value: fromMinorUnits(minor, baseCurrency),
      })),
      currencyBalances: Array.from(currencyBalancesMap.values()).map((c) => ({
        currency: c.currency,
        nativeBalance: fromMinorUnits(c.nativeMinor, c.currency),
        baseBalance: fromMinorUnits(c.baseMinor, baseCurrency),
      })),
      countryAccounts: Array.from(countryAccountsMap.values()).map((c) => ({
        country: c.country,
        count: c.count,
        baseBalance: fromMinorUnits(c.baseMinor, baseCurrency),
      })),
      recentTransactions: recentTxs.map((t) => ({
        ...t,
        amount: fromMinorUnits(t.amountMinor, t.currency),
        baseAmount: fromMinorUnits(t.baseAmountMinor, t.baseCurrency),
      })),
      outstandingReceivables: outstandingReceivables.slice(0, 5),
      upcomingPayments: upcomingPayments.slice(0, 5),
      savingsGoals: savingsGoals.slice(0, 4).map((g) => ({
        _id: g._id,
        name: g.name,
        category: g.category,
        currency: g.currency,
        target: fromMinorUnits(g.targetMinor, g.currency),
        saved: fromMinorUnits(g.savedMinor, g.currency),
        remaining: fromMinorUnits(Math.max(0, g.targetMinor - g.savedMinor), g.currency),
        percentComplete: g.targetMinor > 0 ? Math.min(100, Math.round((g.savedMinor / g.targetMinor) * 100)) : 0,
        targetDate: g.targetDate,
        status: g.status,
      })),
      upcomingBills: recurringItems.map((r) => ({
        _id: r._id,
        title: r.title,
        type: r.type,
        categoryName: r.categoryName,
        currency: r.currency,
        amount: fromMinorUnits(r.amountMinor, r.currency),
        frequency: r.frequency,
        nextDueDate: r.nextDueDate,
        isBill: r.isBill,
        accountName: r.accountId?.name || '',
      })),
    },
  });
});

module.exports = router;
