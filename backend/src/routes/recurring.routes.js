const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Account } = require('../models/Account');
const { Notification } = require('../models/Notification');
const { RecurringTransaction } = require('../models/RecurringTransaction');
const { Transaction } = require('../models/Transaction');
const { getRateBetween } = require('../services/fx.service');
const { recordAudit } = require('../utils/audit');
const { runInTransaction } = require('../utils/dbTransaction');
const { convertMinorUnits, fromMinorUnits, toMinorUnits } = require('../utils/money');

const router = Router();

const createRecurringSchema = z.object({
  title: z.string().trim().min(1).max(140),
  accountId: z.string().min(1),
  toAccountId: z.string().optional(),
  type: z.enum(['income', 'expense', 'transfer']),
  module: z.enum(['income', 'expense', 'house', 'marriage', 'other', 'transfer']).default('expense'),
  categoryName: z.string().trim().min(1).max(80),
  amount: z.coerce.number().positive(),
  currency: z.string().length(3).optional(),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']).default('monthly'),
  nextDueDate: z.coerce.date(),
  reminderDaysBefore: z.coerce.number().min(0).max(30).default(3),
  isBill: z.boolean().default(true),
  notes: z.string().trim().max(500).optional(),
});

const updateRecurringSchema = createRecurringSchema.partial().extend({
  isActive: z.boolean().optional(),
});

function advanceDueDate(date, frequency) {
  const next = new Date(date);
  if (frequency === 'daily') next.setDate(next.getDate() + 1);
  else if (frequency === 'weekly') next.setDate(next.getDate() + 7);
  else if (frequency === 'monthly') next.setMonth(next.getMonth() + 1);
  else if (frequency === 'yearly') next.setFullYear(next.getFullYear() + 1);
  return next;
}

function formatRecurring(item) {
  const now = new Date();
  const due = new Date(item.nextDueDate);
  const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return {
    ...item,
    amount: fromMinorUnits(item.amountMinor, item.currency),
    daysUntilDue: diffDays,
    isOverdue: item.isActive && diffDays < 0,
    isDueSoon: item.isActive && diffDays >= 0 && diffDays <= (item.reminderDaysBefore ?? 3),
  };
}

router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const filter = { workspaceId: req.workspace.id };
  if (req.query.activeOnly === 'true') filter.isActive = true;

  const items = await RecurringTransaction.find(filter)
    .populate('accountId', 'name type currency')
    .populate('toAccountId', 'name type currency')
    .sort({ isActive: -1, nextDueDate: 1 })
    .lean();

  res.json({
    success: true,
    data: items.map(formatRecurring),
  });
});

router.post('/', requireWorkspace('member'), validateBody(createRecurringSchema), async (req, res) => {
  const account = await Account.findOne({
    _id: req.body.accountId,
    workspaceId: req.workspace.id,
  });
  if (!account) {
    res.status(404).json({ success: false, message: 'Account not found' });
    return;
  }

  const currency = (req.body.currency || account.currency).toUpperCase();
  const amountMinor = toMinorUnits(req.body.amount, currency);

  const created = await RecurringTransaction.create({
    workspaceId: req.workspace.id,
    accountId: account._id,
    toAccountId: req.body.toAccountId || undefined,
    title: req.body.title,
    type: req.body.type,
    module: req.body.module,
    categoryName: req.body.categoryName,
    amountMinor,
    currency,
    frequency: req.body.frequency,
    nextDueDate: req.body.nextDueDate,
    reminderDaysBefore: req.body.reminderDaysBefore,
    isBill: req.body.isBill,
    notes: req.body.notes,
    createdBy: req.user.id,
  });

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'recurring.create',
    entityType: 'RecurringTransaction',
    entityId: created._id.toString(),
    details: { title: created.title, frequency: created.frequency, amountMinor },
  });

  res.status(201).json({
    success: true,
    data: formatRecurring(created.toObject()),
  });
});

router.patch('/:id', requireWorkspace('member'), validateBody(updateRecurringSchema), async (req, res) => {
  const item = await RecurringTransaction.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });
  if (!item) {
    res.status(404).json({ success: false, message: 'Recurring item not found' });
    return;
  }

  const nextCurrency = (req.body.currency || item.currency).toUpperCase();
  const updates = { ...req.body, currency: nextCurrency, updatedBy: req.user.id };
  if (req.body.amount !== undefined) {
    updates.amountMinor = toMinorUnits(req.body.amount, nextCurrency);
    delete updates.amount;
  }

  Object.assign(item, updates);
  await item.save();

  res.json({
    success: true,
    data: formatRecurring(item.toObject()),
  });
});

