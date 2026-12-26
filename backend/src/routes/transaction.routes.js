const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Account } = require('../models/Account');
const { Budget } = require('../models/Budget');
const { Notification } = require('../models/Notification');
const { Transaction } = require('../models/Transaction');
const { getRateBetween } = require('../services/fx.service');
const { recordAudit } = require('../utils/audit');
const { runInTransaction } = require('../utils/dbTransaction');
const { convertMinorUnits, fromMinorUnits, toMinorUnits } = require('../utils/money');

const router = Router();

const attachmentSchema = z.object({
  name: z.string().min(1),
  url: z.string().min(1),
  mimeType: z.string().optional(),
});

const createTxSchema = z.object({
  accountId: z.string().min(1),
  toAccountId: z.string().optional(),
  type: z.enum(['income', 'expense', 'transfer']),
  module: z.enum([
    'income',
    'expense',
    'house',
    'marriage',
    'other',
    'loan_disbursement',
    'loan_repayment',
    'transfer',
  ]),
  categoryId: z.string().optional(),
  categoryName: z.string().trim().min(1).max(80),
  subcategory: z.string().trim().max(80).optional(),
  amount: z.coerce.number().positive(),
  currency: z.string().length(3).optional(),
  exchangeRateToBase: z.coerce.number().positive().optional(),
  paymentMethod: z
    .enum(['cash', 'bank_transfer', 'card', 'upi', 'wallet', 'cheque', 'other'])
    .default('bank_transfer'),
  date: z.coerce.date().default(() => new Date()),
  description: z.string().trim().min(1).max(250),
  notes: z.string().trim().max(2000).optional(),
  attachments: z.array(attachmentSchema).default([]),
  isRecurring: z.boolean().default(false),
  recurringFrequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
  personId: z.string().optional(),
  country: z.string().length(2).optional(),
});

const updateTxSchema = createTxSchema.partial();

router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const {
    module,
    type,
    accountId,
    categoryName,
    personId,
    country,
    currency,
    createdBy,
    startDate,
    endDate,
    search,
    sortBy = 'date',
    sortOrder = 'desc',
    page = '1',
    limit = '50',
  } = req.query;

  const filter = { workspaceId: req.workspace.id };
  if (module) filter.module = module;
  if (type) filter.type = type;
  if (accountId) filter.accountId = accountId;
  if (categoryName) filter.categoryName = categoryName;
  if (personId) filter.personId = personId;
  if (country) filter.country = country.toUpperCase();
  if (currency) filter.currency = currency.toUpperCase();
  if (createdBy) filter.createdBy = createdBy;

  if (startDate || endDate) {
    const dateRange = {};
    if (startDate) dateRange.$gte = new Date(startDate);
    if (endDate) dateRange.$lte = new Date(endDate);
    filter.date = dateRange;
  }

  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ description: regex }, { categoryName: regex }, { notes: regex }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(200, Math.max(1, Number(limit) || 50));

  const dir = sortOrder === 'asc' ? 1 : -1;
  const sortFieldMap = { date: 'date', amount: 'baseAmountMinor', category: 'categoryName' };
  const primarySort = sortFieldMap[sortBy] || 'date';

  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .populate('accountId', 'name type currency country')
      .populate('toAccountId', 'name type currency country')
      .populate('personId', 'name phone')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .sort({ [primarySort]: dir, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    Transaction.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items.map((t) => ({
      ...t,
      amount: fromMinorUnits(t.amountMinor, t.currency),
      baseAmount: fromMinorUnits(t.baseAmountMinor, t.baseCurrency),
    })),
    meta: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  });
});

