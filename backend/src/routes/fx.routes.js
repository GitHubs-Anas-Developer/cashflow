const { Router } = require('express');
const { requireAuth } = require('../middleware/auth');
const { ExchangeRate } = require('../models/ExchangeRate');
const { getExchangeRates, getRateBetween } = require('../services/fx.service');
const { convertMinorUnits, fromMinorUnits, toMinorUnits } = require('../utils/money');

const router = Router();
router.use(requireAuth);

router.get('/rates', async (req, res) => {
  const base = String(req.query.base || 'USD').toUpperCase();
  const data = await getExchangeRates(base);
  res.json({ success: true, data });
});

router.get('/convert', async (req, res) => {
  const from = String(req.query.from || 'USD').toUpperCase();
  const to = String(req.query.to || 'USD').toUpperCase();
  const amount = Number(req.query.amount ?? 1);

  if (!Number.isFinite(amount) || amount < 0) {
    res.status(400).json({ success: false, message: 'Invalid amount' });
    return;
  }

  const { rate, source, fetchedAt } = await getRateBetween(from, to);
  const fromMinor = toMinorUnits(amount, from);
  const toMinor = convertMinorUnits(fromMinor, from, to, rate);

  res.json({
    success: true,
    data: {
      from,
      to,
      amount,
      convertedAmount: fromMinorUnits(toMinor, to),
      rate,
      source,
      fetchedAt,
    },
  });
});

router.get('/history', async (req, res) => {
  const base = String(req.query.base || 'USD').toUpperCase();
  const history = await ExchangeRate.find({ baseCurrency: base })
    .sort({ dateKey: -1 })
    .limit(30)
    .lean();

  res.json({ success: true, data: history });
});

module.exports = router;
