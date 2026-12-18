'use client';

import { COUNTRIES } from '@/lib/currencies';

export function CountrySelect({
  value,
  onChange,
  className = '',
  id,
  disabled,
}) {
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={(e) => {
        const selected = COUNTRIES.find((c) => c.code === e.target.value);
        onChange(e.target.value, selected?.currency, selected?.locale);
      }}
      className={`w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#0755E9] focus:outline-none focus:ring-2 focus:ring-[#0755E9]/20 ${className}`}
    >
      {COUNTRIES.map((c) => (
        <option key={c.code} value={c.code}>
          {c.flag} {c.name} ({c.currency})
        </option>
      ))}
    </select>
  );
}
