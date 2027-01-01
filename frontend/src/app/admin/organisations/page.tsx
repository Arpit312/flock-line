import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import {
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  SkeletonBlock,
  StatusChip,
} from '@/components/primitives';
import { apiFetch } from '@/lib/api';

interface OrgItem {
  id: string;
  name: string;
  code: string;
  contactEmail: string;
  contactPhone: string;
  city: string;
  state: string;
  status: 'active' | 'suspended';
  farmCount: number;
  createdAt: string;
}

export default function AdminOrganisationsPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', contactEmail: '', contactPhone: '', city: '', state: '' });
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const q = useQuery({
    queryKey: ['admin', 'organisations'],
    queryFn: () => apiFetch<{ organisations: OrgItem[] }>('/api/v1/admin/organisations'),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/admin/organisations', {
        method: 'POST',
        body: JSON.stringify(form),
      }),
    onSuccess: () => {
      setShowForm(false);
      setForm({ name: '', code: '', contactEmail: '', contactPhone: '', city: '', state: '' });
      setMsg({ type: 'ok', text: 'Organisation created successfully.' });
      qc.invalidateQueries({ queryKey: ['admin', 'organisations'] });
      qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (e: any) => setMsg({ type: 'err', text: e?.message ?? 'Failed to create organisation' }),
  });

  const toggleStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'suspended' }) =>
      apiFetch(`/api/v1/admin/organisations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'organisations'] });
      qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (e: any) => setMsg({ type: 'err', text: e?.message ?? 'Update failed' }),
  });

  const orgs = q.data?.organisations ?? [];

  return (
    <AdminShell
      breadcrumb="Admin Console / Organisations"
      title="Organisations"
      controls={
        <PrimaryButton onClick={() => setShowForm((v) => !v)}>
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'Close' : 'Add Organisation'}</span>
        </PrimaryButton>
      }
    >
      {msg && (
        <div className="mb-4">
          <StatusChip status={msg.type === 'ok' ? 'ok' : 'critical'} label={msg.text} />
        </div>
      )}

      {showForm && (
        <form
          onSubmit={(e: React.FormEvent) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="mb-6 rounded-[16px] border border-line bg-page/40 p-5 space-y-4"
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-mono uppercase text-muted mb-1">Organisation Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Green Valley Farms Pvt Ltd"
                className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm text-ink outline-none focus:border-shell"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-muted mb-1">Code *</label>
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })}
                placeholder="GVF-01"
                className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm font-mono text-ink outline-none focus:border-shell"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-muted mb-1">Contact Email</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                placeholder="ops@company.com"
                className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm text-ink outline-none focus:border-shell"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-muted mb-1">Contact Phone</label>
              <input
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                placeholder="+91..."
                className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm text-ink outline-none focus:border-shell"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-muted mb-1">City</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm text-ink outline-none focus:border-shell"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-muted mb-1">State</label>
              <input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm text-ink outline-none focus:border-shell"
              />
            </div>
          </div>
          <PrimaryButton type="submit" disabled={createMut.isPending} withArrow>
            {createMut.isPending ? 'Creating…' : 'Create Organisation'}
          </PrimaryButton>
        </form>
      )}

      {q.isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : orgs.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No organisations yet"
          description="Create your first poultry organisation or integrator group to start managing farms centrally."
          action={<PrimaryButton onClick={() => setShowForm(true)}>Add Organisation</PrimaryButton>}
        />
      ) : (
        <div className="rounded-[16px] border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[680px]">
              <thead className="bg-page/60 border-b border-line text-[11px] font-mono uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">Organisation</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Farms</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orgs.map((o) => (
                  <tr key={o.id} className="hover:bg-page/30">
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-ink">{o.name}</div>
                      <div className="text-xs text-muted">{o.contactEmail || o.contactPhone || 'No contact set'}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-ink">{o.code}</td>
                    <td className="px-4 py-3.5 text-xs text-muted">
                      {[o.city, o.state].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-ink">{o.farmCount}</td>
                    <td className="px-4 py-3.5">
                      <StatusChip
                        status={o.status === 'active' ? 'ok' : 'critical'}
                        label={o.status === 'active' ? 'Active' : 'Suspended'}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <SecondaryButton
                        disabled={toggleStatusMut.isPending}
                        onClick={() =>
                          toggleStatusMut.mutate({
                            id: o.id,
                            status: o.status === 'active' ? 'suspended' : 'active',
                          })
                        }
                      >
                        {o.status === 'active' ? 'Suspend' : 'Activate'}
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
