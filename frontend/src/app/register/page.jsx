'use client';

import { HandCoins, Lock, Mail, User, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CountrySelect } from '@/components/CountrySelect';
import { CurrencySelect } from '@/components/CurrencySelect';
import { api } from '@/lib/api';
import { useAppDispatch } from '@/store';
import { setSession } from '@/store/authSlice';
import { addToast } from '@/store/uiSlice';

export default function RegisterPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [defaultCountry, setDefaultCountry] = useState('US');
  const [defaultCurrency, setDefaultCurrency] = useState('USD');
  const [locale, setLocale] = useState('en-US');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        name,
        email,
        password,
        defaultCountry,
        defaultCurrency,
        locale,
      });
      const { user, workspaces, accessToken, refreshToken } = res.data.data;
      dispatch(setSession({ user, workspaces, accessToken, refreshToken }));
      dispatch(addToast({ type: 'success', title: 'Account created! Welcome to CashFlow.' }));
      router.push('/');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Registration failed';
      dispatch(addToast({ type: 'error', title: msg }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F7F9FC] dark:bg-[#080E1E] p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-6 sm:p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0755E9] to-[#082B70] text-white">
            <HandCoins className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#082B70] dark:text-white">CashFlow</h1>
            <p className="text-xs text-[#667085]">Global Multi-Currency Cashbook</p>
          </div>
        </div>

        <h2 className="text-lg font-bold text-[#101828] dark:text-white">Create your account</h2>
        <p className="mt-1 text-sm text-[#667085]">
          Select your country and primary currency to get started
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#667085] mb-1">Full Name</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#667085]" />
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Amina Al-Mansoor"
                className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 pl-10 pr-3.5 py-2.5 text-base sm:text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#667085] mb-1">Email Address</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#667085]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="amina@example.com"
                className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 pl-10 pr-3.5 py-2.5 text-base sm:text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#667085] mb-1">Password (min 8 chars)</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#667085]" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 pl-10 pr-3.5 py-2.5 text-base sm:text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#667085] mb-1">Country</label>
              <CountrySelect
                value={defaultCountry}
                onChange={(code, cur, loc) => {
                  setDefaultCountry(code);
                  if (cur) setDefaultCurrency(cur);
                  if (loc) setLocale(loc);
                }}
                className="min-h-[44px] text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#667085] mb-1">Base Currency</label>
              <CurrencySelect
                value={defaultCurrency}
                onChange={setDefaultCurrency}
                className="min-h-[44px] text-base sm:text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0755E9] py-2.5 text-sm font-semibold text-white hover:bg-[#082B70] disabled:opacity-60 transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            <span>{loading ? 'Creating account...' : 'Create Account'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#667085]">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-[#0755E9] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
