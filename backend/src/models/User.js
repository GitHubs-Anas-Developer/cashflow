const mongoose = require('mongoose');
const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    defaultCountry: { type: String, default: 'US', uppercase: true, length: 2 },
    defaultCurrency: { type: String, default: 'USD', uppercase: true, length: 3 },
    locale: { type: String, default: 'en-US' },
    theme: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
    activeWorkspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace' },
    refreshTokenHashes: { type: [String], default: [] },
    resetPasswordTokenHash: { type: String },
    resetPasswordExpiresAt: { type: Date },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);
module.exports = { User };