async function checkBudgetAlerts(workspaceId, module, categoryName, baseCurrency) {
  if (!['expense', 'house', 'marriage', 'other'].includes(module)) return;

  const budgets = await Budget.find({
    workspaceId,
    $or: [{ module: 'overall' }, { module, categoryName: { $in: [null, '', categoryName] } }],
  }).lean();

  for (const b of budgets) {
    const start = b.startDate;
    const end = b.endDate || new Date();
    const matchFilter = {
      workspaceId,
      type: 'expense',
      date: { $gte: start, $lte: end },
    };
    if (b.module !== 'overall') matchFilter.module = b.module;
    if (b.categoryName) matchFilter.categoryName = b.categoryName;

    const agg = await Transaction.aggregate([
      { $match: matchFilter },
      { $group: { _id: null, totalBaseMinor: { $sum: '$baseAmountMinor' } } },
    ]);

    const spentBaseMinor = agg[0]?.totalBaseMinor ?? 0;
    const pct = (spentBaseMinor / b.limitMinor) * 100;
    if (pct >= b.alertThresholdPercent) {
      await Notification.create({
        workspaceId,
        type: 'budget_alert',
        title: `Budget Alert: ${b.name}`,
        message: `Spending reached ${pct.toFixed(0)}% of your ${b.name} budget (${baseCurrency}).`,
        link: '/budgets',
      });
    }
  }
}

router.post('/', requireWorkspace('member'), validateBody(createTxSchema), async (req, res) => {
  const body = req.body;
  const account = await Account.findOne({
    _id: body.accountId,
    workspaceId: req.workspace.id,
  });

  if (!account) {
    res.status(404).json({ success: false, message: 'Account not found in workspace' });
    return;
  }

  const txCurrency = (body.currency || account.currency).toUpperCase();
  const baseCurrency = req.workspace.baseCurrency;
  const amountMinor = toMinorUnits(body.amount, txCurrency);

  const rate =
    body.exchangeRateToBase ??
    (await getRateBetween(txCurrency, baseCurrency)).rate;
  const baseAmountMinor = convertMinorUnits(amountMinor, txCurrency, baseCurrency, rate);

  let accountDeltaMinor = amountMinor;
  if (txCurrency !== account.currency) {
    const accRate = (await getRateBetween(txCurrency, account.currency)).rate;
    accountDeltaMinor = convertMinorUnits(amountMinor, txCurrency, account.currency, accRate);
  }

  let toAccount = null;
  let toDeltaMinor = amountMinor;
  if (body.type === 'transfer') {
    if (!body.toAccountId) {
      res.status(400).json({ success: false, message: 'Destination account is required for transfers' });
      return;
    }
    if (body.toAccountId === body.accountId) {
      res.status(400).json({ success: false, message: 'Source and destination accounts must differ' });
      return;
    }
    toAccount = await Account.findOne({
      _id: body.toAccountId,
      workspaceId: req.workspace.id,
    });
    if (!toAccount) {
      res.status(404).json({ success: false, message: 'Destination account not found' });
      return;
    }
    if (txCurrency !== toAccount.currency) {
      const toRate = (await getRateBetween(txCurrency, toAccount.currency)).rate;
      toDeltaMinor = convertMinorUnits(amountMinor, txCurrency, toAccount.currency, toRate);
    }
  }

  const tx = await runInTransaction(async (session) => {
    if (body.type === 'income') {
      account.balanceMinor += accountDeltaMinor;
      await account.save({ session });
    } else if (body.type === 'expense') {
      account.balanceMinor -= accountDeltaMinor;
      await account.save({ session });
    } else if (body.type === 'transfer' && toAccount) {
      account.balanceMinor -= accountDeltaMinor;
      toAccount.balanceMinor += toDeltaMinor;
      await account.save({ session });
      await toAccount.save({ session });
    }

    const [created] = await Transaction.create(
      [
        {
          workspaceId: req.workspace.id,
          accountId: account._id,
          toAccountId: body.toAccountId,
          type: body.type,
          module: body.module,
          categoryId: body.categoryId,
          categoryName: body.categoryName,
          subcategory: body.subcategory,
          amountMinor,
          currency: txCurrency,
          exchangeRateToBase: rate,
          baseCurrency,
          baseAmountMinor,
          paymentMethod: body.paymentMethod,
          date: body.date,
          description: body.description,
          notes: body.notes,
          attachments: body.attachments,
          isRecurring: body.isRecurring,
          recurringFrequency: body.recurringFrequency,
          personId: body.personId,
          country: (body.country || account.country).toUpperCase(),
          createdBy: req.user.id,
        },
      ],
      { session }
    );
    return created;
  });

  await checkBudgetAlerts(req.workspace.id, body.module, body.categoryName, baseCurrency);

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'transaction.create',
    entityType: 'Transaction',
    entityId: tx._id.toString(),
    details: { type: body.type, module: body.module, amountMinor, currency: txCurrency },
  });

  const populated = await Transaction.findById(tx._id)
    .populate('accountId', 'name type currency country')
    .populate('createdBy', 'name email')
    .lean();

  res.status(201).json({
    success: true,
    data: populated
      ? {
          ...populated,
          amount: fromMinorUnits(populated.amountMinor, populated.currency),
          baseAmount: fromMinorUnits(populated.baseAmountMinor, populated.baseCurrency),
        }
      : null,
  });
});

