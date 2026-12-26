'use client';

import { ArrowLeft, KeyRound, Lock, Mail } from 'lucide-react';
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
    <div className="flex min-h-dvh items-center justify-center bg-[#F7F9FC] dark:bg-[#080E1E] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-6 sm:p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-4">
          <img
            src="/icons/cashflow-icon.svg"
            alt="CASHFLOW"
            className="h-10 w-10 shrink-0 rounded-xl shadow-sm"
          />
          <div>
            <h1 className="text-xl font-bold text-[#101828] dark:text-white">Reset Password</h1>
            <p className="text-[11px] font-semibold tracking-wider text-[#667085]">CASHFLOW</p>
          </div>
        </div>
        {step === 'request' ? (
          <form onSubmit={handleRequest} className="mt-4 space-y-4">
            <p className="text-sm text-[#667085]">
              Enter your registered email address to receive a password reset token.
            </p>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#667085]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 pl-10 pr-3.5 py-2.5 text-base sm:text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0755E9] py-2.5 text-sm font-semibold text-white"
            >
              <KeyRound className="h-4 w-4" />
              <span>{loading ? 'Sending...' : 'Request Reset Token'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Reset Token</label>
              <input
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 px-3.5 py-2.5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">New Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#667085]" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 pl-10 pr-3.5 py-2.5 text-base sm:text-sm"
                />
              </div>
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
          <Link href="/login" className="inline-flex items-center gap-1.5 text-[#0755E9] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
