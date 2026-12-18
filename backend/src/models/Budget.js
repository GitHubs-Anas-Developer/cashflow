const mongoose = require('mongoose');
const { Schema } = mongoose;

const budgetSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    module: {
      type: String,
      enum: ['expense', 'house', 'marriage', 'other', 'overall'],
      required: true,
    },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category' },
    categoryName: { type: String, trim: true },
    limitMinor: { type: Number, required: true, validate: Number.isInteger, min: 1 },
    currency: { type: String, required: true, uppercase: true, length: 3 },
    period: { type: String, enum: ['monthly', 'yearly', 'one_time'], default: 'monthly' },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    alertThresholdPercent: { type: Number, default: 80, min: 1, max: 100 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const Budget = mongoose.model('Budget', budgetSchema);
module.exports = { Budget };