router.patch('/:id', requireWorkspace('member'), validateBody(updateTxSchema), async (req, res) => {
  const existing = await Transaction.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Transaction not found' });
    return;
  }

  const nextAccountId = req.body.accountId || existing.accountId.toString();
  const newAccount = await Account.findOne({
    _id: nextAccountId,
    workspaceId: req.workspace.id,
  });
  if (!newAccount) {
    res.status(404).json({ success: false, message: 'Target account not found' });
    return;
  }

  const nextType = req.body.type || existing.type;
  const nextToAccountId = req.body.toAccountId ?? existing.toAccountId?.toString();
  let newToAccount = null;
  if (nextType === 'transfer') {
    if (!nextToAccountId) {
      res.status(400).json({ success: false, message: 'Destination account is required for transfers' });
      return;
    }
    newToAccount = await Account.findOne({
      _id: nextToAccountId,
      workspaceId: req.workspace.id,
    });
    if (!newToAccount) {
      res.status(404).json({ success: false, message: 'Destination account not found' });
      return;
    }
  }

  const nextCurrency = (req.body.currency || existing.currency).toUpperCase();
  const nextAmountMinor =
    req.body.amount !== undefined
      ? toMinorUnits(req.body.amount, nextCurrency)
      : existing.amountMinor;

  const baseCurrency = req.workspace.baseCurrency;
  const rate =
    req.body.exchangeRateToBase ??
    (await getRateBetween(nextCurrency, baseCurrency)).rate;
  const baseAmountMinor = convertMinorUnits(nextAmountMinor, nextCurrency, baseCurrency, rate);

  let oldDelta = existing.amountMinor;
  const oldAccount = await Account.findById(existing.accountId);
  if (oldAccount && existing.currency !== oldAccount.currency) {
    const r = (await getRateBetween(existing.currency, oldAccount.currency)).rate;
    oldDelta = convertMinorUnits(existing.amountMinor, existing.currency, oldAccount.currency, r);
  }

  let oldToAccount = null;
  let oldToDelta = existing.amountMinor;
  if (existing.type === 'transfer' && existing.toAccountId) {
    oldToAccount = await Account.findById(existing.toAccountId);
    if (oldToAccount && existing.currency !== oldToAccount.currency) {
      const r = (await getRateBetween(existing.currency, oldToAccount.currency)).rate;
      oldToDelta = convertMinorUnits(existing.amountMinor, existing.currency, oldToAccount.currency, r);
    }
  }

  let newDelta = nextAmountMinor;
  if (nextCurrency !== newAccount.currency) {
    const r = (await getRateBetween(nextCurrency, newAccount.currency)).rate;
    newDelta = convertMinorUnits(nextAmountMinor, nextCurrency, newAccount.currency, r);
  }

  let newToDelta = nextAmountMinor;
  if (newToAccount && nextCurrency !== newToAccount.currency) {
    const r = (await getRateBetween(nextCurrency, newToAccount.currency)).rate;
    newToDelta = convertMinorUnits(nextAmountMinor, nextCurrency, newToAccount.currency, r);
  }

  await runInTransaction(async (session) => {
    if (oldAccount) {
      if (existing.type === 'income') oldAccount.balanceMinor -= oldDelta;
      else if (existing.type === 'expense') oldAccount.balanceMinor += oldDelta;
      else if (existing.type === 'transfer') oldAccount.balanceMinor += oldDelta;
      await oldAccount.save({ session });
    }
    if (oldToAccount && existing.type === 'transfer') {
      oldToAccount.balanceMinor -= oldToDelta;
      await oldToAccount.save({ session });
    }

    const freshNewAcc =
      oldAccount && oldAccount._id.equals(newAccount._id) ? oldAccount : newAccount;
    if (nextType === 'income') freshNewAcc.balanceMinor += newDelta;
    else if (nextType === 'expense') freshNewAcc.balanceMinor -= newDelta;
    else if (nextType === 'transfer') freshNewAcc.balanceMinor -= newDelta;
    await freshNewAcc.save({ session });

    if (newToAccount && nextType === 'transfer') {
      const freshToAcc =
        oldToAccount && oldToAccount._id.equals(newToAccount._id)
          ? oldToAccount
          : oldAccount && oldAccount._id.equals(newToAccount._id)
          ? oldAccount
          : newToAccount;
      freshToAcc.balanceMinor += newToDelta;
      await freshToAcc.save({ session });
    }

    Object.assign(existing, {
      ...req.body,
      accountId: newAccount._id,
      toAccountId: nextType === 'transfer' ? newToAccount?._id : undefined,
      type: nextType,
      currency: nextCurrency,
      amountMinor: nextAmountMinor,
      exchangeRateToBase: rate,
      baseCurrency,
      baseAmountMinor,
      updatedBy: req.user.id,
    });
    await existing.save({ session });
  });

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'transaction.update',
    entityType: 'Transaction',
    entityId: existing._id.toString(),
  });

  res.json({
    success: true,
    data: {
      ...existing.toObject(),
      amount: fromMinorUnits(existing.amountMinor, existing.currency),
      baseAmount: fromMinorUnits(existing.baseAmountMinor, existing.baseCurrency),
    },
  });
});

