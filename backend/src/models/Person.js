const mongoose = require('mongoose');
const { Schema } = mongoose;

const personSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, trim: true, maxlength: 40 },
    email: { type: String, trim: true, lowercase: true, maxlength: 150 },
    country: { type: String, uppercase: true, length: 2 },
    notes: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

personSchema.index({ workspaceId: 1, name: 1 });

const Person = mongoose.model('Person', personSchema);
module.exports = { Person };
