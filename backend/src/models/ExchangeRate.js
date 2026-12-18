const mongoose = require('mongoose');
const { Schema } = mongoose;

const exchangeRateSchema = new Schema(
  {
    baseCurrency: { type: String, required: true, uppercase: true, length: 3 },
    dateKey: { type: String, required: true },
    rates: { type: Schema.Types.Mixed, required: true },
    source: { type: String, default: 'open.er-api.com' },
    fetchedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

exchangeRateSchema.index({ baseCurrency: 1, dateKey: 1 }, { unique: true });

const ExchangeRate = mongoose.model('ExchangeRate', exchangeRateSchema);
module.exports = { ExchangeRate };
