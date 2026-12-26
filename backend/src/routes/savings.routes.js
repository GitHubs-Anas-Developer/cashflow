const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Account } = require('../models/Account');
const { SavingsGoal } = require('../models/SavingsGoal');
const { Transaction } = require('../models/Transaction');
const { getRateBetween } = require('../services/fx.service');
const { recordAudit } = require('../utils/audit');
const { runInTransaction } = require('../utils/dbTransaction');
const { convertMinorUnits, fromMinorUnits, toMinorUnits } = require('../utils/money');

const router = Router();

const createGoalSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z
    .enum(['emergency_fund', 'travel', 'education', 'vehicle', 'home', 'marriage', 'other'])
    .default('other'),
  targetAmount: z.coerce.number().positive(),
  initialSaved: z.coerce.number().min(0).default(0),
  currency: z.string().length(3).optional(),
  targetDate: z.coerce.date().optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateGoalSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  category: z
    .enum(['emergency_fund', 'travel', 'education', 'vehicle', 'home', 'marriage', 'other'])
    .optional(),
  targetAmount: z.coerce.number().positive().optional(),
  targetDate: z.coerce.date().nullable().optional(),
  status: z.enum(['active', 'completed', 'paused']).optional(),
  notes: z.string().trim().max(500).optional(),
});

const contributeSchema = z.object({
  accountId: z.string().min(1),
  amount: z.coerce.number().positive(),
  date: z.coerce.date().default(() => new Date()),
  notes: z.string().trim().max(300).optional(),
  deductFromAccount: z.boolean().default(true),
});

function formatGoal(g) {
  const remainingMinor = Math.max(0, g.targetMinor - g.savedMinor);
  const percentComplete = g.targetMinor > 0
    ? Math.min(100, Math.round((g.savedMinor / g.targetMinor) * 100))
    : 0;
  return {
    ...g,
    target: fromMinorUnits(g.targetMinor, g.currency),
    saved: fromMinorUnits(g.savedMinor, g.currency),
    remainingMinor,
    remaining: fromMinorUnits(remainingMinor, g.currency),
    percentComplete,
    contributions: (g.contributions || []).map((c) => ({
      ...c,
      amount: fromMinorUnits(c.amountMinor, c.currency),
    })),
  };
}

router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const goals = await SavingsGoal.find({ workspaceId: req.workspace.id })
    .populate('contributions.accountId', 'name currency')
    .sort({ status: 1, targetDate: 1, createdAt: -1 })
    .lean();

  res.json({
    success: true,
    data: goals.map(formatGoal),
  });
});

router.post('/', requireWorkspace('member'), validateBody(createGoalSchema), async (req, res) => {
  const currency = (req.body.currency || req.workspace.baseCurrency).toUpperCase();
  const targetMinor = toMinorUnits(req.body.targetAmount, currency);
  const savedMinor = toMinorUnits(req.body.initialSaved || 0, currency);
  const status = savedMinor >= targetMinor ? 'completed' : 'active';

  const goal = await SavingsGoal.create({
    workspaceId: req.workspace.id,
    name: req.body.name,
    category: req.body.category,
    targetMinor,
    savedMinor,
    currency,
    targetDate: req.body.targetDate,
    status,
    notes: req.body.notes,
    createdBy: req.user.id,
  });

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'savings_goal.create',
    entityType: 'SavingsGoal',
    entityId: goal._id.toString(),
    details: { name: goal.name, targetMinor, currency },
  });

  res.status(201).json({
    success: true,
    data: formatGoal(goal.toObject()),
  });
});

router.patch('/:id', requireWorkspace('member'), validateBody(updateGoalSchema), async (req, res) => {
  const goal = await SavingsGoal.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });

  if (!goal) {
    res.status(404).json({ success: false, message: 'Savings goal not found' });
    return;
  }

  if (req.body.name !== undefined) goal.name = req.body.name;
  if (req.body.category !== undefined) goal.category = req.body.category;
  if (req.body.targetAmount !== undefined) {
    goal.targetMinor = toMinorUnits(req.body.targetAmount, goal.currency);
  }
  if (req.body.targetDate !== undefined) goal.targetDate = req.body.targetDate || undefined;
  if (req.body.notes !== undefined) goal.notes = req.body.notes;
  if (req.body.status !== undefined) {
    goal.status = req.body.status;
  } else if (goal.savedMinor >= goal.targetMinor) {
    goal.status = 'completed';
  }
  goal.updatedBy = req.user.id;
  await goal.save();

  res.json({
    success: true,
    data: formatGoal(goal.toObject()),
  });
});

router.post('/:id/contribute', requireWorkspace('member'), validateBody(contributeSchema), async (req, res) => {
  const goal = await SavingsGoal.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });
  if (!goal) {
    res.status(404).json({ success: false, message: 'Savings goal not found' });
    return;
  }

  const account = await Account.findOne({
    _id: req.body.accountId,
    workspaceId: req.workspace.id,
  });
  if (!account) {
    res.status(404).json({ success: false, message: 'Account not found' });
    return;
  }

  const amountMinor = toMinorUnits(req.body.amount, goal.currency);
  const baseCurrency = req.workspace.baseCurrency;
  const { rate } = await getRateBetween(goal.currency, baseCurrency);
  const baseAmountMinor = convertMinorUnits(amountMinor, goal.currency, baseCurrency, rate);

  let accDelta = amountMinor;
  if (goal.currency !== account.currency) {
    const accRate = (await getRateBetween(goal.currency, account.currency)).rate;
    accDelta = convertMinorUnits(amountMinor, goal.currency, account.currency, accRate);
  }

  const updatedGoal = await runInTransaction(async (session) => {
    let txId;
    if (req.body.deductFromAccount) {
      account.balanceMinor -= accDelta;
      await account.save({ session });

      const [tx] = await Transaction.create(
        [
          {
            workspaceId: req.workspace.id,
            accountId: account._id,
            type: 'transfer',
            module: 'transfer',
            categoryName: 'Savings Contribution',
            amountMinor,
            currency: goal.currency,
            exchangeRateToBase: rate,
            baseCurrency,
            baseAmountMinor,
            date: req.body.date,
            description: `Saved toward ${goal.name}`,
            notes: req.body.notes,
            country: account.country,
            createdBy: req.user.id,
          },
        ],
        { session }
      );
      txId = tx._id;
    }

    goal.savedMinor += amountMinor;
    if (goal.savedMinor >= goal.targetMinor) {
      goal.status = 'completed';
    }
    goal.contributions.push({
      accountId: account._id,
      amountMinor,
      currency: goal.currency,
      date: req.body.date,
      notes: req.body.notes,
      transactionId: txId,
      createdBy: req.user.id,
    });
    goal.updatedBy = req.user.id;
    await goal.save({ session });
    return goal;
  });

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'savings_goal.contribute',
    entityType: 'SavingsGoal',
    entityId: goal._id.toString(),
    details: { amountMinor, currency: goal.currency },
  });

  res.status(201).json({
    success: true,
    data: formatGoal(updatedGoal.toObject()),
  });
});

router.delete('/:id', requireWorkspace('member'), async (req, res) => {
  const deleted = await SavingsGoal.findOneAndDelete({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });
  if (!deleted) {
    res.status(404).json({ success: false, message: 'Savings goal not found' });
    return;
  }

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'savings_goal.delete',
    entityType: 'SavingsGoal',
    entityId: String(req.params.id),
  });

  res.json({ success: true, message: 'Savings goal deleted' });
});

module.exports = router;
