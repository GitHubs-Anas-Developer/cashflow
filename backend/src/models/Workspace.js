const mongoose = require('mongoose');
const { Schema } = mongoose;

const workspaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500 },
    type: { type: String, enum: ['personal', 'family', 'business'], default: 'personal' },
    baseCurrency: { type: String, required: true, uppercase: true, length: 3, default: 'USD' },
    country: { type: String, required: true, uppercase: true, length: 2, default: 'US' },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Workspace = mongoose.model('Workspace', workspaceSchema);
module.exports = { Workspace };
