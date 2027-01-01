import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, SlidersHorizontal } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { EmptyState, SecondaryButton, SkeletonBlock, StatusChip } from '@/components/primitives';
import { apiFetch } from '@/lib/api';

interface AdminProfile {
  id: string;
  name: string;
  breed: string;
  birdType: string;
  verified: boolean;
  farmName: string;
  curvePoints: number;
}

export default function AdminProfilesPage() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['admin', 'profiles'],
    queryFn: () => apiFetch<{ profiles: AdminProfile[] }>('/api/v1/admin/profiles'),
  });

  const verifyMut = useMutation({
    mutationFn: ({ id, verified }: { id: string; verified: boolean }) =>
      apiFetch(`/api/v1/admin/profiles/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ verified }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'profiles'] }),
  });

  const profiles = q.data?.profiles ?? [];

  return (
    <AdminShell
      breadcrumb="Admin Console / Breed Curves"
      title="Standard breed & climate curves"
      controls={
        <SecondaryButton onClick={() => qc.invalidateQueries({ queryKey: ['admin', 'profiles'] })}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </SecondaryButton>
      }
    >
      {q.isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : profiles.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          title="No breed curves yet"
          description="Age-wise breed and climate target profiles created across farms appear here for verification."
        />
      ) : (
        <div className="rounded-[16px] border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[680px]">
              <thead className="bg-page/60 border-b border-line text-[11px] font-mono uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">Profile</th>
                  <th className="px-4 py-3">Breed / Type</th>
                  <th className="px-4 py-3">Farm</th>
                  <th className="px-4 py-3">Points</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {profiles.map((p) => (
                  <tr key={p.id} className="hover:bg-page/30">
                    <td className="px-4 py-3.5 font-medium text-ink">{p.name}</td>
                    <td className="px-4 py-3.5 text-xs text-muted capitalize">
                      {p.breed} · {p.birdType}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">{p.farmName}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-ink">{p.curvePoints}</td>
                    <td className="px-4 py-3.5">
                      <StatusChip
                        status={p.verified ? 'ok' : 'pending'}
                        label={p.verified ? 'Verified' : 'Draft'}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <SecondaryButton
                        disabled={verifyMut.isPending}
                        onClick={() => verifyMut.mutate({ id: p.id, verified: !p.verified })}
                      >
                        {p.verified ? 'Mark Draft' : 'Verify'}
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
