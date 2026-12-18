const ExcelJS = require('exceljs');
const { Router } = require('express');
const mongoose = require('mongoose');
const PDFDocument = require('pdfkit');
const { requireAuth } = require('../middleware/auth');
const { requireWorkspace } = require('../middleware/workspace');
const { Loan } = require('../models/Loan');
const { Transaction } = require('../models/Transaction');
const { formatMoney, fromMinorUnits } = require('../utils/money');

const router = Router();
router.use(requireAuth);

router.get('/summary', requireWorkspace('viewer'), async (req, res) => {
  const workspaceId = new mongoose.Types.ObjectId(req.workspace.id);
  const baseCurrency = req.workspace.baseCurrency;
  const { startDate, endDate, module } = req.query;

  const match = { workspaceId };
  if (module) match.module = module;
  if (startDate || endDate) {
    const dr = {};
    if (startDate) dr.$gte = new Date(startDate);
    if (endDate) {
      const e = new Date(endDate);
      e.setHours(23, 59, 59, 999);
      dr.$lte = e;
    }
    match.date = dr;
  }

  const [byCategory, byCountry, byCurrency, byModule, loans] = await Promise.all([
    Transaction.aggregate([
      { $match: { ...match, type: 'expense' } },
      { $group: { _id: '$categoryName', totalBaseMinor: { $sum: '$baseAmountMinor' }, count: { $sum: 1 } } },
      { $sort: { totalBaseMinor: -1 } },
    ]),
    Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: { country: '$country', type: '$type' },
          totalBaseMinor: { $sum: '$baseAmountMinor' },
        },
      },
    ]),
    Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: { currency: '$currency', type: '$type' },
          totalNativeMinor: { $sum: '$amountMinor' },
          totalBaseMinor: { $sum: '$baseAmountMinor' },
        },
      },
    ]),
    Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: { module: '$module', type: '$type' },
          totalBaseMinor: { $sum: '$baseAmountMinor' },
          count: { $sum: 1 },
        },
      },
    ]),
    Loan.find({ workspaceId }).lean(),
  ]);

  res.json({
    success: true,
    data: {
      baseCurrency,
      byCategory: byCategory.map((c) => ({
        category: c._id,
        amount: fromMinorUnits(c.totalBaseMinor, baseCurrency),
        count: c.count,
      })),
      byCountry: byCountry.map((c) => ({
        country: c._id.country || 'UN',
        type: c._id.type,
        amount: fromMinorUnits(c.totalBaseMinor, baseCurrency),
      })),
      byCurrency: byCurrency.map((c) => ({
        currency: c._id.currency,
        type: c._id.type,
        nativeAmount: fromMinorUnits(c.totalNativeMinor, c._id.currency),
        baseAmount: fromMinorUnits(c.totalBaseMinor, baseCurrency),
      })),
      byModule: byModule.map((m) => ({
        module: m._id.module,
        type: m._id.type,
        amount: fromMinorUnits(m.totalBaseMinor, baseCurrency),
        count: m.count,
      })),
      loansSummary: {
        receivablesCount: loans.filter((l) => l.direction === 'given').length,
        payablesCount: loans.filter((l) => l.direction === 'borrowed').length,
      },
    },
  });
});

