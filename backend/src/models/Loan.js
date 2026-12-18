const mongoose = require('mongoose');
const { Schema } = mongoose;

const loanSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    direction: { type: String, enum: ['given', 'borrowed'], required: true },
    personId: { type: Schema.Types.ObjectId, ref: 'Person' },
    personName: { type: String, required: true, trim: true, maxlength: 120 },
    personPhone: { type: String, trim: true, maxlength: 40 },
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    principalMinor: { type: Number, required: true, validate: Number.isInteger, min: 1 },
    paidMinor: { type: Number, required: true, default: 0, validate: Number.isInteger, min: 0 },
    remainingMinor: { type: Number, required: true, validate: Number.isInteger, min: 0 },
    currency: { type: String, required: true, uppercase: true, length: 3 },
    exchangeRateToBase: { type: Number, required: true, min: 0.0000001 },
    baseAmountMinor: { type: Number, required: true, validate: Number.isInteger, min: 0 },
    loanDate: { type: Date, required: true },
    dueDate: { type: Date },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    status: {
      type: String,
      enum: ['pending', 'partially_paid', 'paid', 'overdue'],
      default: 'pending',
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

loanSchema.index({ workspaceId: 1, direction: 1, status: 1 });
loanSchema.index({ workspaceId: 1, dueDate: 1 });

const Loan = mongoose.model('Loan', loanSchema);
module.exports = { Loan };
