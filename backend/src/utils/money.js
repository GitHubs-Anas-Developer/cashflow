/**
 * Monetary arithmetic utilities using integer minor units (e.g., cents/paise/fils)
 * to avoid IEEE 754 floating-point precision errors in financial balances.
 */

const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW',
  'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
]);

const THREE_DECIMAL_CURRENCIES = new Set([
  'BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND',
]);

function getCurrencyDecimals(currency) {
  const code = String(currency).toUpperCase();
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 3;
  return 2;
}

function toMinorUnits(amount, currency) {
  const decimals = getCurrencyDecimals(currency);
  const str = typeof amount === 'number' ? amount.toFixed(decimals + 2) : String(amount).trim();

  if (!/^-?\d+(\.\d+)?$/.test(str)) {
    throw new Error(`Invalid monetary amount: ${amount}`);
  }

  const negative = str.startsWith('-');
  const unsigned = negative ? str.slice(1) : str;
  const [intPart, fracPart = ''] = unsigned.split('.');

  if (decimals === 0) {
    const rounded = Math.round(Number(`${intPart}.${fracPart || '0'}`));
    return negative ? -rounded : rounded;
  }

  const padded = (fracPart + '0'.repeat(decimals + 1)).slice(0, decimals + 1);
  const mainFrac = padded.slice(0, decimals);
  const roundDigit = Number(padded[decimals]);
  let minor = Number(intPart) * 10 ** decimals + Number(mainFrac);
  if (roundDigit >= 5) {
    minor += 1;
  }
  return negative ? -minor : minor;
}

function fromMinorUnits(minorUnits, currency) {
  const decimals = getCurrencyDecimals(currency);
  return minorUnits / 10 ** decimals;
}

function convertMinorUnits(minorUnits, fromCurrency, toCurrency, rate) {
  if (String(fromCurrency).toUpperCase() === String(toCurrency).toUpperCase()) {
    return minorUnits;
  }
  const fromDec = getCurrencyDecimals(fromCurrency);
  const toDec = getCurrencyDecimals(toCurrency);
  const majorFrom = minorUnits / 10 ** fromDec;
  const majorTo = majorFrom * rate;
  return Math.round(majorTo * 10 ** toDec);
}

function formatMoney(minorUnits, currency, locale = 'en-US') {
  const code = String(currency).toUpperCase();
  const decimals = getCurrencyDecimals(code);
  const major = fromMinorUnits(minorUnits, code);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(major);
  } catch {
    return `${code} ${major.toFixed(decimals)}`;
  }
}

module.exports = {
  getCurrencyDecimals,
  toMinorUnits,
  fromMinorUnits,
  convertMinorUnits,
  formatMoney,
};
