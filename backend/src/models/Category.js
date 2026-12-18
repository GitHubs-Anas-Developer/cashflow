const mongoose = require('mongoose');
const { Schema } = mongoose;

const categorySchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    module: {
      type: String,
      enum: ['income', 'expense', 'house', 'marriage', 'other'],
      required: true,
    },
    subcategories: { type: [String], default: [] },
    icon: { type: String, default: 'tag' },
    color: { type: String, default: '#0755E9' },
    isSystem: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

categorySchema.index({ workspaceId: 1, module: 1, name: 1 }, { unique: true });

const Category = mongoose.model('Category', categorySchema);
module.exports = { Category };
