import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, ShieldCheck, Users } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { EmptyState, SecondaryButton, SkeletonBlock, StatusChip } from '@/components/primitives';
import { apiFetch } from '@/lib/api';

interface AdminUser {
  id: string;
  name: string;
  phoneMasked: string;
  emailMasked: string;
  language: string;
  status: 'active' | 'suspended';
  isPlatformAdmin: boolean;
  lastLoginAt?: string;
  memberships: Array<{ id: string; farmId: string; farmName: string; role: string; status: string }>;
}

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const q = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => apiFetch<{ users: AdminUser[] }>('/api/v1/admin/users'),
  });

  const updateMut = useMutation({
    mutationFn: (payload: { userId: string; status?: 'active' | 'suspended'; isPlatformAdmin?: boolean; membershipId?: string; role?: string }) =>
      apiFetch(`/api/v1/admin/users/${payload.userId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(payload.status ? { status: payload.status } : {}),
          ...(payload.isPlatformAdmin !== undefined ? { isPlatformAdmin: payload.isPlatformAdmin } : {}),
          ...(payload.membershipId ? { membershipId: payload.membershipId, role: payload.role } : {}),
        }),
      }),
    onSuccess: () => {
      setMsg({ type: 'ok', text: 'User updated successfully.' });
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (e: any) => setMsg({ type: 'err', text: e?.message ?? 'Update failed' }),
  });

  const users = (q.data?.users ?? []).filter((u) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return u.name.toLowerCase().includes(term) || u.phoneMasked.toLowerCase().includes(term);
  });

  return (
    <AdminShell
      breadcrumb="Admin Console / Users & Roles"
      title="Users & roles"
      controls={
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user…"
            className="pl-8 pr-3 py-1.5 h-9 rounded-[9px] border border-line bg-page/50 text-xs text-ink outline-none focus:border-shell"
          />
        </div>
      }
    >
      {msg && (
        <div className="mb-4">
          <StatusChip status={msg.type === 'ok' ? 'ok' : 'critical'} label={msg.text} />
        </div>
      )}

      {q.isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="No users found" description="No user records match your search." />
      ) : (
        <div className="rounded-[16px] border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[760px]">
              <thead className="bg-page/60 border-b border-line text-[11px] font-mono uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Farm Memberships & Roles</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-page/30 align-top">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-ink">{u.name}</span>
                        {u.isPlatformAdmin && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-peach text-[#5B3212] font-mono text-[9px] font-semibold uppercase">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            Admin
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-muted mt-0.5">{u.phoneMasked}</div>
                    </td>
                    <td className="px-4 py-3.5 space-y-1.5">
                      {u.memberships.length === 0 ? (
                        <span className="text-xs text-muted">No farms assigned</span>
                      ) : (
                        u.memberships.map((m) => (
                          <div key={m.id} className="flex items-center gap-2 text-xs">
                            <span className="text-ink font-medium truncate max-w-[160px]">{m.farmName}</span>
                            <select
                              value={m.role}
                              onChange={(e) =>
                                updateMut.mutate({ userId: u.id, membershipId: m.id, role: e.target.value })
                              }
                              className="px-2 py-1 rounded border border-line bg-surface text-[11px] font-mono text-ink"
                            >
                              {['owner', 'manager', 'worker', 'vet', 'integrator_staff', 'installer', 'admin'].map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusChip
                        status={u.status === 'active' ? 'ok' : 'critical'}
                        label={u.status === 'active' ? 'Active' : 'Suspended'}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <SecondaryButton
                        disabled={updateMut.isPending}
                        onClick={() =>
                          updateMut.mutate({
                            userId: u.id,
                            status: u.status === 'active' ? 'suspended' : 'active',
                          })
                        }
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </SecondaryButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
