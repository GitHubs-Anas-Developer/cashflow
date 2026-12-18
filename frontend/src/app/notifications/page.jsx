'use client';

import { Bell, CheckCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { EmptyState } from '@/components/EmptyState';
import { TableSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

export default function NotificationsPage() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId } = useAppSelector((s) => s.auth);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setItems(res.data.data || []);
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load notifications' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadNotifications());
  }, [loadNotifications]);

  async function markAllRead() {
    try {
      await api.post('/notifications/read-all');
      dispatch(addToast({ type: 'success', title: 'All notifications marked as read' }));
      loadNotifications();
    } catch {
      // ignore
    }
  }

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Notifications</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Budget alerts, due date reminders, and workspace activity
            </p>
          </div>
          {items.length > 0 && (
            <button
              onClick={markAllRead}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
            >
              <CheckCheck className="h-4 w-4 text-[#0755E9]" /> Mark all read
            </button>
          )}
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You are all caught up"
            description="No alerts or notifications at the moment."
          />
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <div
                key={n._id}
                className={`rounded-2xl border p-4 ${
                  n.isRead
                    ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    : 'border-[#0755E9]/40 bg-[#EFF6FF]/60 dark:bg-blue-950/30'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <h3 className="text-sm font-bold break-words">{n.title}</h3>
                  <span className="text-[11px] sm:text-xs text-slate-500 shrink-0">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 break-words">{n.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
