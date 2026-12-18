'use client';

import { HandCoins } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAppDispatch } from '@/store';
import { setSession } from '@/store/authSlice';
import { addToast } from '@/store/uiSlice';

export default function LoginPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      const { user, workspaces, accessToken, refreshToken } = res.data.data;
      dispatch(setSession({ user, workspaces, accessToken, refreshToken }));
      dispatch(addToast({ type: 'success', title: `Welcome back, ${user.name}` }));
      router.push('/');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Login failed';
      dispatch(addToast({ type: 'error', title: msg }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0755E9] to-[#082B70] text-white">
            <HandCoins className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#082B70] dark:text-white">CashFlow</h1>
            <p className="text-xs text-slate-500">Global Multi-Currency Cashbook</p>
          </div>
        </div>

        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Sign in to your account</h2>
        <p className="mt-1 text-sm text-slate-500">Access your personal or family cashbooks</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-base sm:text-sm focus:border-[#0755E9] focus:outline-none"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Password
              </label>
              <Link href="/forgot-password" className="text-xs font-medium text-[#0755E9] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-base sm:text-sm focus:border-[#0755E9] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] rounded-xl bg-[#0755E9] py-2.5 text-sm font-semibold text-white hover:bg-[#082B70] disabled:opacity-60 transition-colors"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="font-semibold text-[#0755E9] hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
