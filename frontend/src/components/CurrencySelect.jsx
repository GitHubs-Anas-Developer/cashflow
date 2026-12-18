'use client';

import { Check, ChevronDown, Coins, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getAllCurrencies } from '@/lib/currencies';

export function CurrencySelect({
  value,
  onChange,
  className = '',
  id,
  disabled,
}) {
  const currencies = useMemo(() => getAllCurrencies(), []);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);

  const selected = useMemo(
    () => currencies.find((c) => c.code === value) || { code: value || 'USD', name: value || 'US Dollar', symbol: '$' },
    [currencies, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
  }, [currencies, query]);

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-left text-sm text-[#101828] dark:text-slate-100 transition-colors hover:border-[#0755E9]/50 focus:border-[#0755E9] focus:outline-none focus:ring-2 focus:ring-[#0755E9]/15 disabled:opacity-60 ${className}`}
      >
        <span className="flex items-center gap-2 truncate font-medium">
          <Coins className="h-4 w-4 shrink-0 text-[#0755E9]" />
          <span className="truncate">
            <span className="font-semibold text-[#082B70] dark:text-blue-300">{selected.code}</span>
            <span className="text-[#667085] dark:text-slate-400"> — {selected.name} ({selected.symbol})</span>
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[#667085] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-2xl border border-[#E8EDF5] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl">
          <div className="flex items-center gap-2 border-b border-[#E8EDF5] dark:border-slate-800 px-3 py-2">
            <Search className="h-4 w-4 text-[#667085] shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search currency (USD, AED, INR, Yen...)"
              className="w-full bg-transparent text-sm text-[#101828] dark:text-slate-100 placeholder:text-[#667085] focus:outline-none"
            />
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-[#667085]">No matching currency</p>
            ) : (
              filtered.map((c) => {
                const isSelected = c.code === value;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      onChange(c.code);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors ${
                      isSelected
                        ? 'bg-[#EFF6FF] dark:bg-blue-950/60 text-[#0755E9] font-semibold'
                        : 'text-[#101828] dark:text-slate-200 hover:bg-[#F7F9FC] dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-semibold">{c.code}</span> — {c.name} ({c.symbol})
                    </span>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-[#0755E9]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