router.post('/:id/execute', requireWorkspace('member'), async (req, res) => {
  const item = await RecurringTransaction.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });
  if (!item) {
    res.status(404).json({ success: false, message: 'Recurring item not found' });
    return;
  }

  const account = await Account.findOne({
    _id: item.accountId,
    workspaceId: req.workspace.id,
  });
  if (!account) {
    res.status(404).json({ success: false, message: 'Linked account not found' });
    return;
  }

  const baseCurrency = req.workspace.baseCurrency;
  const { rate } = await getRateBetween(item.currency, baseCurrency);
  const baseAmountMinor = convertMinorUnits(item.amountMinor, item.currency, baseCurrency, rate);

  let accDelta = item.amountMinor;
  if (item.currency !== account.currency) {
    const accRate = (await getRateBetween(item.currency, account.currency)).rate;
    accDelta = convertMinorUnits(item.amountMinor, item.currency, account.currency, accRate);
  }

  const result = await runInTransaction(async (session) => {
    if (item.type === 'income') {
      account.balanceMinor += accDelta;
      await account.save({ session });
    } else if (item.type === 'expense') {
      account.balanceMinor -= accDelta;
      await account.save({ session });
    } else if (item.type === 'transfer' && item.toAccountId) {
      const toAcc = await Account.findOne({
        _id: item.toAccountId,
        workspaceId: req.workspace.id,
      });
      if (!toAcc) {
        const err = new Error('Destination account not found');
        err.statusCode = 404;
        throw err;
      }
      let toDelta = item.amountMinor;
      if (item.currency !== toAcc.currency) {
        const toRate = (await getRateBetween(item.currency, toAcc.currency)).rate;
        toDelta = convertMinorUnits(item.amountMinor, item.currency, toAcc.currency, toRate);
      }
      account.balanceMinor -= accDelta;
      toAcc.balanceMinor += toDelta;
      await account.save({ session });
      await toAcc.save({ session });
    }

    const [tx] = await Transaction.create(
      [
        {
          workspaceId: req.workspace.id,
          accountId: account._id,
          toAccountId: item.toAccountId,
          type: item.type,
          module: item.module,
          categoryName: item.categoryName,
          amountMinor: item.amountMinor,
          currency: item.currency,
          exchangeRateToBase: rate,
          baseCurrency,
          baseAmountMinor,
          date: new Date(),
          description: item.title,
          notes: item.notes || `Executed recurring ${item.frequency} entry`,
          isRecurring: true,
          recurringFrequency: item.frequency,
          country: account.country,
          createdBy: req.user.id,
        },
      ],
      { session }
    );

    item.lastExecutedAt = new Date();
    item.nextDueDate = advanceDueDate(item.nextDueDate, item.frequency);
    item.updatedBy = req.user.id;
    await item.save({ session });

    await Notification.create(
      [
        {
          workspaceId: req.workspace.id,
          type: 'transaction',
          title: `Recurring ${item.isBill ? 'Bill' : 'Entry'} Recorded`,
          message: `${item.title} (${fromMinorUnits(item.amountMinor, item.currency)} ${item.currency}) recorded. Next due: ${item.nextDueDate.toISOString().slice(0, 10)}.`,
          link: '/recurring',
        },
      ],
      { session }
    );

    return { item, tx };
  });

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'recurring.execute',
    entityType: 'RecurringTransaction',
    entityId: item._id.toString(),
    details: { transactionId: result.tx._id.toString() },
  });

  res.json({
    success: true,
    data: {
      recurring: formatRecurring(result.item.toObject()),
      transactionId: result.tx._id.toString(),
    },
  });
});

router.delete('/:id', requireWorkspace('member'), async (req, res) => {
  const deleted = await RecurringTransaction.findOneAndDelete({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });
  if (!deleted) {
    res.status(404).json({ success: false, message: 'Recurring item not found' });
    return;
  }

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'recurring.delete',
    entityType: 'RecurringTransaction',
    entityId: String(req.params.id),
  });

  res.json({ success: true, message: 'Recurring item deleted' });
});

module.exports = router;
