const mongoose = require('mongoose');
const { Schema } = mongoose;

const recurringTransactionSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    toAccountId: { type: Schema.Types.ObjectId, ref: 'Account' },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    type: { type: String, enum: ['income', 'expense', 'transfer'], required: true },
    module: {
      type: String,
      enum: ['income', 'expense', 'house', 'marriage', 'other', 'transfer'],
      required: true,
    },
    categoryName: { type: String, required: true, trim: true, maxlength: 80 },
    amountMinor: { type: Number, required: true, validate: Number.isInteger, min: 1 },
    currency: { type: String, required: true, uppercase: true, length: 3 },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'yearly'],
      default: 'monthly',
    },
    nextDueDate: { type: Date, required: true },
    lastExecutedAt: { type: Date },
    reminderDaysBefore: { type: Number, default: 3, min: 0, max: 30 },
    isBill: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    notes: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

recurringTransactionSchema.index({ workspaceId: 1, isActive: 1, nextDueDate: 1 });

const RecurringTransaction = mongoose.model('RecurringTransaction', recurringTransactionSchema);
module.exports = { RecurringTransaction };
