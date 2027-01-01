import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Cpu, RefreshCw } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { EmptyState, SecondaryButton, SkeletonBlock, StatusChip } from '@/components/primitives';
import { apiFetch } from '@/lib/api';

interface AdminDevice {
  id: string;
  deviceId: string;
  name: string;
  deviceType: string;
  status: string;
  farmName: string;
  shedName: string;
  firmwareVersion: string;
  lastSeenAt?: string;
}

export default function AdminDevicesPage() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['admin', 'devices'],
    queryFn: () => apiFetch<{ devices: AdminDevice[] }>('/api/v1/admin/devices'),
  });

  const revokeMut = useMutation({
    mutationFn: (deviceId: string) =>
      apiFetch(`/api/v1/admin/devices/${deviceId}/revoke`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'devices'] });
      qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });

  const devices = q.data?.devices ?? [];

  return (
    <AdminShell
      breadcrumb="Admin Console / Devices"
      title="Devices"
      controls={
        <SecondaryButton onClick={() => qc.invalidateQueries({ queryKey: ['admin', 'devices'] })}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </SecondaryButton>
      }
    >
      {q.isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : devices.length === 0 ? (
        <EmptyState
          icon={Cpu}
          title="No Devices registered across platform"
          description="Devices provisioned by farmers or installers will appear here with live status and revoke controls."
        />
      ) : (
        <div className="rounded-[16px] border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[720px]">
              <thead className="bg-page/60 border-b border-line text-[11px] font-mono uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">Device</th>
                  <th className="px-4 py-3">Farm / Shed</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Seen</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {devices.map((d) => (
                  <tr key={d.id} className="hover:bg-page/30">
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-ink">{d.name}</div>
                      <div className="text-[11px] font-mono text-muted">{d.deviceId}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">
                      {d.farmName} / {d.shedName}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusChip
                        status={d.status === 'online' ? 'ok' : d.status === 'revoked' ? 'critical' : 'stale'}
                        label={d.status}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-xs font-mono text-muted">
                      {d.lastSeenAt ? new Date(d.lastSeenAt).toLocaleString('en-IN') : 'Never'}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {d.status !== 'revoked' && (
                        <SecondaryButton
                          disabled={revokeMut.isPending}
                          onClick={() => revokeMut.mutate(d.deviceId)}
                        >
                          Revoke
                        </SecondaryButton>
                      )}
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
