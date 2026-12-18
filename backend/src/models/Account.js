const mongoose = require('mongoose');
const { Schema } = mongoose;

const accountSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: {
      type: String,
      enum: ['cash', 'bank', 'credit_card', 'debit_card', 'digital_wallet', 'upi', 'international'],
      required: true,
    },
    currency: { type: String, required: true, uppercase: true, length: 3 },
    country: { type: String, required: true, uppercase: true, length: 2, default: 'US' },
    balanceMinor: { type: Number, required: true, default: 0, validate: Number.isInteger },
    initialBalanceMinor: { type: Number, required: true, default: 0, validate: Number.isInteger },
    institutionName: { type: String, trim: true, maxlength: 100 },
    accountNumberLast4: { type: String, trim: true, maxlength: 4 },
    isArchived: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

accountSchema.index({ workspaceId: 1, isArchived: 1 });

const Account = mongoose.model('Account', accountSchema);
module.exports = { Account };
