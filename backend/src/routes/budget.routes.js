const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Budget } = require('../models/Budget');
const { Transaction } = require('../models/Transaction');
const { getExchangeRates } = require('../services/fx.service');
const { convertMinorUnits, fromMinorUnits, toMinorUnits } = require('../utils/money');

const router = Router();

const budgetSchema = z.object({
  name: z.string().trim().min(1).max(100),
  module: z.enum(['expense', 'house', 'marriage', 'other', 'overall']),
  categoryName: z.string().trim().optional(),
  limit: z.coerce.number().positive(),
  currency: z.string().length(3).optional(),
  period: z.enum(['monthly', 'yearly', 'one_time']).default('monthly'),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  alertThresholdPercent: z.coerce.number().min(1).max(100).default(80),
});

const updateBudgetSchema = budgetSchema.partial();

router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const [budgets, fx] = await Promise.all([
    Budget.find({ workspaceId: req.workspace.id }).sort({ createdAt: -1 }).lean(),
    getExchangeRates(req.workspace.baseCurrency),
  ]);

  const baseCurrency = req.workspace.baseCurrency;
  const now = new Date();
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const enriched = await Promise.all(
    budgets.map(async (b) => {
      let rangeStart = b.startDate;
      let rangeEnd = b.endDate || new Date('2099-12-31');
      if (b.period === 'monthly' && !b.endDate) {
        rangeStart = b.startDate > currentMonthStart ? b.startDate : currentMonthStart;
        rangeEnd = currentMonthEnd;
      }

      const match = {
        workspaceId: b.workspaceId,
        type: 'expense',
        date: {
          $gte: rangeStart,
          $lte: rangeEnd,
        },
      };
      if (b.module !== 'overall') match.module = b.module;
      if (b.categoryName) match.categoryName = b.categoryName;

      const agg = await Transaction.aggregate([
        { $match: match },
        { $group: { _id: null, totalBaseMinor: { $sum: '$baseAmountMinor' } } },
      ]);

      const spentBaseMinor = agg[0]?.totalBaseMinor ?? 0;
      const bCurrency = b.currency.toUpperCase();
      const rate = bCurrency === baseCurrency ? 1 : fx.rates[bCurrency] || 1;
      const spentMinor = convertMinorUnits(spentBaseMinor, baseCurrency, bCurrency, rate);

      const limit = fromMinorUnits(b.limitMinor, bCurrency);
      const spent = fromMinorUnits(spentMinor, bCurrency);
      const remainingMinor = Math.max(0, b.limitMinor - spentMinor);

      return {
        ...b,
        limit,
        spentMinor,
        spent,
        remainingMinor,
        remaining: fromMinorUnits(remainingMinor, bCurrency),
        isOverspent: spentMinor > b.limitMinor,
        percentUsed: Math.min(100, Math.round((spentMinor / b.limitMinor) * 100)),
      };
    })
  );

  res.json({ success: true, data: enriched });
});

router.post('/', requireWorkspace('member'), validateBody(budgetSchema), async (req, res) => {
  const currency = (req.body.currency || req.workspace.baseCurrency).toUpperCase();
  const limitMinor = toMinorUnits(req.body.limit, currency);

  const budget = await Budget.create({
    workspaceId: req.workspace.id,
    name: req.body.name,
    module: req.body.module,
    categoryName: req.body.categoryName || undefined,
    limitMinor,
    currency,
    period: req.body.period,
    startDate: req.body.startDate,
    endDate: req.body.endDate,
    alertThresholdPercent: req.body.alertThresholdPercent,
    createdBy: req.user.id,
  });

  res.status(201).json({
    success: true,
    data: {
      ...budget.toObject(),
      limit: fromMinorUnits(budget.limitMinor, budget.currency),
    },
  });
});

router.patch('/:id', requireWorkspace('member'), validateBody(updateBudgetSchema), async (req, res) => {
  const existing = await Budget.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });
  if (!existing) {
    res.status(404).json({ success: false, message: 'Budget not found' });
    return;
  }

  const nextCurrency = (req.body.currency || existing.currency).toUpperCase();
  const updates = { ...req.body, currency: nextCurrency, updatedBy: req.user.id };
  if (req.body.limit !== undefined) {
    updates.limitMinor = toMinorUnits(req.body.limit, nextCurrency);
    delete updates.limit;
  }

  Object.assign(existing, updates);
  await existing.save();

  res.json({
    success: true,
    data: {
      ...existing.toObject(),
      limit: fromMinorUnits(existing.limitMinor, existing.currency),
    },
  });
});

router.delete('/:id', requireWorkspace('member'), async (req, res) => {
  const deleted = await Budget.findOneAndDelete({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });
  if (!deleted) {
    res.status(404).json({ success: false, message: 'Budget not found' });
    return;
  }
  res.json({ success: true, message: 'Budget deleted' });
});

module.exports = router;
