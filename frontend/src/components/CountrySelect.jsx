'use client';

import { Globe } from 'lucide-react';
import { COUNTRIES } from '@/lib/currencies';

export function CountrySelect({
  value,
  onChange,
  className = '',
  id,
  disabled,
}) {
  return (
    <div className="relative w-full">
      <Globe className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#667085]" />
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const selected = COUNTRIES.find((c) => c.code === e.target.value);
          onChange(e.target.value, selected?.currency, selected?.locale);
        }}
        className={`w-full rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-[#101828] dark:text-slate-100 focus:border-[#0755E9] focus:outline-none focus:ring-2 focus:ring-[#0755E9]/15 ${className}`}
      >
        {COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} — {c.name} ({c.currency})
          </option>
        ))}
      </select>
    </div>
  );
}
