'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Gem,
  Globe,
  Home,
  Landmark,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  Receipt,
  Repeat,
  Settings,
  Sun,
  Target,
  TrendingUp,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearSession, setActiveWorkspace } from '@/store/authSlice';
import { setDarkMode, toggleSidebar } from '@/store/uiSlice';

export const NAV_ITEMS = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Transactions', href: '/transactions', icon: ArrowLeftRight },
  { label: 'Income', href: '/income', icon: TrendingUp },
  { label: 'Expenses', href: '/expenses', icon: Receipt },
  { label: 'Money Given', href: '/money-given', icon: ArrowUpRight },
  { label: 'Money Borrowed', href: '/money-borrowed', icon: ArrowDownLeft },
  { label: 'Repayments', href: '/repayments', icon: CheckCircle2 },
  { label: 'House Expenses', href: '/house-expenses', icon: Home },
  { label: 'Marriage Expenses', href: '/marriage-expenses', icon: Gem },
  { label: 'Other Expenses', href: '/other-expenses', icon: Layers },
  { label: 'Accounts', href: '/accounts', icon: Landmark },
  { label: 'People', href: '/people', icon: UserCheck },
  { label: 'Budgets', href: '/budgets', icon: PiggyBank },
  { label: 'Savings Goals', href: '/savings', icon: Target },
  { label: 'Recurring & Bills', href: '/recurring', icon: Repeat },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'Members', href: '/members', icon: Users },
  { label: 'Notifications', href: '/notifications', icon: Bell },
  { label: 'Settings', href: '/settings', icon: Settings },
];

