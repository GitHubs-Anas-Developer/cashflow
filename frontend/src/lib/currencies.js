export function getFlagEmoji(countryCode) {
  const code = String(countryCode || '').toUpperCase();
  if (code.length !== 2) return '🌐';
  return String.fromCodePoint(
    ...[...code].map((char) => 127397 + char.charCodeAt(0))
  );
}

const POPULAR_COUNTRIES = [
  { code: 'US', name: 'United States', currency: 'USD', locale: 'en-US' },
  { code: 'IN', name: 'India', currency: 'INR', locale: 'en-IN' },
  { code: 'AE', name: 'United Arab Emirates', currency: 'AED', locale: 'en-AE' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', locale: 'en-GB' },
  { code: 'DE', name: 'Germany', currency: 'EUR', locale: 'de-DE' },
  { code: 'FR', name: 'France', currency: 'EUR', locale: 'fr-FR' },
  { code: 'SA', name: 'Saudi Arabia', currency: 'SAR', locale: 'en-SA' },
  { code: 'QA', name: 'Qatar', currency: 'QAR', locale: 'en-QA' },
  { code: 'OM', name: 'Oman', currency: 'OMR', locale: 'en-OM' },
  { code: 'KW', name: 'Kuwait', currency: 'KWD', locale: 'en-KW' },
  { code: 'BH', name: 'Bahrain', currency: 'BHD', locale: 'en-BH' },
  { code: 'CA', name: 'Canada', currency: 'CAD', locale: 'en-CA' },
  { code: 'AU', name: 'Australia', currency: 'AUD', locale: 'en-AU' },
  { code: 'JP', name: 'Japan', currency: 'JPY', locale: 'ja-JP' },
  { code: 'SG', name: 'Singapore', currency: 'SGD', locale: 'en-SG' },
  { code: 'CH', name: 'Switzerland', currency: 'CHF', locale: 'de-CH' },
  { code: 'CN', name: 'China', currency: 'CNY', locale: 'zh-CN' },
  { code: 'MY', name: 'Malaysia', currency: 'MYR', locale: 'ms-MY' },
  { code: 'PK', name: 'Pakistan', currency: 'PKR', locale: 'en-PK' },
  { code: 'BD', name: 'Bangladesh', currency: 'BDT', locale: 'en-BD' },
  { code: 'LK', name: 'Sri Lanka', currency: 'LKR', locale: 'en-LK' },
  { code: 'NP', name: 'Nepal', currency: 'NPR', locale: 'en-NP' },
  { code: 'EG', name: 'Egypt', currency: 'EGP', locale: 'en-EG' },
  { code: 'ZA', name: 'South Africa', currency: 'ZAR', locale: 'en-ZA' },
  { code: 'NG', name: 'Nigeria', currency: 'NGN', locale: 'en-NG' },
  { code: 'KE', name: 'Kenya', currency: 'KES', locale: 'en-KE' },
  { code: 'TR', name: 'Turkey', currency: 'TRY', locale: 'tr-TR' },
  { code: 'ID', name: 'Indonesia', currency: 'IDR', locale: 'id-ID' },
  { code: 'PH', name: 'Philippines', currency: 'PHP', locale: 'en-PH' },
  { code: 'TH', name: 'Thailand', currency: 'THB', locale: 'th-TH' },
  { code: 'VN', name: 'Vietnam', currency: 'VND', locale: 'vi-VN' },
  { code: 'KR', name: 'South Korea', currency: 'KRW', locale: 'ko-KR' },
  { code: 'BR', name: 'Brazil', currency: 'BRL', locale: 'pt-BR' },
  { code: 'MX', name: 'Mexico', currency: 'MXN', locale: 'es-MX' },
  { code: 'NZ', name: 'New Zealand', currency: 'NZD', locale: 'en-NZ' },
  { code: 'HK', name: 'Hong Kong', currency: 'HKD', locale: 'en-HK' },
  { code: 'SE', name: 'Sweden', currency: 'SEK', locale: 'sv-SE' },
  { code: 'NO', name: 'Norway', currency: 'NOK', locale: 'nb-NO' },
  { code: 'DK', name: 'Denmark', currency: 'DKK', locale: 'da-DK' },
  { code: 'PL', name: 'Poland', currency: 'PLN', locale: 'pl-PL' },
  { code: 'ES', name: 'Spain', currency: 'EUR', locale: 'es-ES' },
  { code: 'IT', name: 'Italy', currency: 'EUR', locale: 'it-IT' },
  { code: 'NL', name: 'Netherlands', currency: 'EUR', locale: 'nl-NL' },
  { code: 'IE', name: 'Ireland', currency: 'EUR', locale: 'en-IE' },
];

export const COUNTRIES = POPULAR_COUNTRIES.map((c) => ({
  ...c,
  flag: getFlagEmoji(c.code),
}));

const ZERO_DECIMALS = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW',
  'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
]);

const THREE_DECIMALS = new Set(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']);

export function getCurrencyDecimals(code) {
  const c = String(code || 'USD').toUpperCase();
  if (ZERO_DECIMALS.has(c)) return 0;
  if (THREE_DECIMALS.has(c)) return 3;
  return 2;
}

export function getAllCurrencies() {
  let codes = [];
  try {
    if (typeof Intl !== 'undefined' && 'supportedValuesOf' in Intl) {
      codes = Intl.supportedValuesOf('currency');
    }
  } catch {
    codes = [];
  }

  if (codes.length === 0) {
    codes = Array.from(new Set(POPULAR_COUNTRIES.map((c) => c.currency)));
  }

  const displayNames =
    typeof Intl !== 'undefined' && 'DisplayNames' in Intl
      ? new Intl.DisplayNames(['en'], { type: 'currency' })
      : null;

  return codes.map((code) => {
    let symbol = code;
    try {
      const parts = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: code,
      }).formatToParts(0);
      symbol = parts.find((p) => p.type === 'currency')?.value || code;
    } catch {
      symbol = code;
    }
    return {
      code,
      name: displayNames?.of(code) || code,
      symbol,
      decimals: getCurrencyDecimals(code),
    };
  });
}

export function formatCurrency(amount, currency, locale = 'en-US') {
  const code = (currency || 'USD').toUpperCase();
  const decimals = getCurrencyDecimals(code);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(amount);
  } catch {
    return `${code} ${Number(amount).toFixed(decimals)}`;
  }
}
