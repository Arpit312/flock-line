import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { History, RefreshCw, Search } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { EmptyState, SecondaryButton, SkeletonBlock } from '@/components/primitives';
import { apiFetch } from '@/lib/api';

interface AuditRow {
  id: string;
  seq: number;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  hash: string;
  actorName: string;
  farmName: string;
  createdAt: string;
}

export default function AdminAuditPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState('');

  const q = useQuery({
    queryKey: ['admin', 'audit', filter],
    queryFn: () =>
      apiFetch<{ logs: AuditRow[] }>(`/api/v1/admin/audit${filter ? `?action=${encodeURIComponent(filter)}` : ''}`),
  });

  const logs = q.data?.logs ?? [];

  return (
    <AdminShell
      breadcrumb="Admin Console / Audit Log"
      title="Audit log"
      controls={
        <>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter action (e.g. admin.)"
              className="pl-8 pr-3 py-1.5 h-9 rounded-[9px] border border-line bg-page/50 text-xs text-ink outline-none focus:border-shell"
            />
          </div>
          <SecondaryButton onClick={() => qc.invalidateQueries({ queryKey: ['admin', 'audit'] })}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </SecondaryButton>
        </>
      }
    >
      {q.isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No audit events found"
          description="Every farm, device, user, and organisation mutation is recorded here with a SHA-256 hash chain."
        />
      ) : (
        <div className="rounded-[16px] border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[780px]">
              <thead className="bg-page/60 border-b border-line text-[11px] font-mono uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3">Farm</th>
                  <th className="px-4 py-3">Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-page/30">
                    <td className="px-4 py-3 font-mono text-[11px] text-muted whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-ink">{l.actorName}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded bg-lilac text-[#5B3A6B] font-mono text-[11px]">
                        {l.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink max-w-[300px] truncate">{l.summary}</td>
                    <td className="px-4 py-3 text-xs text-muted">{l.farmName}</td>
                    <td className="px-4 py-3 font-mono text-[10px] text-muted">{String(l.hash ?? '').slice(0, 10)}…</td>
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
