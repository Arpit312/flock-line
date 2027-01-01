import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  Cpu,
  History,
  LifeBuoy,
  RefreshCw,
  Users,
  Warehouse,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { EyebrowChip, KpiTile, SecondaryButton, SkeletonBlock } from '@/components/primitives';
import { apiFetch } from '@/lib/api';

interface OverviewResponse {
  stats: {
    totalOrganisations: number;
    suspendedOrganisations: number;
    totalFarms: number;
    totalUsers: number;
    suspendedUsers: number;
    totalDevices: number;
    onlineDevices: number;
    activeAlerts: number;
    openTickets: number;
  };
  recentAudits: Array<{
    id: string;
    seq: number;
    action: string;
    entityType: string;
    summary: string;
    actorName: string;
    farmName: string;
    createdAt: string;
  }>;
}

export default function AdminOverviewPage() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => apiFetch<OverviewResponse>('/api/v1/admin/overview'),
  });

  const s = q.data?.stats;
  const audits = q.data?.recentAudits ?? [];

  return (
    <AdminShell
      breadcrumb="Admin Console / Overview"
      title="Platform overview"
      controls={
        <SecondaryButton onClick={() => qc.invalidateQueries({ queryKey: ['admin', 'overview'] })}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </SecondaryButton>
      }
    >
      {q.isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-24" />
            ))}
          </div>
          <SkeletonBlock className="h-64" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <KpiTile
              label="ORGANISATIONS"
              value={s?.totalOrganisations ?? 0}
              target={`${s?.suspendedOrganisations ?? 0} suspended`}
              badge="measured"
            />
            <KpiTile label="FARMS" value={s?.totalFarms ?? 0} target="Active farms" badge="measured" />
            <KpiTile
              label="USERS"
              value={s?.totalUsers ?? 0}
              target={`${s?.suspendedUsers ?? 0} suspended`}
              badge="measured"
            />
            <KpiTile
              label="DEVICES"
              value={s?.totalDevices ?? 0}
              target={`${s?.onlineDevices ?? 0} online`}
              badge="measured"
            />
            <KpiTile
              label="ACTIVE ALERTS"
              value={s?.activeAlerts ?? 0}
              target={s && s.activeAlerts > 0 ? 'Needs attention' : 'All clear'}
              badge="measured"
              accent={Boolean(s && s.activeAlerts > 0)}
            />
            <KpiTile
              label="OPEN TICKETS"
              value={s?.openTickets ?? 0}
              target="Farmer support"
              badge="measured"
            />
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
            {/* Quick Modules */}
            <div className="lg:col-span-5 min-w-0 grid sm:grid-cols-2 gap-3 content-start">
              {[
                { href: '/admin/organisations', title: 'Organisations', desc: 'Add, view & suspend', icon: Building2 },
                { href: '/admin/users', title: 'Users & Roles', desc: 'Access & status control', icon: Users },
                { href: '/admin/devices', title: 'Devices', desc: 'Online status & revoke', icon: Cpu },
                { href: '/admin/audit', title: 'Audit Log', desc: 'Who changed what & when', icon: History },
                { href: '/admin/profiles', title: 'Breed Curves', desc: 'Verify standard curves', icon: Warehouse },
                { href: '/admin/support', title: 'Support', desc: 'Manage farmer tickets', icon: LifeBuoy },
              ].map(({ href, title, desc, icon: Icon }) => (
                <Link
                  key={href}
                  to={href}
                  className="rounded-[14px] border border-line bg-surface p-4 hover:border-shell/35 hover:bg-page/40 transition-colors flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-[10px] bg-lilac text-shell flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-semibold text-sm text-ink">{title}</div>
                    <div className="text-xs text-muted mt-0.5">{desc}</div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Recent Platform Audit Activity */}
            <div className="lg:col-span-7 min-w-0 rounded-[16px] border border-line bg-surface overflow-hidden">
              <div className="px-5 py-3.5 border-b border-line flex items-center justify-between gap-2 bg-page/40">
                <EyebrowChip>RECENT ACTIVITY</EyebrowChip>
                <Link to="/admin/audit" className="text-xs font-medium text-shell hover:underline">
                  View full audit →
                </Link>
              </div>
              {audits.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">
                  <AlertTriangle className="w-5 h-5 mx-auto mb-2 opacity-50" />
                  No audit events recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {audits.map((a) => (
                    <div key={a.id} className="px-5 py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink truncate">{a.summary}</div>
                        <div className="text-[11px] font-mono text-muted mt-0.5 truncate">
                          {a.actorName} · {a.farmName} · {a.action}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-muted shrink-0">
                        {new Date(a.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
