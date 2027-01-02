import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  LifeBuoy,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  getDefaultSupportMatcher,
  getIssuesByCategory,
  SUPPORT_CATEGORIES,
  type SupportCategoryId,
  type SupportPriority,
} from '@poultry/shared';
import { AppShell } from '@/components/AppShell';
import {
  EmptyState,
  EyebrowChip,
  PrimaryButton,
  SecondaryButton,
  SkeletonBlock,
  StatusChip,
} from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { useI18n } from '@/lib/i18n';
import { API_BASE, apiFetch } from '@/lib/api';
import {
  prepareAttachment,
  uploadTicketAttachment,
  type PendingAttachment,
} from '@/lib/support-upload';

const DRAFT_KEY = 'flockline_support_draft_v1';

interface TicketItem {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  category: string;
  priority: SupportPriority;
  status: string;
  attachments: Array<{ fileId: string; filename: string; mimeType: string; kind: string; sizeBytes: number }>;
  unreadByCustomer: boolean;
  lastActivityAt: string;
  createdAt: string;
}

export default function SupportPage() {
  const [params, setParams] = useSearchParams();
  const initialTab = (params.get('tab') as 'help' | 'tickets' | 'new') || 'help';
  const [tab, setTab] = useState<'help' | 'tickets' | 'new'>(initialTab);
  const { user, activeFarm } = useAuth();
  const { lang } = useI18n();
  const qc = useQueryClient();

  const [kbSearch, setKbSearch] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');

  // Form state with offline draft persistence
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SupportCategoryId>('other');
  const [issueId, setIssueId] = useState('');
  const [priority, setPriority] = useState<SupportPriority>('normal');
  const [guestName, setGuestName] = useState('');
  const [guestContact, setGuestContact] = useState('');
  const [botTranscript, setBotTranscript] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sync tab with query param
  useEffect(() => {
    const t = params.get('tab');
    if (t === 'help' || t === 'tickets' || t === 'new') setTab(t);
  }, [params]);

  // Load handoff from floating bot OR saved offline draft
  useEffect(() => {
    try {
      const handoffRaw = window.sessionStorage.getItem('flockline_support_handoff');
      if (handoffRaw) {
        const h = JSON.parse(handoffRaw);
        if (h.category) setCategory(h.category);
        if (h.issueId) setIssueId(h.issueId);
        if (h.priority) setPriority(h.priority);
        if (h.subject) setSubject(h.subject);
        if (Array.isArray(h.botTranscript)) setBotTranscript(h.botTranscript);
        window.sessionStorage.removeItem('flockline_support_handoff');
        return;
      }
      const draftRaw = window.localStorage.getItem(DRAFT_KEY);
      if (draftRaw) {
        const d = JSON.parse(draftRaw);
        if (d.subject) setSubject(d.subject);
        if (d.description) setDescription(d.description);
        if (d.category) setCategory(d.category);
      }
    } catch {
      // ignore
    }
  }, []);

  // Persist offline draft automatically
  useEffect(() => {
    try {
      if (subject || description) {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ subject, description, category }));
      }
    } catch {
      // ignore
    }
  }, [subject, description, category]);

  const ticketsQuery = useQuery({
    queryKey: ['support', 'tickets'],
    enabled: Boolean(user),
    refetchInterval: tab === 'tickets' ? 8000 : false,
    queryFn: () => apiFetch<{ tickets: TicketItem[] }>('/api/v1/support/tickets'),
  });

  const detailQuery = useQuery({
    queryKey: ['support', 'detail', selectedTicketId],
    enabled: Boolean(user && selectedTicketId),
    refetchInterval: selectedTicketId ? 8000 : false,
    queryFn: () =>
      apiFetch<{
        ticket: TicketItem;
        messages: Array<{ id: string; senderType: string; senderName: string; body: string; createdAt: string }>;
      }>(`/api/v1/support/tickets/${selectedTicketId}`),
  });

  const replyMut = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/support/tickets/${selectedTicketId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: replyBody.trim() }),
      }),
    onSuccess: () => {
      setReplyBody('');
      qc.invalidateQueries({ queryKey: ['support', 'detail', selectedTicketId] });
      qc.invalidateQueries({ queryKey: ['support', 'tickets'] });
    },
  });

  const reopenMut = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/support/tickets/${selectedTicketId}/reopen`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['support', 'detail', selectedTicketId] });
      qc.invalidateQueries({ queryKey: ['support', 'tickets'] });
    },
  });

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    setMsg(null);
    const nextList = [...attachments];
    for (const file of files) {
      const res = await prepareAttachment(file, nextList);
      if (!res.ok) {
        setMsg({ type: 'err', text: res.error });
      } else {
        nextList.push(res.item);
      }
    }
    setAttachments(nextList);
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const idempotencyKey = `sup_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const context = {
        pageUrl: window.location.pathname,
        browser: navigator.userAgent.slice(0, 180),
        farmId: activeFarm?.id ?? undefined,
        language: lang,
      };

      let created: { ticket: TicketItem };
      if (user) {
        created = await apiFetch('/api/v1/support/tickets', {
          method: 'POST',
          body: JSON.stringify({
            idempotencyKey,
            farmId: activeFarm?.id ?? null,
            category,
            issueId: issueId || undefined,
            subject: subject.trim(),
            description: description.trim(),
            priority,
            botTranscript,
            context,
          }),
        });

        // Upload attachments one file per request (serverless safe)
        for (const att of attachments) {
          setAttachments((prev) =>
            prev.map((x) => (x.id === att.id ? { ...x, status: 'uploading', progress: 5 } : x)),
          );
          try {
            await uploadTicketAttachment(created.ticket.id, att.file, (pct) => {
              setAttachments((prev) =>
                prev.map((x) => (x.id === att.id ? { ...x, progress: pct } : x)),
              );
            });
            setAttachments((prev) =>
              prev.map((x) => (x.id === att.id ? { ...x, status: 'done', progress: 100 } : x)),
            );
          } catch (uploadErr: any) {
            setAttachments((prev) =>
              prev.map((x) =>
                x.id === att.id ? { ...x, status: 'error', error: uploadErr?.message ?? 'Upload failed' } : x,
              ),
            );
          }
        }
      } else {
        created = await apiFetch('/api/v1/support/guest-tickets', {
          method: 'POST',
          body: JSON.stringify({
            idempotencyKey,
            guestName: guestName.trim(),
            guestContact: guestContact.trim(),
            category,
            issueId: issueId || undefined,
            subject: subject.trim(),
            description: description.trim(),
            context,
          }),
        });
      }

      window.localStorage.removeItem(DRAFT_KEY);
      setSubject('');
      setDescription('');
      setBotTranscript([]);
      setAttachments([]);
      setMsg({
        type: 'ok',
        text: `Ticket ${created.ticket.ticketNumber} created successfully.`,
      });
      if (user) {
        qc.invalidateQueries({ queryKey: ['support', 'tickets'] });
        setSelectedTicketId(created.ticket.id);
        setTab('tickets');
        setParams({ tab: 'tickets' });
      }
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message ?? 'Failed to create ticket. Your draft is saved.' });
    } finally {
      setSubmitting(false);
    }
  };

  const switchTab = (next: 'help' | 'tickets' | 'new') => {
    setTab(next);
    setParams({ tab: next });
    setMsg(null);
  };

  const kbResult = kbSearch.trim()
    ? getDefaultSupportMatcher().match(kbSearch.trim())
    : null;
  const kbMatches = kbResult
    ? kbResult.tier === 'low'
      ? []
      : kbResult.ranked.slice(0, 6).filter((x) => x.score >= 0.2).map((x) => x.issue)
    : null;
  const tickets = ticketsQuery.data?.tickets ?? [];

  const innerContent = (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex items-center gap-2 flex-wrap border-b border-line pb-3">
        {[
          { id: 'help' as const, label: lang === 'hi' ? 'हेल्प सेंटर' : 'Help Center' },
          ...(user ? [{ id: 'tickets' as const, label: lang === 'hi' ? 'मेरे टिकट' : `My Tickets (${tickets.length})` }] : []),
          { id: 'new' as const, label: lang === 'hi' ? 'टिकट दर्ज करें' : 'Raise a Ticket' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => switchTab(t.id)}
            className={`px-3.5 py-2 rounded-[9px] text-xs font-medium cursor-pointer transition-colors ${
              tab === t.id ? 'bg-primary text-on-shell' : 'bg-page border border-line text-ink hover:bg-lilac/40'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && <StatusChip status={msg.type === 'ok' ? 'ok' : 'critical'} label={msg.text} />}

      {/* ── HELP CENTER TAB ─────────────────────────────────────────── */}
      {tab === 'help' && (
        <div className="space-y-5">
          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={kbSearch}
              onChange={(e) => setKbSearch(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'समस्या खोजें (उदा. login nahi ho raha, temperature galat)…'
                  : 'Search help articles (EN / हिंदी / Hinglish)…'
              }
              className="w-full pl-10 pr-4 py-3 rounded-[12px] border border-line bg-page/40 text-sm text-ink outline-none focus:border-shell"
            />
          </div>

          {kbMatches ? (
            <div className="space-y-3">
              {kbMatches.length === 0 ? (
                <EmptyState
                  icon={LifeBuoy}
                  title={lang === 'hi' ? 'कोई लेख नहीं मिला' : 'No matching guides found'}
                  description="Raise a support ticket and our team will assist you."
                  action={<PrimaryButton onClick={() => switchTab('new')}>Raise a Ticket</PrimaryButton>}
                />
              ) : (
                kbMatches.map((issue) => (
                  <div key={issue.id} className="rounded-[14px] border border-line bg-surface p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-semibold text-base text-ink">{issue.title[lang]}</h3>
                      {issue.urgentSafety && <StatusChip status="critical" label="Urgent Safety" />}
                    </div>
                    <p className="text-xs text-muted">{issue.symptoms[lang]}</p>
                    <ol className="list-decimal list-inside text-xs text-body space-y-1 pt-1">
                      {issue.steps.map((s, i) => (
                        <li key={i}>{s[lang]}</li>
                      ))}
                    </ol>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {SUPPORT_CATEGORIES.map((cat) => (
                <div
                  key={cat.id}
                  className={`rounded-[16px] border p-4 space-y-2.5 ${
                    cat.urgent ? 'border-crit/30 bg-crit-bg/30' : 'border-line bg-surface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-semibold text-sm text-ink">{cat.title[lang]}</h3>
                    {cat.urgent && <AlertTriangle className="w-4 h-4 text-crit shrink-0" />}
                  </div>
                  <p className="text-xs text-muted">{cat.description[lang]}</p>
                  <div className="space-y-1 pt-1 border-t border-line/70">
                    {getIssuesByCategory(cat.id).map((issue) => (
                      <button
                        key={issue.id}
                        type="button"
                        onClick={() => setKbSearch(issue.title.en)}
                        className="block w-full text-left text-xs text-shell hover:underline cursor-pointer"
                      >
                        • {issue.title[lang]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── MY TICKETS TAB ──────────────────────────────────────────── */}
      {tab === 'tickets' && user && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 min-w-0 space-y-2.5">
            {ticketsQuery.isLoading ? (
              <SkeletonBlock className="h-48" />
            ) : tickets.length === 0 ? (
              <EmptyState
                icon={LifeBuoy}
                title="No tickets yet"
                description="Tickets you raise appear here with live status updates."
                action={<PrimaryButton onClick={() => switchTab('new')}>Raise a Ticket</PrimaryButton>}
              />
            ) : (
              tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTicketId(t.id)}
                  className={`w-full text-left rounded-[14px] border p-4 cursor-pointer transition-colors ${
                    selectedTicketId === t.id ? 'border-shell bg-peach/25' : 'border-line bg-surface hover:bg-page/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-muted">{t.ticketNumber}</span>
                    <StatusChip
                      status={t.status === 'resolved' || t.status === 'closed' ? 'ok' : t.priority === 'urgent' ? 'critical' : 'pending'}
                      label={t.status.replace(/_/g, ' ')}
                    />
                  </div>
                  <div className="font-medium text-sm text-ink mt-1 truncate">{t.subject}</div>
                  {t.unreadByCustomer && (
                    <span className="inline-block mt-1.5 px-1.5 py-0.5 rounded bg-peach text-[#5B3212] font-mono text-[10px]">
                      New reply
                    </span>
                  )}
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-7 min-w-0 rounded-[16px] border border-line bg-surface p-5">
            {!selectedTicketId ? (
              <div className="text-center py-12 text-sm text-muted">Select a ticket to view the conversation.</div>
            ) : detailQuery.isLoading ? (
              <SkeletonBlock className="h-56" />
            ) : detailQuery.data ? (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-line pb-3">
                  <div className="min-w-0">
                    <div className="font-mono text-xs text-muted">{detailQuery.data.ticket.ticketNumber}</div>
                    <h3 className="font-display font-semibold text-lg text-ink">{detailQuery.data.ticket.subject}</h3>
                  </div>
                  {(detailQuery.data.ticket.status === 'resolved' || detailQuery.data.ticket.status === 'closed') && (
                    <SecondaryButton onClick={() => reopenMut.mutate()}>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reopen</span>
                    </SecondaryButton>
                  )}
                </div>

                <p className="text-sm text-body whitespace-pre-wrap">{detailQuery.data.ticket.description}</p>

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

                <div className="space-y-2 pt-2 border-t border-line">
                  {detailQuery.data.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-[12px] p-3 text-sm ${
                        m.senderType === 'admin' ? 'bg-lilac/40 border border-shell/15' : 'bg-page/60 border border-line'
                      }`}
                    >
                      <div className="text-[11px] font-mono text-muted mb-1">
                        {m.senderName} · {new Date(m.createdAt).toLocaleString('en-IN')}
                      </div>
                      <div className="text-ink whitespace-pre-wrap">{m.body}</div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (replyBody.trim()) replyMut.mutate();
                  }}
                  className="flex gap-2 pt-2 border-t border-line"
                >
                  <input
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Write a reply…"
                    className="flex-1 px-3 py-2 rounded-[9px] border border-line bg-page/40 text-sm text-ink outline-none focus:border-shell"
                  />
                  <PrimaryButton type="submit" disabled={replyMut.isPending || !replyBody.trim()}>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </PrimaryButton>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ── RAISE A TICKET TAB ──────────────────────────────────────── */}
      {tab === 'new' && (
        <form onSubmit={handleSubmitTicket} className="max-w-2xl rounded-[18px] border border-line bg-surface p-5 sm:p-6 space-y-4">
          <EyebrowChip>{user ? 'AUTHENTICATED TICKET' : 'GUEST SUPPORT TICKET'}</EyebrowChip>
          {priority === 'urgent' && (
            <div className="rounded-[12px] border border-crit/30 bg-crit-bg p-3 text-xs text-crit">
              <strong>Safety notice:</strong> A support ticket is NOT an emergency service. Check your birds and shed in person immediately and call your manager or vet.
            </div>
          )}

          {!user && (
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-mono uppercase text-muted mb-1">Your Name *</label>
                <input
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                />
              </div>
              <div>
                <label className="block text-xs font-mono uppercase text-muted mb-1">Email or Mobile *</label>
                <input
                  required
                  value={guestContact}
                  onChange={(e) => setGuestContact(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                />
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-mono uppercase text-muted mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportCategoryId)}
                className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-surface text-sm text-ink"
              >
                {SUPPORT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title[lang]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-muted mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as SupportPriority)}
                className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-surface text-sm text-ink"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-muted mb-1">Subject *</label>
            <input
              required
              minLength={3}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Short summary of the problem"
              className="w-full px-3 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-muted mb-1">
              Description * (never share passwords or OTPs)
            </label>
            <textarea
              required
              minLength={5}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, which page, and any error message shown…"
              className="w-full px-3 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
            />
          </div>

          {user && (
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-[9px] border border-dashed border-shell/40 text-xs font-medium text-shell hover:bg-lilac/30 cursor-pointer">
                <Paperclip className="w-3.5 h-3.5" />
                <span>Attach photos (max 10 × 1MB) or clips (max 5 × 2MB)</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>
              {attachments.map((att) => (
                <div key={att.id} className="flex items-center justify-between gap-2 text-xs border border-line rounded-[8px] px-3 py-2">
                  <span className="truncate text-ink">{att.file.name} ({Math.round(att.file.size / 1024)} KB)</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[10px] text-muted">
                      {att.status === 'uploading' ? `${att.progress}%` : att.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}
                      className="text-crit cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <PrimaryButton type="submit" disabled={submitting} withArrow>
            {submitting ? 'Submitting…' : 'Submit Ticket'}
          </PrimaryButton>
        </form>
      )}
    </div>
  );

  // Logged-out users get a clean public frame; logged-in users get the full AppShell
  if (!user) {
    return (
      <div className="min-h-screen w-full bg-page">
        <header className="bg-nav border-b border-line px-4 sm:px-10 py-3.5 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-ink">
            <ArrowLeft className="w-4 h-4" />
            <span>FlockLine Home</span>
          </Link>
          <Link to="/login" className="px-3.5 py-2 rounded-[9px] bg-primary text-on-shell text-xs font-medium">
            Sign in
          </Link>
        </header>
        <div className="max-w-5xl mx-auto p-4 sm:p-8">{innerContent}</div>
      </div>
    );
  }

  return (
    <AppShell
      breadcrumb="FlockLine / Support"
      title={lang === 'hi' ? 'सपोर्ट सेंटर और टिकट' : 'Support Center & Tickets'}
      controls={
        <>
          <SecondaryButton onClick={() => qc.invalidateQueries({ queryKey: ['support', 'tickets'] })}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </SecondaryButton>
          <PrimaryButton onClick={() => switchTab('new')}>
            <Plus className="w-4 h-4" />
            <span>Raise a Ticket</span>
          </PrimaryButton>
        </>
      }
    >
      {innerContent}
    </AppShell>
  );
}
