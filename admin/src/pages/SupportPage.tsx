import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, RefreshCw } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import {
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  SkeletonBlock,
  StatusChip,
} from '@/components/primitives';
import { apiFetch } from '@/lib/api';

interface AdminTicket {
  id: string;
  subject: string;
  message: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in_progress' | 'resolved';
  adminReply: string;
  userName: string;
  farmName: string;
  createdAt: string;
}

export default function AdminSupportPage() {
  const qc = useQueryClient();
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const q = useQuery({
    queryKey: ['admin', 'support'],
    queryFn: () => apiFetch<{ tickets: AdminTicket[] }>('/api/v1/admin/support'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status, adminReply }: { id: string; status: 'open' | 'in_progress' | 'resolved'; adminReply?: string }) =>
      apiFetch(`/api/v1/admin/support/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...(adminReply !== undefined ? { adminReply } : {}) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'support'] });
      qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });

  const tickets = q.data?.tickets ?? [];

  return (
    <AdminShell
      breadcrumb="Admin Console / Support"
      title="Farmer support tickets"
      controls={
        <SecondaryButton onClick={() => qc.invalidateQueries({ queryKey: ['admin', 'support'] })}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </SecondaryButton>
      }
    >
      {q.isLoading ? (
        <SkeletonBlock className="h-64" />
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={LifeBuoy}
          title="No support tickets yet"
          description="When farmers submit support requests from their workspace, they will appear here for resolution."
        />
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => (
            <div key={t.id} className="rounded-[16px] border border-line bg-surface p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display font-semibold text-base text-ink">{t.subject}</div>
                  <div className="text-xs font-mono text-muted mt-0.5">
                    {t.userName} · {t.farmName} · {t.category} · {t.priority} priority
                  </div>
                </div>
                <StatusChip
                  status={t.status === 'resolved' ? 'ok' : t.status === 'in_progress' ? 'warning' : 'pending'}
                  label={t.status.replace('_', ' ')}
                />
              </div>
              <p className="text-sm text-body leading-relaxed">{t.message}</p>
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-line">
                <input
                  value={replyDrafts[t.id] ?? t.adminReply ?? ''}
                  onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                  placeholder="Write admin reply…"
                  className="flex-1 px-3 py-2 rounded-[9px] border border-line bg-page/40 text-sm text-ink outline-none focus:border-shell"
                />
                <div className="flex items-center gap-2">
                  <SecondaryButton
                    disabled={updateMut.isPending}
                    onClick={() =>
                      updateMut.mutate({
                        id: t.id,
                        status: 'in_progress',
                        adminReply: replyDrafts[t.id] ?? t.adminReply,
                      })
                    }
                  >
                    In Progress
                  </SecondaryButton>
                  <PrimaryButton
                    disabled={updateMut.isPending}
                    onClick={() =>
                      updateMut.mutate({
                        id: t.id,
                        status: 'resolved',
                        adminReply: replyDrafts[t.id] ?? t.adminReply,
                      })
                    }
                  >
                    Resolve
                  </PrimaryButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
