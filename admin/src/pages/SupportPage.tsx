import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LifeBuoy,
  Lock,
  Paperclip,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import {
  EmptyState,
  EyebrowChip,
  KpiTile,
  PrimaryButton,
  SecondaryButton,
  SkeletonBlock,
  StatusChip,
} from '@/components/primitives';
import { API_BASE, apiFetch } from '@/lib/api';

interface AdminTicket {
  id: string;
  ticketNumber: string;
  isGuest: boolean;
  subject: string;
  description: string;
  category: string;
  issueId: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'waiting_for_customer' | 'resolved' | 'closed';
  userName: string;
  userContact?: string;
  farmName: string;
  assigneeId: string | null;
  assigneeName: string;
  unreadByAdmin: boolean;
  botTranscript: string[];
  context: Record<string, any>;
  attachments: Array<{ fileId: string; filename: string; mimeType: string; kind: string; sizeBytes: number }>;
  lastActivityAt: string;
  createdAt: string;
}

interface AdminSupportListResponse {
  tickets: AdminTicket[];
  stats: {
    total: number;
    unreadCount: number;
    byStatus: Record<string, number>;
    topIssues: Array<{ key: string; count: number }>;
  };
  admins: Array<{ id: string; name: string }>;
}

export default function AdminSupportPage() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'tickets' | 'unmatched'>('tickets');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'internal'>('public');
  const [unmatchedStatus, setUnmatchedStatus] = useState<'pending' | 'approved' | 'dismissed'>('pending');
  const [assignDraft, setAssignDraft] = useState<Record<string, string>>({});

  const ISSUE_OPTIONS = [
    ['urgent_climate_extreme', 'Urgent: Extreme temp / ammonia'],
    ['urgent_mortality_power', 'Urgent: Mortality / power / water / feed'],
    ['acc_wrong_password', 'Account: Wrong password'],
    ['acc_session_expired', 'Account: Session expired'],
    ['acc_otp_register', 'Account: OTP / signup / suspended'],
    ['setup_wizard', 'Farm Setup: Wizard error'],
    ['dash_empty', 'Dashboard: Empty / wrong farm'],
    ['shed_no_chart', 'Sheds: Chart / threshold'],
    ['batch_fcr', 'Batches: FCR / EPEF / sale lot'],
    ['log_save', 'Daily Log: Not saving / duplicate'],
    ['alert_lifecycle', 'Alerts: Missing / repeated'],
    ['device_provision', 'Devices: Claim / offline / 401'],
    ['profile_curve', 'Profiles: Breed curve mismatch'],
    ['report_csv', 'Reports: CSV / Excel / audit'],
    ['settings_lang', 'Settings: Language / sunlight'],
    ['team_forbidden', 'Team: 403 / missing farm'],
    ['perf_browser', 'Performance: Slow / blank / 500'],
    ['security_incident', 'Security: Hack / leak / privacy'],
    ['other_request', 'Other / Feature request'],
  ] as const;

  const unmatchedQuery = useQuery({
    queryKey: ['admin', 'support', 'unmatched', unmatchedStatus],
    enabled: activeTab === 'unmatched',
    refetchInterval: activeTab === 'unmatched' ? 10000 : false,
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          redactedQuery: string;
          language: string;
          pageUrl: string;
          topIssueId: string;
          reason: string;
          status: string;
          assignedIssueId: string;
          approvedPhrase: string;
          occurrences: number;
          lastSeenAt: string;
        }>;
      }>(`/api/v1/admin/support/unmatched?status=${unmatchedStatus}`),
  });

  const unmatchedMut = useMutation({
    mutationFn: (payload: { id: string; action: 'approve' | 'dismiss'; assignedIssueId?: string; approvedPhrase?: string }) =>
      apiFetch(`/api/v1/admin/support/unmatched/${payload.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          action: payload.action,
          assignedIssueId: payload.assignedIssueId,
          approvedPhrase: payload.approvedPhrase,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'support', 'unmatched'] });
    },
  });

  const q = useQuery({
    queryKey: ['admin', 'support', statusFilter, priorityFilter, search],
    refetchInterval: 8000,
    queryFn: () => {
      const sp = new URLSearchParams();
      if (statusFilter !== 'all') sp.set('status', statusFilter);
      if (priorityFilter !== 'all') sp.set('priority', priorityFilter);
      if (search.trim()) sp.set('search', search.trim());
      return apiFetch<AdminSupportListResponse>(`/api/v1/admin/support?${sp.toString()}`);
    },
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'support', 'detail', selectedId],
    enabled: Boolean(selectedId),
    refetchInterval: selectedId ? 8000 : false,
    queryFn: () =>
      apiFetch<{
        ticket: AdminTicket;
        messages: Array<{ id: string; senderType: string; senderName: string; visibility: string; body: string; createdAt: string }>;
        audits: Array<{ id: string; actorName: string; action: string; summary: string; createdAt: string }>;
      }>(`/api/v1/admin/support/${selectedId}`),
  });

  const patchMut = useMutation({
    mutationFn: (payload: { status?: string; priority?: string; assigneeId?: string | null }) =>
      apiFetch(`/api/v1/admin/support/${selectedId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'support'] });
      qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });

  const replyMut = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/admin/support/${selectedId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: replyBody.trim(), visibility }),
      }),
    onSuccess: () => {
      setReplyBody('');
      qc.invalidateQueries({ queryKey: ['admin', 'support'] });
    },
  });

  const stats = q.data?.stats;
  const tickets = q.data?.tickets ?? [];
  const admins = q.data?.admins ?? [];

  return (
    <AdminShell
      breadcrumb="Admin Console / Support Desk"
      title={`Support tickets${stats && stats.unreadCount > 0 ? ` (${stats.unreadCount} unread)` : ''}`}
      controls={
        <SecondaryButton onClick={() => qc.invalidateQueries({ queryKey: ['admin', 'support'] })}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </SecondaryButton>
      }
    >
      <div className="space-y-5">
        {/* Tabs: Tickets vs Unmatched Queries */}
        <div className="flex items-center gap-2 border-b border-line pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className={`px-3.5 py-1.5 rounded-[9px] text-xs font-semibold cursor-pointer ${
              activeTab === 'tickets' ? 'bg-primary text-on-shell' : 'bg-surface border border-line text-ink'
            }`}
          >
            Tickets ({stats?.total ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('unmatched')}
            className={`px-3.5 py-1.5 rounded-[9px] text-xs font-semibold cursor-pointer ${
              activeTab === 'unmatched' ? 'bg-primary text-on-shell' : 'bg-surface border border-line text-ink'
            }`}
          >
            Unmatched queries
          </button>
        </div>

        {activeTab === 'unmatched' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs text-muted">
                PII (phones, emails, secrets) is automatically removed. Only <strong>approved</strong> phrases enter the live bot index.
              </div>
              <select
                value={unmatchedStatus}
                onChange={(e) => setUnmatchedStatus(e.target.value as 'pending' | 'approved' | 'dismissed')}
                className="h-9 px-3 rounded-[9px] border border-line bg-surface text-xs text-ink"
              >
                <option value="pending">Pending review</option>
                <option value="approved">Approved (in index)</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>
            {unmatchedQuery.isLoading ? (
              <SkeletonBlock className="h-48" />
            ) : (unmatchedQuery.data?.items ?? []).length === 0 ? (
              <EmptyState
                icon={Search}
                title={`No ${unmatchedStatus} unmatched queries`}
                description="When users type unmatched or unsolved queries in the support bot, redacted versions appear here for review."
              />
            ) : (
              <div className="space-y-2.5">
                {(unmatchedQuery.data?.items ?? []).map((item) => {
                  const chosen = assignDraft[item.id] ?? item.assignedIssueId ?? item.topIssueId ?? 'other_request';
                  return (
                    <div key={item.id} className="rounded-[14px] border border-line bg-surface p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="font-medium text-sm text-ink break-words">“{item.redactedQuery}”</div>
                        <div className="text-[11px] font-mono text-muted flex flex-wrap gap-3">
                          <span>Count: {item.occurrences}</span>
                          <span>Reason: {item.reason}</span>
                          <span>Lang: {item.language}</span>
                          {item.pageUrl && <span>Page: {item.pageUrl}</span>}
                          <span>{new Date(item.lastSeenAt).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                      {item.status === 'pending' ? (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            value={chosen}
                            onChange={(e) => setAssignDraft((d) => ({ ...d, [item.id]: e.target.value }))}
                            className="h-8 px-2.5 rounded-[8px] border border-line bg-page/50 text-xs text-ink"
                          >
                            {ISSUE_OPTIONS.map(([id, label]) => (
                              <option key={id} value={id}>{label}</option>
                            ))}
                          </select>
                          <PrimaryButton
                            disabled={unmatchedMut.isPending}
                            onClick={() =>
                              unmatchedMut.mutate({
                                id: item.id,
                                action: 'approve',
                                assignedIssueId: chosen,
                                approvedPhrase: item.redactedQuery,
                              })
                            }
                          >
                            Approve & index
                          </PrimaryButton>
                          <SecondaryButton
                            disabled={unmatchedMut.isPending}
                            onClick={() => unmatchedMut.mutate({ id: item.id, action: 'dismiss' })}
                          >
                            Dismiss
                          </SecondaryButton>
                        </div>
                      ) : (
                        <StatusChip
                          status={item.status === 'approved' ? 'ok' : 'pending'}
                          label={item.status === 'approved' ? `Approved → ${item.assignedIssueId}` : 'Dismissed'}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
        <>
        {/* Real Stats Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <KpiTile label="TOTAL" value={stats?.total ?? 0} badge="measured" />
          <KpiTile label="OPEN" value={stats?.byStatus?.open ?? 0} badge="measured" />
          <KpiTile label="IN PROGRESS" value={stats?.byStatus?.in_progress ?? 0} badge="measured" />
          <KpiTile label="UNREAD" value={stats?.unreadCount ?? 0} badge="measured" accent={Boolean(stats && stats.unreadCount > 0)} />
          <KpiTile label="RESOLVED" value={stats?.byStatus?.resolved ?? 0} badge="measured" />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket #, subject, contact…"
              className="w-full pl-8 pr-3 h-9 rounded-[9px] border border-line bg-page/50 text-xs text-ink outline-none focus:border-shell"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-[9px] border border-line bg-surface text-xs text-ink"
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="waiting_for_customer">Waiting for Customer</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 px-3 rounded-[9px] border border-line bg-surface text-xs text-ink"
          >
            <option value="all">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
        </div>

        {/* Queue + Detail */}
        {q.isLoading ? (
          <SkeletonBlock className="h-64" />
        ) : tickets.length === 0 ? (
          <EmptyState
            icon={LifeBuoy}
            title="No support tickets found"
            description="Real tickets submitted by farmers or guests will appear here automatically (refreshes every 8 seconds)."
          />
        ) : (
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            {/* Queue */}
            <div className="lg:col-span-5 min-w-0 space-y-2">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-left rounded-[14px] border p-4 cursor-pointer transition-colors ${
                    selectedId === t.id ? 'border-shell bg-peach/25' : 'border-line bg-surface hover:bg-page/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-muted">{t.ticketNumber}</span>
                    <StatusChip
                      status={t.priority === 'urgent' ? 'critical' : t.priority === 'high' ? 'warning' : t.status === 'resolved' ? 'ok' : 'pending'}
                      label={`${t.priority} · ${t.status.replace(/_/g, ' ')}`}
                    />
                  </div>
                  <div className="font-medium text-sm text-ink mt-1.5 truncate">{t.subject}</div>
                  <div className="text-[11px] text-muted mt-0.5 truncate">
                    {t.userName} {t.isGuest ? '(Guest)' : `· ${t.farmName}`}
                  </div>
                  {t.unreadByAdmin && (
                    <span className="inline-block mt-1.5 px-1.5 py-0.5 rounded bg-shell text-on-shell font-mono text-[9px] uppercase">
                      Unread
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Detail */}
            <div className="lg:col-span-7 min-w-0 rounded-[16px] border border-line bg-surface p-5">
              {!selectedId ? (
                <div className="text-center py-12 text-sm text-muted">Select a ticket from the queue to inspect and reply.</div>
              ) : detailQuery.isLoading ? (
                <SkeletonBlock className="h-64" />
              ) : detailQuery.data ? (
                <div className="space-y-4">
                  <div className="border-b border-line pb-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-mono text-xs text-muted">{detailQuery.data.ticket.ticketNumber}</span>
                      <EyebrowChip>{detailQuery.data.ticket.category}</EyebrowChip>
                    </div>
                    <h3 className="font-display font-semibold text-lg text-ink">{detailQuery.data.ticket.subject}</h3>
                    <div className="text-xs text-muted">
                      {detailQuery.data.ticket.userName} · {detailQuery.data.ticket.userContact || '—'} · Farm: {detailQuery.data.ticket.farmName || '—'}
                    </div>

                    {/* Controls */}
                    <div className="grid sm:grid-cols-3 gap-2 pt-2">
                      <select
                        value={detailQuery.data.ticket.status}
                        onChange={(e) => patchMut.mutate({ status: e.target.value })}
                        className="px-2.5 py-1.5 rounded-[8px] border border-line bg-surface text-xs text-ink"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="waiting_for_customer">Waiting for Customer</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                      <select
                        value={detailQuery.data.ticket.priority}
                        onChange={(e) => patchMut.mutate({ priority: e.target.value })}
                        className="px-2.5 py-1.5 rounded-[8px] border border-line bg-surface text-xs text-ink"
                      >
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                      <select
                        value={detailQuery.data.ticket.assigneeId ?? ''}
                        onChange={(e) => patchMut.mutate({ assigneeId: e.target.value || null })}
                        className="px-2.5 py-1.5 rounded-[8px] border border-line bg-surface text-xs text-ink"
                      >
                        <option value="">Unassigned</option>
                        {admins.map((a) => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <p className="text-sm text-body whitespace-pre-wrap">{detailQuery.data.ticket.description}</p>

                  {detailQuery.data.ticket.botTranscript.length > 0 && (
                    <div className="rounded-[12px] bg-page/60 border border-line p-3 text-xs space-y-1">
                      <div className="font-mono text-[10px] uppercase text-muted font-semibold">Bot Path Taken</div>
                      {detailQuery.data.ticket.botTranscript.map((line, i) => (
                        <div key={i} className="text-ink">• {line}</div>
                      ))}
                    </div>
                  )}

                  {detailQuery.data.ticket.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {detailQuery.data.ticket.attachments.map((a) => (
                        <a
                          key={a.fileId}
                          href={`${API_BASE}/api/v1/support/tickets/${detailQuery.data!.ticket.id}/attachments/${a.fileId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-line bg-page text-xs text-shell hover:underline"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>{a.filename}</span>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Thread */}
                  <div className="space-y-2 pt-2 border-t border-line">
                    {detailQuery.data.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-[12px] p-3 text-xs border ${
                          m.visibility === 'internal'
                            ? 'bg-warn-bg/50 border-warn/30'
                            : m.senderType === 'admin'
                              ? 'bg-lilac/40 border-shell/15'
                              : 'bg-page/60 border-line'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-muted mb-1">
                          <span className="inline-flex items-center gap-1">
                            {m.visibility === 'internal' && <Lock className="w-3 h-3 text-warn" />}
                            {m.senderName} ({m.visibility})
                          </span>
                          <span>{new Date(m.createdAt).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="text-sm text-ink whitespace-pre-wrap">{m.body}</div>
                      </div>
                    ))}
                  </div>

                  {/* Reply / Internal Note */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (replyBody.trim()) replyMut.mutate();
                    }}
                    className="space-y-2 pt-2 border-t border-line"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setVisibility('public')}
                        className={`px-2.5 py-1 rounded cursor-pointer ${
                          visibility === 'public' ? 'bg-primary text-on-shell' : 'bg-page border border-line text-ink'
                        }`}
                      >
                        Public Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibility('internal')}
                        className={`px-2.5 py-1 rounded cursor-pointer inline-flex items-center gap-1 ${
                          visibility === 'internal' ? 'bg-warn text-white' : 'bg-page border border-line text-ink'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        Internal Note
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        placeholder={visibility === 'internal' ? 'Private note (hidden from customer)…' : 'Write reply to customer…'}
                        className="flex-1 px-3 py-2 rounded-[9px] border border-line bg-page/40 text-sm text-ink outline-none focus:border-shell"
                      />
                      <PrimaryButton type="submit" disabled={replyMut.isPending || !replyBody.trim()}>
                        <Send className="w-3.5 h-3.5" />
                        <span>Send</span>
                      </PrimaryButton>
                    </div>
                  </form>

                  {/* Audit Trail */}
                  {detailQuery.data.audits.length > 0 && (
                    <div className="pt-2 border-t border-line space-y-1">
                      <div className="font-mono text-[10px] uppercase text-muted font-semibold">Ticket Audit</div>
                      {detailQuery.data.audits.slice(0, 6).map((a) => (
                        <div key={a.id} className="text-[11px] text-muted flex justify-between gap-2">
                          <span>{a.actorName}: {a.summary}</span>
                          <span className="font-mono shrink-0">{new Date(a.createdAt).toLocaleTimeString('en-IN')}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        )}
        </>
        )}
      </div>
    </AdminShell>
  );
}
