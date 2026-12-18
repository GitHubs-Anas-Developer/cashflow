const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Account } = require('../models/Account');
const { Loan } = require('../models/Loan');
const { Person } = require('../models/Person');
const { Repayment } = require('../models/Repayment');
const { Transaction } = require('../models/Transaction');
const { getRateBetween } = require('../services/fx.service');
const { recordAudit } = require('../utils/audit');
const { convertMinorUnits, fromMinorUnits, toMinorUnits } = require('../utils/money');

const router = Router();

const createLoanSchema = z.object({
  direction: z.enum(['given', 'borrowed']),
  personId: z.string().optional(),
  personName: z.string().trim().min(1).max(120),
  personPhone: z.string().trim().max(40).optional(),
  accountId: z.string().min(1),
  amount: z.coerce.number().positive(),
  currency: z.string().length(3).optional(),
  loanDate: z.coerce.date().default(() => new Date()),
  dueDate: z.coerce.date().optional(),
  description: z.string().trim().max(500).default(''),
  affectAccountBalance: z.boolean().default(true),
});

const repaymentSchema = z.object({
  accountId: z.string().min(1),
  amount: z.coerce.number().positive(),
  date: z.coerce.date().default(() => new Date()),
  notes: z.string().trim().max(500).optional(),
});

router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const filter = { workspaceId: req.workspace.id };
  if (req.query.direction) filter.direction = req.query.direction;
  if (req.query.status) filter.status = req.query.status;

  const loans = await Loan.find(filter)
    .populate('accountId', 'name currency')
    .populate('personId', 'name phone')
    .populate('createdBy', 'name email')
    .sort({ loanDate: -1 })
    .lean();

  const now = new Date();
  const data = loans.map((l) => {
    const effectiveStatus =
      l.remainingMinor > 0 && l.dueDate && new Date(l.dueDate) < now && l.status !== 'paid'
        ? 'overdue'
        : l.status;

    return {
      ...l,
      status: effectiveStatus,
      principal: fromMinorUnits(l.principalMinor, l.currency),
      paid: fromMinorUnits(l.paidMinor, l.currency),
      remaining: fromMinorUnits(l.remainingMinor, l.currency),
    };
  });

  res.json({ success: true, data });
});

router.get('/repayments/all', requireWorkspace('viewer'), async (req, res) => {
  const repayments = await Repayment.find({ workspaceId: req.workspace.id })
    .populate('loanId', 'direction personName currency principalMinor remainingMinor status')
    .populate('accountId', 'name currency')
    .populate('createdBy', 'name')
    .sort({ date: -1 })
    .limit(200)
    .lean();

  res.json({
    success: true,
    data: repayments.map((r) => ({
      ...r,
      amount: fromMinorUnits(r.amountMinor, r.currency),
    })),
  });
});

router.get('/:id/repayments', requireWorkspace('viewer'), async (req, res) => {
  const repayments = await Repayment.find({
    workspaceId: req.workspace.id,
    loanId: req.params.id,
  })
    .populate('accountId', 'name currency')
    .populate('createdBy', 'name')
    .sort({ date: -1 })
    .lean();

  res.json({
    success: true,
    data: repayments.map((r) => ({
      ...r,
      amount: fromMinorUnits(r.amountMinor, r.currency),
    })),
  });
});

