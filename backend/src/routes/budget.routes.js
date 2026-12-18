const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Budget } = require('../models/Budget');
const { Transaction } = require('../models/Transaction');
const { fromMinorUnits, toMinorUnits } = require('../utils/money');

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

router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const budgets = await Budget.find({ workspaceId: req.workspace.id }).sort({ createdAt: -1 }).lean();

  const enriched = await Promise.all(
    budgets.map(async (b) => {
      const match = {
        workspaceId: b.workspaceId,
        type: 'expense',
        date: {
          $gte: b.startDate,
          $lte: b.endDate || new Date('2099-12-31'),
        },
      };
      if (b.module !== 'overall') match.module = b.module;
      if (b.categoryName) match.categoryName = b.categoryName;

      const agg = await Transaction.aggregate([
        { $match: match },
        { $group: { _id: null, totalBaseMinor: { $sum: '$baseAmountMinor' } } },
      ]);

      const spentMinor = agg[0]?.totalBaseMinor ?? 0;
      const limit = fromMinorUnits(b.limitMinor, b.currency);
      const spent = fromMinorUnits(spentMinor, b.currency);
      const remainingMinor = Math.max(0, b.limitMinor - spentMinor);

      return {
        ...b,
        limit,
        spentMinor,
        spent,
        remainingMinor,
        remaining: fromMinorUnits(remainingMinor, b.currency),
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
