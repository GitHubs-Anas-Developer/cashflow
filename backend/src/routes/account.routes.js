const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Account } = require('../models/Account');
const { Transaction } = require('../models/Transaction');
const { getExchangeRates } = require('../services/fx.service');
const { recordAudit } = require('../utils/audit');
const { convertMinorUnits, fromMinorUnits, toMinorUnits } = require('../utils/money');

const router = Router();

const createAccountSchema = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.enum(['cash', 'bank', 'credit_card', 'debit_card', 'digital_wallet', 'upi', 'international']),
  currency: z.string().length(3),
  country: z.string().length(2).default('US'),
  initialBalance: z.coerce.number().default(0),
  institutionName: z.string().trim().max(100).optional(),
  accountNumberLast4: z.string().trim().max(4).optional(),
});

const updateAccountSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  type: z.enum(['cash', 'bank', 'credit_card', 'debit_card', 'digital_wallet', 'upi', 'international']).optional(),
  country: z.string().length(2).optional(),
  institutionName: z.string().trim().max(100).optional(),
  accountNumberLast4: z.string().trim().max(4).optional(),
  isArchived: z.boolean().optional(),
});

router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const includeArchived = req.query.includeArchived === 'true';
  const filter = { workspaceId: req.workspace.id };
  if (!includeArchived) filter.isArchived = false;

  const accounts = await Account.find(filter).sort({ createdAt: 1 }).lean();
  const baseCurrency = req.workspace.baseCurrency;
  const fx = await getExchangeRates(baseCurrency);

  const enriched = accounts.map((acc) => {
    const accCurrency = acc.currency.toUpperCase();
    const baseToAcc = fx.rates[accCurrency] || 1;
    const accToBaseRate = accCurrency === baseCurrency ? 1 : 1 / baseToAcc;
    const baseBalanceMinor = convertMinorUnits(acc.balanceMinor, accCurrency, baseCurrency, accToBaseRate);

    return {
      ...acc,
      balance: fromMinorUnits(acc.balanceMinor, accCurrency),
      baseCurrency,
      baseBalanceMinor,
      baseBalance: fromMinorUnits(baseBalanceMinor, baseCurrency),
      exchangeRateToBase: Number(accToBaseRate.toFixed(6)),
    };
  });

  res.json({
    success: true,
    data: enriched,
    meta: { baseCurrency, fxFetchedAt: fx.fetchedAt, fxSource: fx.source },
  });
});

router.post('/', requireWorkspace('member'), validateBody(createAccountSchema), async (req, res) => {
  const { name, type, currency, country, initialBalance, institutionName, accountNumberLast4 } = req.body;
  const code = currency.toUpperCase();
  const initialMinor = toMinorUnits(initialBalance, code);

  const account = await Account.create({
    workspaceId: req.workspace.id,
    name,
    type,
    currency: code,
    country: country.toUpperCase(),
    balanceMinor: initialMinor,
    initialBalanceMinor: initialMinor,
    institutionName,
    accountNumberLast4,
    createdBy: req.user.id,
  });

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'account.create',
    entityType: 'Account',
    entityId: account._id.toString(),
    details: { name, type, currency: code },
  });

  res.status(201).json({
    success: true,
    data: {
      ...account.toObject(),
      balance: fromMinorUnits(account.balanceMinor, code),
    },
  });
});

router.patch('/:id', requireWorkspace('member'), validateBody(updateAccountSchema), async (req, res) => {
  const updates = { ...req.body, updatedBy: req.user.id };
  if (typeof updates.country === 'string') {
    updates.country = updates.country.toUpperCase();
  }

  const account = await Account.findOneAndUpdate(
    { _id: req.params.id, workspaceId: req.workspace.id },
    updates,
    { new: true }
  ).lean();

  if (!account) {
    res.status(404).json({ success: false, message: 'Account not found' });
    return;
  }

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'account.update',
    entityType: 'Account',
    entityId: account._id.toString(),
    details: req.body,
  });

  res.json({ success: true, data: account });
});

router.post('/:id/recalculate', requireWorkspace('admin'), async (req, res) => {
  const account = await Account.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });

  if (!account) {
    res.status(404).json({ success: false, message: 'Account not found' });
    return;
  }

  const txs = await Transaction.find({
    workspaceId: req.workspace.id,
    $or: [{ accountId: account._id }, { toAccountId: account._id }],
  }).lean();

  let balanceMinor = account.initialBalanceMinor;
  for (const tx of txs) {
    if (tx.type === 'income' && tx.accountId.toString() === account._id.toString()) {
      balanceMinor += tx.amountMinor;
    } else if (tx.type === 'expense' && tx.accountId.toString() === account._id.toString()) {
      balanceMinor -= tx.amountMinor;
    } else if (tx.type === 'transfer') {
      if (tx.accountId.toString() === account._id.toString()) {
        balanceMinor -= tx.amountMinor;
      }
      if (tx.toAccountId?.toString() === account._id.toString()) {
        balanceMinor += tx.amountMinor;
      }
    }
  }

  account.balanceMinor = balanceMinor;
  account.updatedBy = req.user.id;
  await account.save();

  res.json({
    success: true,
    data: {
      ...account.toObject(),
      balance: fromMinorUnits(account.balanceMinor, account.currency),
    },
  });
});

router.delete('/:id', requireWorkspace('admin'), async (req, res) => {
  const txCount = await Transaction.countDocuments({
    workspaceId: req.workspace.id,
    $or: [{ accountId: req.params.id }, { toAccountId: req.params.id }],
  });

  if (txCount > 0) {
    const archived = await Account.findOneAndUpdate(
      { _id: req.params.id, workspaceId: req.workspace.id },
      { isArchived: true, updatedBy: req.user.id },
      { new: true }
    );
    if (!archived) {
      res.status(404).json({ success: false, message: 'Account not found' });
      return;
    }
    res.json({
      success: true,
      message: 'Account has transactions and was archived to preserve ledger integrity',
      data: archived,
    });
    return;
  }

  const deleted = await Account.findOneAndDelete({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });

  if (!deleted) {
    res.status(404).json({ success: false, message: 'Account not found' });
    return;
  }

  res.json({ success: true, message: 'Account deleted' });
});

module.exports = router;
