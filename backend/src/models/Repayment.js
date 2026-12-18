const mongoose = require('mongoose');
const { Schema } = mongoose;

const repaymentSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    loanId: { type: Schema.Types.ObjectId, ref: 'Loan', required: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    amountMinor: { type: Number, required: true, validate: Number.isInteger, min: 1 },
    currency: { type: String, required: true, uppercase: true, length: 3 },
    exchangeRateToBase: { type: Number, required: true, min: 0.0000001 },
    baseAmountMinor: { type: Number, required: true, validate: Number.isInteger, min: 0 },
    date: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 500 },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

repaymentSchema.index({ workspaceId: 1, loanId: 1, date: -1 });

const Repayment = mongoose.model('Repayment', repaymentSchema);
module.exports = { Repayment };
