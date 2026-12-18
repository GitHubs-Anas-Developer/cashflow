const { env } = require('../config/env');
const { ExchangeRate } = require('../models/ExchangeRate');

const FALLBACK_USD_RATES = {
  USD: 1, EUR: 0.92, GBP: 0.79, INR: 84.5, AED: 3.6725, SAR: 3.75,
  QAR: 3.64, OMR: 0.3845, KWD: 0.307, BHD: 0.376, CAD: 1.4, AUD: 1.54,
  JPY: 154.0, CHF: 0.88, SGD: 1.34, CNY: 7.24, MYR: 4.46, PKR: 278.0,
  BDT: 119.5, LKR: 291.0, NPR: 135.2, EGP: 49.5, ZAR: 18.1, NGN: 1650.0,
  KES: 129.0, TRY: 34.5, IDR: 15850.0, PHP: 58.6, THB: 34.4, VND: 25400.0,
  KRW: 1395.0, BRL: 5.8, MXN: 20.3, NZD: 1.69, HKD: 7.78, SEK: 10.9,
  NOK: 11.0, DKK: 6.88, PLN: 4.06,
};

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function buildFallbackRates(baseCurrency) {
  const base = baseCurrency.toUpperCase();
  const basePerUsd = FALLBACK_USD_RATES[base] || 1;
  const rates = {};
  for (const [code, usdRate] of Object.entries(FALLBACK_USD_RATES)) {
    rates[code] = Number((usdRate / basePerUsd).toFixed(6));
  }
  rates[base] = 1;
  return rates;
}

async function getExchangeRates(baseCurrency) {
  const base = String(baseCurrency).toUpperCase();
  const dateKey = getTodayKey();

  const cached = await ExchangeRate.findOne({ baseCurrency: base, dateKey }).lean();
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < 6 * 60 * 60 * 1000) {
    return {
      baseCurrency: cached.baseCurrency,
      dateKey: cached.dateKey,
      rates: cached.rates,
      source: cached.source,
      fetchedAt: cached.fetchedAt,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(`${env.EXCHANGE_RATE_API_URL}/${base}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (response.ok) {
      const json = await response.json();
      if (json.rates && typeof json.rates === 'object') {
        const fetchedAt = new Date();
        await ExchangeRate.findOneAndUpdate(
          { baseCurrency: base, dateKey },
          { baseCurrency: base, dateKey, rates: json.rates, source: 'open.er-api.com', fetchedAt },
          { upsert: true, new: true }
        );
        return { baseCurrency: base, dateKey, rates: json.rates, source: 'open.er-api.com', fetchedAt };
      }
    }
  } catch {
    // Fall back to latest stored historical rate or baseline
  }

  const latestStored = await ExchangeRate.findOne({ baseCurrency: base }).sort({ dateKey: -1 }).lean();
  if (latestStored) {
    return {
      baseCurrency: latestStored.baseCurrency,
      dateKey: latestStored.dateKey,
      rates: latestStored.rates,
      source: `${latestStored.source} (cached)`,
      fetchedAt: latestStored.fetchedAt,
    };
  }

  const fallbackRates = buildFallbackRates(base);
  const fetchedAt = new Date();
  await ExchangeRate.findOneAndUpdate(
    { baseCurrency: base, dateKey },
    { baseCurrency: base, dateKey, rates: fallbackRates, source: 'offline-fallback', fetchedAt },
    { upsert: true }
  );

  return { baseCurrency: base, dateKey, rates: fallbackRates, source: 'offline-fallback', fetchedAt };
}

async function getRateBetween(fromCurrency, toCurrency) {
  const from = String(fromCurrency).toUpperCase();
  const to = String(toCurrency).toUpperCase();
  if (from === to) {
    return { rate: 1, source: 'identity', fetchedAt: new Date() };
  }

  const data = await getExchangeRates(from);
  const rate = data.rates[to];
  if (!rate || !Number.isFinite(rate)) {
    throw new Error(`Exchange rate unavailable for ${from} -> ${to}`);
  }
  return { rate, source: data.source, fetchedAt: data.fetchedAt };
}

module.exports = { getExchangeRates, getRateBetween };
