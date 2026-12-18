'use client';

import { Plus, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { TableSkeleton } from '@/components/Skeleton';
import { api } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/store';
import { addToast } from '@/store/uiSlice';

export default function MembersPage() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId, workspaces } = useAppSelector((s) => s.auth);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const isAdmin = activeWs?.role === 'owner' || activeWs?.role === 'admin';

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [submitting, setSubmitting] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!activeWorkspaceId) return;
    setLoading(true);
    try {
      const res = await api.get(`/workspaces/${activeWorkspaceId}/members`);
      setMembers(res.data.data || []);
    } catch {
      dispatch(addToast({ type: 'error', title: 'Failed to load workspace members' }));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    Promise.resolve().then(() => loadMembers());
  }, [loadMembers]);

  async function handleInvite(e) {
    e.preventDefault();
    if (!activeWorkspaceId) return;
    setSubmitting(true);
    try {
      await api.post(`/workspaces/${activeWorkspaceId}/members/invite`, { email, role });
      dispatch(addToast({ type: 'success', title: 'Member added to workspace' }));
      setEmail('');
      loadMembers();
    } catch (err) {
      const msg = err?.response?.data?.message || 'Invite failed';
      dispatch(addToast({ type: 'error', title: msg }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(memberId, nextRole) {
    if (!activeWorkspaceId) return;
    try {
      await api.patch(`/workspaces/${activeWorkspaceId}/members/${memberId}`, { role: nextRole });
      dispatch(addToast({ type: 'success', title: 'Role updated' }));
      loadMembers();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not update role' }));
    }
  }

  async function handleRemove(memberId) {
    if (!activeWorkspaceId) return;
    try {
      await api.delete(`/workspaces/${activeWorkspaceId}/members/${memberId}`);
      dispatch(addToast({ type: 'success', title: 'Member removed' }));
      loadMembers();
    } catch {
      dispatch(addToast({ type: 'error', title: 'Could not remove member' }));
    }
  }

  return (
    <AppShell>
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Workspace Members & Roles
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Manage family and team access with Owner, Admin, Member, and Viewer permissions
          </p>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleInvite}
            className="flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-semibold mb-1">Member Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="registered-user@example.com"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
              />
            </div>
            <div className="w-full sm:w-40">
              <label className="block text-xs font-semibold mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-base sm:text-sm"
              >
                <option value="admin">Admin</option>
                <option value="member">Member</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0755E9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#082B70] shrink-0"
            >
              <Plus className="h-4 w-4" /> Add Member
            </button>
          </form>
        )}

        {loading ? (
          <TableSkeleton rows={4} />
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="space-y-3 md:hidden">
              {members.map((m) => (
                <div
                  key={m._id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#0755E9] font-bold">
                        <Users className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{m.userId?.name}</p>
                        <p className="text-xs text-slate-500 truncate">{m.userId?.email}</p>
                      </div>
                    </div>
                    {isAdmin && m.role !== 'owner' && (
                      <button
                        onClick={() => handleRemove(m._id)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:text-rose-600"
                        aria-label="Remove member"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                    <span className="text-xs text-slate-500">
                      Joined {new Date(m.joinedAt).toLocaleDateString()}
                    </span>
                    {isAdmin && m.role !== 'owner' ? (
                      <select
                        value={m.role}
                        onChange={(e) => handleRoleChange(m._id, e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs capitalize"
                      >
                        <option value="admin">Admin</option>
                        <option value="member">Member</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    ) : (
                      <span className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-semibold capitalize">
                        {m.role}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Member</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Joined</th>
                    {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {members.map((m) => (
                    <tr key={m._id}>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFF6FF] text-[#0755E9] font-bold">
                            <Users className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-semibold">{m.userId?.name}</p>
                            <p className="text-xs text-slate-500">{m.userId?.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {isAdmin && m.role !== 'owner' ? (
                          <select
                            value={m.role}
                            onChange={(e) => handleRoleChange(m._id, e.target.value)}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs capitalize"
                          >
                            <option value="admin">Admin</option>
                            <option value="member">Member</option>
                            <option value="viewer">Viewer</option>
                          </select>
                        ) : (
                          <span className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-semibold capitalize">
                            {m.role}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {new Date(m.joinedAt).toLocaleDateString()}
                      </td>
                      {isAdmin && (
                        <td className="px-5 py-3.5 text-right">
                          {m.role !== 'owner' && (
                            <button
                              onClick={() => handleRemove(m._id)}
                              className="text-slate-400 hover:text-rose-600"
                              aria-label="Remove member"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