router.get('/export/excel', requireWorkspace('viewer'), async (req, res) => {
  const { startDate, endDate, module } = req.query;
  const filter = { workspaceId: req.workspace.id };
  if (module) filter.module = module;
  if (startDate || endDate) {
    const dr = {};
    if (startDate) dr.$gte = new Date(startDate);
    if (endDate) dr.$lte = new Date(endDate);
    filter.date = dr;
  }

  const transactions = await Transaction.find(filter)
    .populate('accountId', 'name currency')
    .populate('createdBy', 'name')
    .sort({ date: -1 })
    .limit(5000)
    .lean();

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('CashFlow Report');
  sheet.columns = [
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Type', key: 'type', width: 10 },
    { header: 'Module', key: 'module', width: 16 },
    { header: 'Category', key: 'category', width: 20 },
    { header: 'Description', key: 'description', width: 32 },
    { header: 'Account', key: 'account', width: 20 },
    { header: 'Original Amount', key: 'amount', width: 16 },
    { header: 'Currency', key: 'currency', width: 10 },
    { header: 'FX Rate', key: 'rate', width: 12 },
    { header: `Base (${req.workspace.baseCurrency})`, key: 'baseAmount', width: 18 },
    { header: 'Created By', key: 'createdBy', width: 18 },
  ];

  for (const tx of transactions) {
    sheet.addRow({
      date: new Date(tx.date).toISOString().slice(0, 10),
      type: tx.type,
      module: tx.module,
      category: tx.categoryName,
      description: tx.description,
      account: tx.accountId?.name || '',
      amount: fromMinorUnits(tx.amountMinor, tx.currency),
      currency: tx.currency,
      rate: tx.exchangeRateToBase,
      baseAmount: fromMinorUnits(tx.baseAmountMinor, tx.baseCurrency),
      createdBy: tx.createdBy?.name || '',
    });
  }

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="cashflow-report.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
});

router.get('/export/pdf', requireWorkspace('viewer'), async (req, res) => {
  const { startDate, endDate, module } = req.query;
  const filter = { workspaceId: req.workspace.id };
  if (module) filter.module = module;
  if (startDate || endDate) {
    const dr = {};
    if (startDate) dr.$gte = new Date(startDate);
    if (endDate) dr.$lte = new Date(endDate);
    filter.date = dr;
  }

  const transactions = await Transaction.find(filter)
    .sort({ date: -1 })
    .limit(500)
    .lean();

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="cashflow-report.pdf"');

  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  doc.pipe(res);

  doc.fontSize(20).fillColor('#082B70').text('CashFlow Financial Report', { align: 'left' });
  doc
    .fontSize(10)
    .fillColor('#64748B')
    .text(`Base Currency: ${req.workspace.baseCurrency}  |  Generated: ${new Date().toISOString().slice(0, 10)}`);
  doc.moveDown(1.5);

  for (const tx of transactions) {
    const line = `${new Date(tx.date).toISOString().slice(0, 10)}  |  ${tx.type.toUpperCase()}  |  ${tx.categoryName}  |  ${tx.description}  |  ${formatMoney(tx.amountMinor, tx.currency)}`;
    doc.fontSize(9).fillColor('#101828').text(line);
    doc.moveDown(0.3);
  }

  doc.end();
});

router.get('/export/csv', requireWorkspace('viewer'), async (req, res) => {
  const { startDate, endDate, module } = req.query;
  const filter = { workspaceId: req.workspace.id };
  if (module) filter.module = module;
  if (startDate || endDate) {
    const dr = {};
    if (startDate) dr.$gte = new Date(startDate);
    if (endDate) dr.$lte = new Date(endDate);
    filter.date = dr;
  }

  const transactions = await Transaction.find(filter)
    .populate('accountId', 'name currency')
    .populate('createdBy', 'name')
    .sort({ date: -1 })
    .limit(5000)
    .lean();

  const header = [
    'Date',
    'Type',
    'Module',
    'Category',
    'Description',
    'Account',
    'Amount',
    'Currency',
    'FX Rate',
    `Base (${req.workspace.baseCurrency})`,
    'Created By',
  ].join(',');

  const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const rows = transactions.map((tx) =>
    [
      new Date(tx.date).toISOString().slice(0, 10),
      tx.type,
      tx.module,
      tx.categoryName,
      tx.description,
      tx.accountId?.name || '',
      fromMinorUnits(tx.amountMinor, tx.currency),
      tx.currency,
      tx.exchangeRateToBase,
      fromMinorUnits(tx.baseAmountMinor, tx.baseCurrency),
      tx.createdBy?.name || '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="cashflow-report.csv"');
  res.send([header, ...rows].join('\n'));
});

module.exports = router;
