const { Router } = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { requireWorkspace } = require('../middleware/workspace');
const { Loan } = require('../models/Loan');
const { Person } = require('../models/Person');
const { Transaction } = require('../models/Transaction');

const router = Router();

const personSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email().optional().or(z.literal('')),
  country: z.string().length(2).optional(),
  notes: z.string().trim().max(1000).optional(),
});

router.use(requireAuth);

router.get('/', requireWorkspace('viewer'), async (req, res) => {
  const people = await Person.find({ workspaceId: req.workspace.id }).sort({ name: 1 }).lean();
  const loans = await Loan.find({ workspaceId: req.workspace.id }).lean();

  const enriched = people.map((p) => {
    const personLoans = loans.filter((l) => l.personId?.toString() === p._id.toString());
    const receivableMinor = personLoans
      .filter((l) => l.direction === 'given' && l.status !== 'paid')
      .reduce((sum, l) => sum + l.baseAmountMinor * (l.remainingMinor / l.principalMinor), 0);
    const payableMinor = personLoans
      .filter((l) => l.direction === 'borrowed' && l.status !== 'paid')
      .reduce((sum, l) => sum + l.baseAmountMinor * (l.remainingMinor / l.principalMinor), 0);

    return {
      ...p,
      loansCount: personLoans.length,
      receivableBaseMinor: Math.round(receivableMinor),
      payableBaseMinor: Math.round(payableMinor),
    };
  });

  res.json({ success: true, data: enriched });
});

router.get('/:id/ledger', requireWorkspace('viewer'), async (req, res) => {
  const person = await Person.findOne({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  }).lean();

  if (!person) {
    res.status(404).json({ success: false, message: 'Person not found' });
    return;
  }

  const [loans, transactions] = await Promise.all([
    Loan.find({ workspaceId: req.workspace.id, personId: person._id }).sort({ loanDate: -1 }).lean(),
    Transaction.find({ workspaceId: req.workspace.id, personId: person._id })
      .populate('accountId', 'name currency')
      .sort({ date: -1 })
      .lean(),
  ]);

  res.json({ success: true, data: { person, loans, transactions } });
});

router.post('/', requireWorkspace('member'), validateBody(personSchema), async (req, res) => {
  const person = await Person.create({
    ...req.body,
    email: req.body.email || undefined,
    country: req.body.country?.toUpperCase(),
    workspaceId: req.workspace.id,
    createdBy: req.user.id,
  });
  res.status(201).json({ success: true, data: person });
});

router.patch('/:id', requireWorkspace('member'), validateBody(personSchema.partial()), async (req, res) => {
  const updated = await Person.findOneAndUpdate(
    { _id: req.params.id, workspaceId: req.workspace.id },
    { ...req.body, updatedBy: req.user.id },
    { new: true }
  );
  if (!updated) {
    res.status(404).json({ success: false, message: 'Person not found' });
    return;
  }
  res.json({ success: true, data: updated });
});

router.delete('/:id', requireWorkspace('admin'), async (req, res) => {
  const deleted = await Person.findOneAndDelete({
    _id: req.params.id,
    workspaceId: req.workspace.id,
  });
  if (!deleted) {
    res.status(404).json({ success: false, message: 'Person not found' });
    return;
  }
  res.json({ success: true, message: 'Person deleted' });
});

module.exports = router;