const QUICK_ADD_ITEMS = [
  { label: 'Add Income', href: '/income', icon: TrendingUp, color: 'bg-emerald-50 text-[#12B76A] dark:bg-emerald-950/60' },
  { label: 'Add Expense', href: '/expenses', icon: Receipt, color: 'bg-[#EFF6FF] text-[#0755E9] dark:bg-blue-950/60' },
  { label: 'House Expense', href: '/house-expenses', icon: Home, color: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60' },
  { label: 'Marriage Expense', href: '/marriage-expenses', icon: Gem, color: 'bg-pink-50 text-pink-600 dark:bg-pink-950/60' },
  { label: 'Money Given', href: '/money-given', icon: ArrowUpRight, color: 'bg-amber-50 text-[#F79009] dark:bg-amber-950/60' },
  { label: 'Money Borrowed', href: '/money-borrowed', icon: ArrowDownLeft, color: 'bg-rose-50 text-[#F04438] dark:bg-rose-950/60' },
  { label: 'Savings Goal', href: '/savings', icon: Target, color: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60' },
  { label: 'Recurring Bill', href: '/recurring', icon: Repeat, color: 'bg-teal-50 text-teal-600 dark:bg-teal-950/60' },
];

export function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, workspaces, activeWorkspaceId, initialized } = useAppSelector((s) => s.auth);
  const { sidebarCollapsed, darkMode } = useAppSelector((s) => s.ui);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const profileRef = useRef(null);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const currentNav = NAV_ITEMS.find((n) => n.href === pathname);

  useEffect(() => {
    if (initialized && !user) {
      router.replace('/login');
    }
  }, [initialized, user, router]);

  useEffect(() => {
    if (!activeWorkspaceId || !user) return;
    api
      .get('/notifications')
      .then((res) => {
        const list = res.data?.data || [];
        setUnreadCount(list.filter((n) => !n.isRead).length);
      })
      .catch(() => {});
  }, [activeWorkspaceId, user, pathname]);

  useEffect(() => {
    function handleOutside(e) {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    }
    if (profileMenuOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [profileMenuOpen]);

  if (!initialized || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F7F9FC] dark:bg-[#080E1E]">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/icons/cashflow-icon.svg"
            alt="CASHFLOW"
            className="h-12 w-12 rounded-2xl shadow-md"
          />
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#0755E9] border-t-transparent" />
          <p className="text-sm font-medium text-[#667085]">Loading CASHFLOW...</p>
        </div>
      </div>
    );
  }

  async function handleWorkspaceSwitch(wsId) {
    dispatch(setActiveWorkspace(wsId));
    try {
      await api.post(`/workspaces/${wsId}/switch`);
      router.refresh();
    } catch {
      // handled gracefully
    }
  }

  async function handleLogout() {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    dispatch(clearSession());
    router.push('/login');
  }

  return (
    <div className="flex min-h-dvh w-full max-w-full overflow-x-clip bg-[#F7F9FC] dark:bg-[#080E1E] text-[#101828] dark:text-slate-100">
      {/* Desktop Sticky Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex lg:sticky lg:top-0 lg:h-screen flex-col shrink-0 border-r border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] transition-all duration-200 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E8EDF5] dark:border-[#1E2B45] px-4">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <img
              src="/icons/cashflow-icon.svg"
              alt="CASHFLOW"
              className="h-9 w-9 shrink-0 rounded-xl shadow-sm"
            />
            {!sidebarCollapsed && (
              <div className="flex flex-col leading-none">
                <span className="text-base font-bold tracking-tight text-[#082B70] dark:text-white">
                  CASHFLOW
                </span>
                <span className="text-[9px] font-semibold tracking-wider text-[#667085] dark:text-slate-400">
                  PERSONAL FINANCE
                </span>
              </div>
            )}
          </Link>
          <button
            onClick={() => dispatch(toggleSidebar())}
            className="rounded-lg p-1.5 text-[#667085] hover:bg-[#F7F9FC] dark:hover:bg-slate-800 hover:text-[#101828]"
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={sidebarCollapsed ? item.label : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${
                  active
                    ? 'bg-[#EFF6FF] dark:bg-[#172554] text-[#0755E9] dark:text-blue-400 font-semibold'
                    : 'text-[#667085] dark:text-slate-400 hover:bg-[#F7F9FC] dark:hover:bg-slate-800/60 hover:text-[#101828] dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    active ? 'text-[#0755E9] dark:text-blue-400' : 'text-[#667085] group-hover:text-[#101828] dark:group-hover:text-slate-200'
                  }`}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#E8EDF5] dark:border-[#1E2B45] p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-[#667085] dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-[#F04438] transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Hamburger Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white dark:bg-[#0F172A] shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-[#E8EDF5] dark:border-[#1E2B45] px-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/icons/cashflow-icon.svg"
                  alt="CASHFLOW"
                  className="h-9 w-9 shrink-0 rounded-xl shadow-sm"
                />
                <div className="flex flex-col leading-none">
                  <span className="text-base font-bold tracking-tight text-[#082B70] dark:text-white">
                    CASHFLOW
                  </span>
                  <span className="text-[9px] font-semibold tracking-wider text-[#667085] dark:text-slate-400">
                    PERSONAL FINANCE
                  </span>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#667085] hover:bg-[#F7F9FC] dark:hover:bg-slate-800"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium ${
                      active
                        ? 'bg-[#EFF6FF] dark:bg-[#172554] text-[#0755E9] dark:text-blue-400 font-semibold'
                        : 'text-[#667085] dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-[#E8EDF5] dark:border-[#1E2B45] p-3">
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-[#F04438] active:bg-rose-50"
              >
                <LogOut className="h-5 w-5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Quick-Add Bottom Sheet */}
      {quickAddOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setQuickAddOpen(false)}
          />
          <div className="relative z-10 w-full rounded-t-3xl border-t border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-5 pb-8 shadow-2xl">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#101828] dark:text-white">Quick Action</h3>
              <button
                onClick={() => setQuickAddOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#667085] hover:bg-[#F7F9FC] dark:hover:bg-slate-800"
                aria-label="Close quick add"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {QUICK_ADD_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setQuickAddOpen(false)}
                    className="flex items-center gap-3 rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] p-3.5 active:scale-[0.98] transition-transform"
                  >
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-semibold text-[#101828] dark:text-slate-100 leading-tight">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 pb-24 lg:pb-8">
        <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-2 border-b border-[#E8EDF5] dark:border-[#1E2B45] bg-white/95 dark:bg-[#0F172A]/95 px-3 sm:px-5 lg:px-6 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#667085] dark:text-slate-300 hover:bg-[#F7F9FC] dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {workspaces.length > 0 && (
              <div className="flex items-center gap-2 min-w-0">
                <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-[#667085] dark:text-slate-400 shrink-0">
                  <span>CashFlow</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className="font-semibold text-[#101828] dark:text-white">
                    {currentNav?.label || 'Overview'}
                  </span>
                  <span className="mx-1 text-[#E8EDF5] dark:text-slate-700">|</span>
                </span>
                <div className="relative min-w-0">
                  <Building2 className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#0755E9]" />
                  <select
                    value={activeWorkspace?.id || ''}
                    onChange={(e) => handleWorkspaceSwitch(e.target.value)}
                    className="min-w-0 max-w-[145px] sm:max-w-[240px] truncate rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/80 pl-8 pr-2.5 py-1.5 text-xs sm:text-sm font-semibold text-[#101828] dark:text-slate-100 focus:border-[#0755E9] focus:outline-none"
                    aria-label="Select workspace"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name} ({ws.baseCurrency})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {activeWorkspace && (
              <Link
                href="/settings"
                className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#E8EDF5] dark:border-[#1E2B45] bg-[#F7F9FC] dark:bg-slate-800/80 px-3 py-1 text-xs font-semibold text-[#082B70] dark:text-blue-300 hover:border-[#0755E9]/40 transition-colors"
                title="Change country or base currency"
              >
                <Globe className="h-3.5 w-3.5 text-[#0755E9]" />
                <span>{activeWorkspace.country} · {activeWorkspace.baseCurrency}</span>
              </Link>
            )}

            <button
              onClick={() => dispatch(setDarkMode(!darkMode))}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] text-[#667085] dark:text-slate-300 hover:bg-[#F7F9FC] dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle dark mode"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              href="/notifications"
              className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] text-[#667085] dark:text-slate-300 hover:bg-[#F7F9FC] dark:hover:bg-slate-800 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F04438] px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            {/* User Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex h-9 sm:h-10 items-center gap-2 rounded-xl border border-[#E8EDF5] dark:border-[#1E2B45] px-2 sm:px-2.5 hover:bg-[#F7F9FC] dark:hover:bg-slate-800 transition-colors"
                aria-label="User profile menu"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#0755E9] to-[#082B70] text-xs font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span className="hidden sm:inline text-xs font-semibold text-[#101828] dark:text-slate-200 max-w-[110px] truncate">
                  {user.name}
                </span>
                <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-[#667085]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E8EDF5] dark:border-[#1E2B45] bg-white dark:bg-[#0F172A] p-2 shadow-xl z-50">
                  <div className="border-b border-[#E8EDF5] dark:border-[#1E2B45] px-3 py-2 mb-1">
                    <p className="text-sm font-semibold text-[#101828] dark:text-white truncate">{user.name}</p>
                    <p className="text-xs text-[#667085] truncate">{user.email}</p>
                  </div>
                  <Link
                    href="/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#101828] dark:text-slate-200 hover:bg-[#F7F9FC] dark:hover:bg-slate-800"
                  >
                    <Settings className="h-4 w-4 text-[#667085]" /> Settings & Currency
                  </Link>
                  <Link
                    href="/members"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#101828] dark:text-slate-200 hover:bg-[#F7F9FC] dark:hover:bg-slate-800"
                  >
                    <Users className="h-4 w-4 text-[#667085]" /> Family & Members
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#F04438] hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-3 py-4 sm:px-5 sm:py-5 lg:px-6 lg:py-6 min-w-0">
          {children}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 items-center border-t border-[#E8EDF5] dark:border-[#1E2B45] bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium min-h-[44px] ${
            pathname === '/' ? 'text-[#0755E9] font-semibold' : 'text-[#667085] dark:text-slate-400'
          }`}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span className="truncate">Dashboard</span>
        </Link>

        <Link
          href="/transactions"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium min-h-[44px] ${
            pathname === '/transactions' ? 'text-[#0755E9] font-semibold' : 'text-[#667085] dark:text-slate-400'
          }`}
        >
          <ArrowLeftRight className="h-5 w-5" />
          <span className="truncate">Txns</span>
        </Link>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            aria-label="Quick Add"
            className="-mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0755E9] to-[#082B70] text-white shadow-lg shadow-[#0755E9]/30 active:scale-95 transition-transform"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        <Link
          href="/reports"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium min-h-[44px] ${
            pathname === '/reports' ? 'text-[#0755E9] font-semibold' : 'text-[#667085] dark:text-slate-400'
          }`}
        >
          <BarChart3 className="h-5 w-5" />
          <span className="truncate">Reports</span>
        </Link>

        <Link
          href="/settings"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium min-h-[44px] ${
            pathname === '/settings' ? 'text-[#0755E9] font-semibold' : 'text-[#667085] dark:text-slate-400'
          }`}
        >
          <User className="h-5 w-5" />
          <span className="truncate">Profile</span>
        </Link>
      </nav>
    </div>
  );
}