router.post('/', requireWorkspace('member'), validateBody(createLoanSchema), async (req, res) => {
  const body = req.body;
  const account = await Account.findOne({
    _id: body.accountId,
    workspaceId: req.workspace.id,
  });

  if (!account) {
    res.status(404).json({ success: false, message: 'Account not found' });
    return;
  }

  let personId = body.personId;
  if (!personId) {
    const existingPerson = await Person.findOne({
      workspaceId: req.workspace.id,
      name: new RegExp(`^${body.personName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (existingPerson) {
      personId = existingPerson._id.toString();
    } else {
      const createdPerson = await Person.create({
        workspaceId: req.workspace.id,
        name: body.personName,
        phone: body.personPhone,
        createdBy: req.user.id,
      });
      personId = createdPerson._id.toString();
    }
  }

  const currency = (body.currency || account.currency).toUpperCase();
  const baseCurrency = req.workspace.baseCurrency;
  const principalMinor = toMinorUnits(body.amount, currency);
  const { rate } = await getRateBetween(currency, baseCurrency);
  const baseAmountMinor = convertMinorUnits(principalMinor, currency, baseCurrency, rate);

  const loan = await Loan.create({
    workspaceId: req.workspace.id,
    direction: body.direction,
    personId,
    personName: body.personName,
    personPhone: body.personPhone,
    accountId: account._id,
    principalMinor,
    paidMinor: 0,
    remainingMinor: principalMinor,
    currency,
    exchangeRateToBase: rate,
    baseAmountMinor,
    loanDate: body.loanDate,
    dueDate: body.dueDate,
    description: body.description,
    status: 'pending',
    createdBy: req.user.id,
  });

  if (body.affectAccountBalance) {
    let accDelta = principalMinor;
    if (currency !== account.currency) {
      const accRate = (await getRateBetween(currency, account.currency)).rate;
      accDelta = convertMinorUnits(principalMinor, currency, account.currency, accRate);
    }

    if (body.direction === 'given') {
      account.balanceMinor -= accDelta;
    } else {
      account.balanceMinor += accDelta;
    }
    await account.save();

    await Transaction.create({
      workspaceId: req.workspace.id,
      accountId: account._id,
      type: body.direction === 'given' ? 'expense' : 'income',
      module: 'loan_disbursement',
      categoryName: body.direction === 'given' ? 'Money Given' : 'Money Borrowed',
      amountMinor: principalMinor,
      currency,
      exchangeRateToBase: rate,
      baseCurrency,
      baseAmountMinor,
      date: body.loanDate,
      description: `${body.direction === 'given' ? 'Lent to' : 'Borrowed from'} ${body.personName}`,
      notes: body.description,
      personId,
      loanId: loan._id,
      createdBy: req.user.id,
    });
  }

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'loan.create',
    entityType: 'Loan',
    entityId: loan._id.toString(),
    details: { direction: body.direction, principalMinor, currency },
  });

  res.status(201).json({
    success: true,
    data: {
      ...loan.toObject(),
      principal: fromMinorUnits(loan.principalMinor, loan.currency),
      paid: 0,
      remaining: fromMinorUnits(loan.remainingMinor, loan.currency),
    },
  });
});

router.post('/:id/repayments', requireWorkspace('member'), validateBody(repaymentSchema), async (req, res) => {
  const loan = await Loan.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });

  if (!loan) {
    res.status(404).json({ success: false, message: 'Loan record not found' });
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

  const amountMinor = toMinorUnits(req.body.amount, loan.currency);
  if (amountMinor > loan.remainingMinor) {
    res.status(400).json({
      success: false,
      message: 'Repayment amount exceeds remaining balance',
    });
    return;
  }

  const baseCurrency = req.workspace.baseCurrency;
  const { rate } = await getRateBetween(loan.currency, baseCurrency);
  const baseAmountMinor = convertMinorUnits(amountMinor, loan.currency, baseCurrency, rate);

  let accDelta = amountMinor;
  if (loan.currency !== account.currency) {
    const accRate = (await getRateBetween(loan.currency, account.currency)).rate;
    accDelta = convertMinorUnits(amountMinor, loan.currency, account.currency, accRate);
  }

  if (loan.direction === 'given') {
    account.balanceMinor += accDelta;
  } else {
    account.balanceMinor -= accDelta;
  }
  await account.save();

  const tx = await Transaction.create({
    workspaceId: req.workspace.id,
    accountId: account._id,
    type: loan.direction === 'given' ? 'income' : 'expense',
    module: 'loan_repayment',
    categoryName: loan.direction === 'given' ? 'Receivable Repayment' : 'Loan Repayment',
    amountMinor,
    currency: loan.currency,
    exchangeRateToBase: rate,
    baseCurrency,
    baseAmountMinor,
    date: req.body.date,
    description: `${loan.direction === 'given' ? 'Received from' : 'Paid to'} ${loan.personName}`,
    notes: req.body.notes,
    personId: loan.personId,
    loanId: loan._id,
    createdBy: req.user.id,
  });

  const repayment = await Repayment.create({
    workspaceId: req.workspace.id,
    loanId: loan._id,
    accountId: account._id,
    amountMinor,
    currency: loan.currency,
    exchangeRateToBase: rate,
    baseAmountMinor,
    date: req.body.date,
    notes: req.body.notes,
    transactionId: tx._id,
    createdBy: req.user.id,
  });

  loan.paidMinor += amountMinor;
  loan.remainingMinor -= amountMinor;
  loan.status = loan.remainingMinor === 0 ? 'paid' : 'partially_paid';
  loan.updatedBy = req.user.id;
  await loan.save();

  await recordAudit({
    req,
    workspaceId: req.workspace.id,
    userId: req.user.id,
    action: 'loan.repayment',
    entityType: 'Repayment',
    entityId: repayment._id.toString(),
    details: { loanId: loan._id.toString(), amountMinor, currency: loan.currency },
  });

  res.status(201).json({
    success: true,
    data: {
      repayment: {
        ...repayment.toObject(),
        amount: fromMinorUnits(repayment.amountMinor, repayment.currency),
      },
      loan: {
        ...loan.toObject(),
        principal: fromMinorUnits(loan.principalMinor, loan.currency),
        paid: fromMinorUnits(loan.paidMinor, loan.currency),
        remaining: fromMinorUnits(loan.remainingMinor, loan.currency),
      },
    },
  });
});

router.delete('/:id', requireWorkspace('admin'), async (req, res) => {
  const loan = await Loan.findOne({ _id: req.params.id, workspaceId: req.workspace.id });
  if (!loan) {
    res.status(404).json({ success: false, message: 'Loan not found' });
    return;
  }
  await Repayment.deleteMany({ loanId: loan._id });
  await loan.deleteOne();
  res.json({ success: true, message: 'Loan deleted' });
});

module.exports = router;