router.delete('/:id', requireWorkspace('member'), async (req, res) => {
  const tx = await Transaction.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });

  if (!tx) {
    res.status(404).json({ success: false, message: 'Transaction not found' });
    return;
  }

  const account = await Account.findById(tx.accountId);
  if (account) {
    let delta = tx.amountMinor;
    if (tx.currency !== account.currency) {
      const r = (await getRateBetween(tx.currency, account.currency)).rate;
      delta = convertMinorUnits(tx.amountMinor, tx.currency, account.currency, r);
    }
    if (tx.type === 'income') account.balanceMinor -= delta;
    else if (tx.type === 'expense') account.balanceMinor += delta;
    else if (tx.type === 'transfer') {
      account.balanceMinor += delta;
      if (tx.toAccountId) {
        const toAcc = await Account.findById(tx.toAccountId);
        if (toAcc) {
          let toDelta = tx.amountMinor;
          if (tx.currency !== toAcc.currency) {
            const tr = (await getRateBetween(tx.currency, toAcc.currency)).rate;
            toDelta = convertMinorUnits(tx.amountMinor, tx.currency, toAcc.currency, tr);
          }
          toAcc.balanceMinor -= toDelta;
          await toAcc.save();
        }
      }
    }
    await account.save();
  }

  await tx.deleteOne();

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'transaction.delete',
    entityType: 'Transaction',
    entityId: String(req.params.id),
  });

  res.json({ success: true, message: 'Transaction deleted' });
});

module.exports = router;
