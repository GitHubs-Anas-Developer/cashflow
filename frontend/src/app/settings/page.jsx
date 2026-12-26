'use client';

import { Building2, Coins, Download, Lock, Plus, Save, User } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { CountrySelect } from '@/components/CountrySelect';
import { CurrencySelect } from '@/components/CurrencySelect';
import { api } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/store';
import { setActiveWorkspace, setWorkspaces, updateUser } from '@/store/authSlice';
import { addToast, setDarkMode } from '@/store/uiSlice';

export default function SettingsPage() {
  const dispatch = useAppDispatch();
  const { user, workspaces, activeWorkspaceId } = useAppSelector((s) => s.auth);
  const { darkMode } = useAppSelector((s) => s.ui);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);

  const [name, setName] = useState(user?.name || '');
  const [country, setCountry] = useState(user?.defaultCountry || 'US');
  const [currency, setCurrency] = useState(user?.defaultCurrency || 'USD');
  const [dateFormat, setDateFormat] = useState(user?.dateFormat || 'MM/DD/YYYY');
  const [profileImage, setProfileImage] = useState(user?.profileImage || '');
  const [budgetAlerts, setBudgetAlerts] = useState(user?.notificationPreferences?.budgetAlerts ?? true);
  const [billReminders, setBillReminders] = useState(user?.notificationPreferences?.billReminders ?? true);
  const [loanDueReminders, setLoanDueReminders] = useState(user?.notificationPreferences?.loanDueReminders ?? true);
  const [wsBaseCurrency, setWsBaseCurrency] = useState(activeWs?.baseCurrency || 'USD');

  const [newWsName, setNewWsName] = useState('');
  const [newWsType, setNewWsType] = useState('family');
  const [newWsCurrency, setNewWsCurrency] = useState('USD');
  const [newWsCountry, setNewWsCountry] = useState('US');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  async function saveProfile(e) {
    e.preventDefault();
    try {
      const res = await api.patch('/auth/me', {
        name,
        defaultCountry: country,
        defaultCurrency: currency,
        dateFormat,
        profileImage: profileImage || null,
        theme: darkMode ? 'dark' : 'light',
        notificationPreferences: {
          budgetAlerts,
          billReminders,
          loanDueReminders,
        },
      });
      dispatch(updateUser(res.data.data));
      dispatch(addToast({ type: 'success', title: 'Profile preferences saved' }));
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to update profile' }));
    }
  }

  async function saveWorkspaceCurrency(e) {
    e.preventDefault();
    if (!activeWorkspaceId) return;
    try {
      await api.patch(`/workspaces/${activeWorkspaceId}`, {
        baseCurrency: wsBaseCurrency,
      });
      const updated = workspaces.map((w) =>
        w.id === activeWorkspaceId ? { ...w, baseCurrency: wsBaseCurrency } : w
      );
      dispatch(setWorkspaces(updated));
      dispatch(addToast({ type: 'success', title: 'Workspace base currency updated' }));
    } catch {
      dispatch(addToast({ type: 'error', title: 'Requires Admin or Owner role' }));
    }
  }

  async function createWorkspace(e) {
    e.preventDefault();
    try {
      const res = await api.post('/workspaces', {
        name: newWsName,
        type: newWsType,
        baseCurrency: newWsCurrency,
        country: newWsCountry,
      });
      const created = res.data.data;
      dispatch(setWorkspaces([...workspaces, created]));
      dispatch(setActiveWorkspace(created.id));
      setNewWsName('');
      dispatch(addToast({ type: 'success', title: `Workspace "${created.name}" created` }));
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not create workspace' }));
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      dispatch(addToast({ type: 'success', title: 'Password updated successfully' }));
    } catch (err) {
      const msg = err?.response?.data?.message || 'Could not change password';
      dispatch(addToast({ type: 'error', title: msg }));
    }
  }

  async function downloadBackup(format) {
    try {
      const res = await api.get(`/reports/export/${format}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', format === 'csv' ? 'cashflow-backup.csv' : 'cashflow-backup.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      dispatch(addToast({ type: 'success', title: `Downloaded ${format.toUpperCase()} backup` }));
    } catch {
      dispatch(addToast({ type: 'error', title: 'Backup download failed' }));
    }
  }

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6 max-w-3xl min-w-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Settings & Profile</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Configure your global country, base currency, profile, and family/business workspaces
          </p>
        </div>

        <form
          onSubmit={saveProfile}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-bold flex items-center gap-2">
            <User className="h-4 w-4 text-[#0755E9]" /> Profile & Localization
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Default Country</label>
              <CountrySelect
                value={country}
                onChange={(c, cur) => {
                  setCountry(c);
                  if (cur) setCurrency(cur);
                }}
                className="min-h-[44px] text-base sm:text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Default Currency</label>
              <CurrencySelect
                value={currency}
                onChange={setCurrency}
                className="min-h-[44px] text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date Format</label>
              <select
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base sm:text-sm"
              >
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Profile Image URL (Optional)</label>
            <input
              type="url"
              value={profileImage}
              onChange={(e) => setProfileImage(e.target.value)}
              placeholder="https://example.com/avatar.png"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={darkMode}
                onChange={(e) => dispatch(setDarkMode(e.target.checked))}
                className="rounded border-slate-300"
              />
              Dark Mode
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={budgetAlerts}
                onChange={(e) => setBudgetAlerts(e.target.checked)}
                className="rounded border-slate-300"
              />
              Budget Alerts
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={billReminders}
                onChange={(e) => setBillReminders(e.target.checked)}
                className="rounded border-slate-300"
              />
              Bill Reminders
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={loanDueReminders}
                onChange={(e) => setLoanDueReminders(e.target.checked)}
                className="rounded border-slate-300"
              />
              Loan Due Reminders
            </label>
          </div>
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0755E9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#082B70]"
          >
            <Save className="h-4 w-4" /> Save Profile
          </button>
        </form>

        {activeWs && (
          <form
            onSubmit={saveWorkspaceCurrency}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4"
          >
            <h2 className="text-base font-bold flex items-center gap-2">
              <Coins className="h-4 w-4 text-[#0755E9]" /> Active Workspace Base Currency ({activeWs.name})
            </h2>
            <CurrencySelect
              value={wsBaseCurrency}
              onChange={setWsBaseCurrency}
              className="min-h-[44px] text-base sm:text-sm"
            />
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] rounded-xl bg-[#0755E9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#082B70]"
            >
              Update Base Currency
            </button>
          </form>
        )}

        <form
          onSubmit={createWorkspace}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-bold flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#0755E9]" /> Create New Workspace (Family / Business)
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Workspace Name</label>
              <input
                required
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
                placeholder="e.g. Family Cashbook"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Type</label>
              <select
                value={newWsType}
                onChange={(e) => setNewWsType(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
              >
                <option value="personal">Personal</option>
                <option value="family">Family</option>
                <option value="business">Business</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Country</label>
              <CountrySelect
                value={newWsCountry}
                onChange={(c, cur) => {
                  setNewWsCountry(c);
                  if (cur) setNewWsCurrency(cur);
                }}
                className="min-h-[44px] text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Base Currency</label>
              <CurrencySelect
                value={newWsCurrency}
                onChange={setNewWsCurrency}
                className="min-h-[44px] text-base sm:text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0755E9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#082B70]"
          >
            <Plus className="h-4 w-4" /> Create Workspace
          </button>
        </form>

        <form
          onSubmit={changePassword}
          className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-bold flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#0755E9]" /> Security & Password Management
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E8EDF5] dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[44px] rounded-xl bg-[#082B70] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0755E9]"
          >
            Update Password
          </button>
        </form>

        <div className="rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-4 sm:p-6 space-y-3">
          <h2 className="text-base font-bold">Data Export & Backup</h2>
          <p className="text-xs text-[#667085]">
            Download a complete snapshot of your active workspace ledger in CSV or Excel format.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => downloadBackup('csv')}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF5] dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:border-[#0755E9]"
            >
              <Download className="h-4 w-4 text-[#0755E9]" /> Export CSV Backup
            </button>
            <button
              type="button"
              onClick={() => downloadBackup('excel')}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#12B76A] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <Download className="h-4 w-4" /> Export Excel Backup
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
