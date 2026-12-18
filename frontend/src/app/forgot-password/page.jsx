'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAppDispatch } from '@/store';
import { addToast } from '@/store/uiSlice';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [step, setStep] = useState('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRequest(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data?.devResetToken) {
        setToken(res.data.devResetToken);
      }
      dispatch(addToast({ type: 'info', title: 'Reset instructions generated' }));
      setStep('reset');
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not process request' }));
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      dispatch(addToast({ type: 'success', title: 'Password updated! Please sign in.' }));
      router.push('/login');
    } catch {
      dispatch(addToast({ type: 'error', title: 'Invalid or expired reset token' }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Reset Password</h1>
        {step === 'request' ? (
          <form onSubmit={handleRequest} className="mt-5 space-y-4">
            <p className="text-sm text-slate-500">
              Enter your registered email address to receive a password reset token.
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-base sm:text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] rounded-xl bg-[#0755E9] py-2.5 text-sm font-semibold text-white"
            >
              {loading ? 'Sending...' : 'Request Reset Token'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Reset Token</label>
              <input
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-base sm:text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] rounded-xl bg-[#0755E9] py-2.5 text-sm font-semibold text-white"
            >
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>
        )}
        <p className="mt-5 text-center text-sm">
          <Link href="/login" className="text-[#0755E9] hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
