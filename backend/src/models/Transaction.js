const mongoose = require('mongoose');
const { Schema } = mongoose;

const transactionSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    toAccountId: { type: Schema.Types.ObjectId, ref: 'Account' },
    type: { type: String, enum: ['income', 'expense', 'transfer'], required: true },
    module: {
      type: String,
      enum: [
        'income',
        'expense',
        'house',
        'marriage',
        'other',
        'loan_disbursement',
        'loan_repayment',
        'transfer',
      ],
      required: true,
    },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category' },
    categoryName: { type: String, required: true, trim: true, maxlength: 80 },
    subcategory: { type: String, trim: true, maxlength: 80 },
    amountMinor: { type: Number, required: true, validate: Number.isInteger, min: 1 },
    currency: { type: String, required: true, uppercase: true, length: 3 },
    exchangeRateToBase: { type: Number, required: true, min: 0.0000001 },
    baseCurrency: { type: String, required: true, uppercase: true, length: 3 },
    baseAmountMinor: { type: Number, required: true, validate: Number.isInteger, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'bank_transfer', 'card', 'upi', 'wallet', 'cheque', 'other'],
      default: 'bank_transfer',
    },
    date: { type: Date, required: true },
    description: { type: String, required: true, trim: true, maxlength: 250 },
    notes: { type: String, trim: true, maxlength: 2000 },
    attachments: [
      {
        name: { type: String, required: true },
        url: { type: String, required: true },
        mimeType: { type: String },
      },
    ],
    isRecurring: { type: Boolean, default: false },
    recurringFrequency: { type: String, enum: ['daily', 'weekly', 'monthly', 'yearly'] },
    personId: { type: Schema.Types.ObjectId, ref: 'Person' },
    loanId: { type: Schema.Types.ObjectId, ref: 'Loan' },
    country: { type: String, uppercase: true, length: 2 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

transactionSchema.index({ workspaceId: 1, date: -1 });
transactionSchema.index({ workspaceId: 1, module: 1, date: -1 });
transactionSchema.index({ workspaceId: 1, accountId: 1, date: -1 });
transactionSchema.index({ workspaceId: 1, type: 1, date: -1 });

const Transaction = mongoose.model('Transaction', transactionSchema);
module.exports = { Transaction };
