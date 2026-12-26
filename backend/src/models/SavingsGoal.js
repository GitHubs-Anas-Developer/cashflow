const mongoose = require('mongoose');
const { Schema } = mongoose;

const contributionSchema = new Schema(
  {
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    amountMinor: { type: Number, required: true, validate: Number.isInteger, min: 1 },
    currency: { type: String, required: true, uppercase: true, length: 3 },
    date: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true, maxlength: 300 },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: true, timestamps: true }
);

const savingsGoalSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: ['emergency_fund', 'travel', 'education', 'vehicle', 'home', 'marriage', 'other'],
      default: 'other',
    },
    targetMinor: { type: Number, required: true, validate: Number.isInteger, min: 1 },
    savedMinor: { type: Number, required: true, default: 0, validate: Number.isInteger, min: 0 },
    currency: { type: String, required: true, uppercase: true, length: 3 },
    targetDate: { type: Date },
    status: {
      type: String,
      enum: ['active', 'completed', 'paused'],
      default: 'active',
    },
    notes: { type: String, trim: true, maxlength: 500 },
    contributions: { type: [contributionSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

savingsGoalSchema.index({ workspaceId: 1, status: 1, targetDate: 1 });

const SavingsGoal = mongoose.model('SavingsGoal', savingsGoalSchema);
module.exports = { SavingsGoal };
