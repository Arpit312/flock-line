import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  RotateCcw,
  Search,
  Send,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import {
  getContextCategoryForPath,
  getDefaultSupportMatcher,
  getIssueById,
  getIssuesByCategory,
  SUPPORT_CATEGORIES,
  type MatchDecisionTier,
  type SupportCategoryId,
  type SupportIssue,
} from '@poultry/shared';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/components/Providers';
import { apiFetch } from '@/lib/api';

type BotView =
  | { kind: 'home' }
  | { kind: 'history' }
  | { kind: 'greeting'; query: string }
  | { kind: 'category'; categoryId: SupportCategoryId }
  | { kind: 'issue'; issueId: string; optionId?: string; sourceQuery?: string }
  | { kind: 'solved' }
  | {
      kind: 'search';
      query: string;
      tier: MatchDecisionTier;
      primary: SupportIssue | null;
      results: SupportIssue[];
      nextMatches: SupportIssue[];
      showNext?: boolean;
    };

interface ChatHistoryEntry {
  id: string;
  title: string;
  lines: string[];
  issueId?: string;
  ticketId?: string;
  createdAt: number;
}

const HISTORY_STORAGE_KEY = 'flockline_support_history_v1';
const INACTIVITY_CLEAR_MS = 30_000; // 30 seconds
const HISTORY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function pruneHistory(items: ChatHistoryEntry[]): ChatHistoryEntry[] {
  const cutoff = Date.now() - HISTORY_TTL_MS;
  return items.filter((item) => item.createdAt >= cutoff).slice(0, 20);
}

function loadHistory(): ChatHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return pruneHistory(parsed);
  } catch {
    return [];
  }
}

function saveHistory(items: ChatHistoryEntry[]) {
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(pruneHistory(items)));
  } catch {
    // ignore
  }
}

const GREETING_RE =
  /^(hi+|hey+|hlo+|helo+|hello+|hii+|hola|yo+|sup|namaste|namaskar|pranam|salaam|salam|ram\s*ram|good\s*(morning|afternoon|evening|night)|kaise\s*ho|kya\s*haal|हैलो|नमस्ते|नमस्कार|हाय|प्रणाम|हेलो)[\s!.?🙏]*$/i;

function isGreeting(raw: string): boolean {
  return GREETING_RE.test(raw.trim());
}

interface PersistedBotState {
  open: boolean;
  docked: boolean;
  view: BotView;
  history: BotView[];
  transcript: string[];
}

const STORAGE_KEY = 'flockline_support_bot_v2';

function loadBotState(): PersistedBotState {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedBotState;
      if (parsed && parsed.view && Array.isArray(parsed.transcript)) {
        return {
          open: Boolean(parsed.open),
          docked: Boolean(parsed.docked),
          view: parsed.view,
          history: Array.isArray(parsed.history) ? parsed.history : [],
          transcript: parsed.transcript,
        };
      }
    }
  } catch {
    // ignore
  }
  return { open: false, docked: false, view: { kind: 'home' }, history: [], transcript: [] };
}

/** Bespoke FlockLine Assistant SVG logo mark (plum visor + warm peach/amber shell) */
function BotLogoMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="flBotShell" x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE8D1" />
          <stop offset="100%" stopColor="#F8A866" />
        </linearGradient>
        <linearGradient id="flBotVisor" x1="10" y1="14" x2="30" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4A2758" />
          <stop offset="100%" stopColor="#26122E" />
        </linearGradient>
      </defs>
      {/* Top antenna */}
      <line x1="20" y1="6.5" x2="20" y2="11" stroke="#FFE8D1" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="20" cy="5" r="2.6" fill="#4ADE80" stroke="#3C2046" strokeWidth="1" />
      {/* Side ear pods */}
      <rect x="3.5" y="16.5" width="4" height="9" rx="2" fill="#F8A866" />
      <rect x="32.5" y="16.5" width="4" height="9" rx="2" fill="#F8A866" />
      {/* Main rounded head */}
      <rect x="7" y="10.5" width="26" height="21.5" rx="9" fill="url(#flBotShell)" />
      {/* Soft top sheen */}
      <path d="M13 13.5C15 12 25 12 27 13.5" stroke="white" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />
      {/* Visor screen */}
      <rect x="10.5" y="15" width="19" height="11.5" rx="5.2" fill="url(#flBotVisor)" />
      {/* Friendly eyes */}
      <circle cx="16.2" cy="20.4" r="2.1" fill="#FFE8D1" />
      <circle cx="23.8" cy="20.4" r="2.1" fill="#FFE8D1" />
      <circle cx="16.8" cy="19.7" r="0.7" fill="white" />
      <circle cx="24.4" cy="19.7" r="0.7" fill="white" />
      {/* Subtle smile */}
      <path d="M17.5 23.6C18.8 24.7 21.2 24.7 22.5 23.6" stroke="#FBAC73" strokeWidth="1.5" strokeLinecap="round" />
      {/* Tiny chat tail */}
      <path d="M14 31.2L11.5 34.8L18.2 31.9" fill="#F8A866" />
    </svg>
  );
}

/** Clean custom bot avatar badge used in header & chat bubbles */
function BotAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const cls =
    size === 'sm'
      ? 'w-7 h-7'
      : size === 'lg'
        ? 'w-11 h-11'
        : 'w-9 h-9';
  const markCls =
    size === 'sm'
      ? 'w-5 h-5'
      : size === 'lg'
        ? 'w-8 h-8'
        : 'w-7 h-7';
  return (
    <div
      className={`${cls} rounded-full bg-gradient-to-br from-[#4C295B] to-[#2B1534] flex items-center justify-center shrink-0 shadow-md ring-1.5 ring-peach/45`}
    >
      <BotLogoMark className={markCls} />
    </div>
  );
}

export function SupportBot() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { lang, setLang } = useI18n();
  const { user, activeFarm } = useAuth();

  const [state, setState] = useState<PersistedBotState>(() => loadBotState());
  const [chatHistory, setChatHistory] = useState<ChatHistoryEntry[]>(() => loadHistory());
  const [clearedNotice, setClearedNotice] = useState(false);
  const [query, setQuery] = useState('');
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [diag, setDiag] = useState<{ summaryEn: string; summaryHi: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const searchSeqRef = useRef(0);
  const lastActivityRef = useRef<number>(Date.now());

  const archiveTranscript = (lines: string[], issueId?: string) => {
    if (lines.length === 0) return;
    const title = lines[lines.length - 1]
      .replace(/^(Search|Greeting|Category|Issue|Confirmed|Opened|Urgent match for|Resolved):\s*/i, '')
      .slice(0, 64);
    const entry: ChatHistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title || 'Support chat',
      lines: lines.slice(-20),
      issueId,
      createdAt: Date.now(),
    };
    setChatHistory((prev) => {
      const next = pruneHistory([entry, ...prev]);
      saveHistory(next);
      return next;
    });
  };

  // Persist history & prune expired (> 24h) entries
  useEffect(() => {
    saveHistory(chatHistory);
  }, [chatHistory]);

  // Auto-clean active chat after 30 seconds of inactivity (saves to 24h History)
  useEffect(() => {
    if (state.view.kind === 'home' || state.view.kind === 'history') return;
    const interval = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= INACTIVITY_CLEAR_MS) {
        const currentIssueId = state.view.kind === 'issue' ? state.view.issueId : undefined;
        if (state.transcript.length > 0) {
          archiveTranscript(state.transcript, currentIssueId);
        }
        setState((s) => ({
          ...s,
          view: { kind: 'home' },
          history: [],
          transcript: [],
        }));
        setClearedNotice(true);
        window.setTimeout(() => setClearedNotice(false), 4500);
      }
    }, 2000);
    return () => window.clearInterval(interval);
  }, [state.view, state.transcript]);

  // Auto-remove history entries when linked ticket is resolved/closed (also prunes > 24h)
  useEffect(() => {
    if (!state.open || !user) return;
    let cancelled = false;
    apiFetch<{ tickets: Array<{ id: string; status: string; issueId?: string }> }>('/api/v1/support/tickets')
      .then((res) => {
        if (cancelled) return;
        const closedIds = new Set(
          res.tickets
            .filter((t) => t.status === 'resolved' || t.status === 'closed')
            .map((t) => t.id),
        );
        const closedIssueIds = new Set(
          res.tickets
            .filter((t) => (t.status === 'resolved' || t.status === 'closed') && t.issueId)
            .map((t) => t.issueId!),
        );
        setChatHistory((prev) => {
          const filtered = pruneHistory(prev).filter((item) => {
            if (item.ticketId && closedIds.has(item.ticketId)) return false;
            if (item.issueId && closedIssueIds.has(item.issueId)) return false;
            return true;
          });
          saveHistory(filtered);
          return filtered;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [state.open, user]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  // Smooth scroll on view change
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [state.view.kind, state.open]);

  // Escape closes bot drawer
  useEffect(() => {
    if (!state.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setState((s) => ({ ...s, open: false }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.open]);

  // Real signed-in diagnostics (zero fake data)
  useEffect(() => {
    if (!state.open || !user) {
      setDiag(null);
      return;
    }
    let cancelled = false;
    apiFetch<{ summaryEn: string; summaryHi: string }>('/api/v1/support/diagnostics')
      .then((d) => {
        if (!cancelled) setDiag(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [state.open, user]);

  const contextCat = getContextCategoryForPath(pathname);

  // Show floating chatbot only on /onboarding (hidden on landing page and other routes)
  if (!pathname.startsWith('/onboarding')) {
    return null;
  }

  const pushView = (next: BotView, logLine: string) => {
    lastActivityRef.current = Date.now();
    setClearedNotice(false);
    setState((s) => ({
      ...s,
      history: [...s.history.slice(-15), s.view],
      view: next,
      transcript: [...s.transcript.slice(-29), logLine],
    }));
  };

  const goBack = () => {
    lastActivityRef.current = Date.now();
    setState((s) => {
      const prev = s.history[s.history.length - 1] ?? { kind: 'home' };
      return { ...s, history: s.history.slice(0, -1), view: prev };
    });
  };

  const goHome = () => {
    lastActivityRef.current = Date.now();
    setShowAllTopics(false);
    setState((s) => ({ ...s, view: { kind: 'home' }, history: [] }));
  };

  const restart = () => {
    lastActivityRef.current = Date.now();
    if (state.transcript.length > 0) {
      archiveTranscript(state.transcript, state.view.kind === 'issue' ? state.view.issueId : undefined);
    }
    setQuery('');
    setShowAllTopics(false);
    setState((s) => ({ ...s, open: true, view: { kind: 'home' }, history: [], transcript: [] }));
  };

  const openTicketWithContext = (
    issue?: SupportIssue,
    extraQuery?: string,
    candidateTitles?: string[],
  ) => {
    const transcriptExtras: string[] = [];
    if (extraQuery) transcriptExtras.push(`Query: "${extraQuery}"`);
    if (candidateTitles && candidateTitles.length > 0) {
      transcriptExtras.push(`Matches shown: ${candidateTitles.join(' | ')}`);
    }
    const payload = {
      category: issue?.category ?? contextCat ?? 'other',
      issueId: issue?.id ?? '',
      priority: issue?.priority ?? 'normal',
      subject: issue ? issue.title[lang] : extraQuery ? extraQuery.slice(0, 120) : '',
      botTranscript: [...state.transcript, ...transcriptExtras].slice(-35),
      context: {
        pageUrl: window.location.pathname,
        browser: navigator.userAgent.slice(0, 180),
        farmId: activeFarm?.id ?? undefined,
        language: lang,
      },
    };
    try {
      window.sessionStorage.setItem('flockline_support_handoff', JSON.stringify(payload));
    } catch {
      // ignore
    }
    setState((s) => ({ ...s, open: false }));
    navigate('/support?tab=new');
  };

  const logUnmatched = (qText: string, reason: 'unmatched' | 'unsolved', topIssueId?: string) => {
    apiFetch('/api/v1/support/unmatched', {
      method: 'POST',
      body: JSON.stringify({
        query: qText.slice(0, 400),
        language: lang,
        pageUrl: window.location.pathname,
        topIssueId: topIssueId || undefined,
        reason,
      }),
    }).catch(() => {});
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setQuery('');
    const seq = ++searchSeqRef.current;

    // 0. Friendly greeting handler — warm welcome + chat options (never logged as unmatched!)
    if (isGreeting(q)) {
      pushView({ kind: 'greeting', query: q }, `Greeting: "${q}"`);
      return;
    }

    // 1. Instant local hybrid match (< 1 ms) — zero lag
    const local = getDefaultSupportMatcher().match(q, { pageUrl: window.location.pathname });

    if (local.tier === 'urgent' && local.primary) {
      pushView(
        { kind: 'issue', issueId: local.primary.id, sourceQuery: q },
        `Urgent match for "${q}": ${local.primary.title.en}`,
      );
      return;
    }

    pushView(
      {
        kind: 'search',
        query: q,
        tier: local.tier,
        primary: local.primary,
        results: local.topMatches,
        nextMatches: local.nextMatches,
      },
      `Search: "${q}" (${local.tier}, ${local.topMatches.length} shown)`,
    );

    // 2. Background refinement from server (admin-approved phrases + real farm context)
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    apiFetch<{
      tier: MatchDecisionTier;
      primary: SupportIssue | null;
      topMatches: SupportIssue[];
      nextMatches: SupportIssue[];
    }>('/api/v1/support/match', {
      method: 'POST',
      body: JSON.stringify({ query: q, pageUrl: window.location.pathname }),
      signal: controller.signal,
    })
      .then((serverMatch) => {
        window.clearTimeout(timer);
        if (searchSeqRef.current !== seq) return;
        const changed =
          serverMatch.tier !== local.tier ||
          serverMatch.primary?.id !== local.primary?.id;
        if (changed) {
          if (serverMatch.tier === 'urgent' && serverMatch.primary) {
            setState((s) => ({
              ...s,
              view: { kind: 'issue', issueId: serverMatch.primary!.id, sourceQuery: q },
            }));
            return;
          }
          setState((s) => {
            if (s.view.kind !== 'search' || s.view.query !== q) return s;
            return {
              ...s,
              view: {
                ...s.view,
                tier: serverMatch.tier,
                primary: serverMatch.primary,
                results: serverMatch.topMatches,
                nextMatches: serverMatch.nextMatches,
              },
            };
          });
        }
        if (serverMatch.tier === 'low') {
          logUnmatched(q, 'unmatched', serverMatch.nextMatches[0]?.id);
        }
      })
      .catch(() => {
        window.clearTimeout(timer);
        if (local.tier === 'low' && searchSeqRef.current === seq) {
          logUnmatched(q, 'unmatched', local.nextMatches[0]?.id);
        }
      });
  };

  // Order categories: urgent first, current page context next
  const orderedCategories = [...SUPPORT_CATEGORIES].sort((a, b) => {
    if (a.urgent && !b.urgent) return -1;
    if (!a.urgent && b.urgent) return 1;
    if (a.id === contextCat) return -1;
    if (b.id === contextCat) return 1;
    return 0;
  });

  const visibleCategories = showAllTopics ? orderedCategories : orderedCategories.slice(0, 6);

  const issueView = state.view.kind === 'issue' ? state.view : null;
  const currentIssue = issueView ? getIssueById(issueView.issueId) : undefined;
  const currentOption =
    currentIssue && issueView?.optionId
      ? currentIssue.options.find((o) => o.id === issueView.optionId)
      : undefined;

  return (
    <>
      {/* ── Floating Bot Launcher OR Right-Edge Docked Tab ── */}
      {!state.open && !state.docked && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 group flex items-center gap-1.5">
          {/* Subtle hide-to-side handle */}
          <button
            type="button"
            onClick={() => setState((s) => ({ ...s, docked: true }))}
            title={lang === 'hi' ? 'साइड में छुपाएँ' : 'Hide to side'}
            aria-label={lang === 'hi' ? 'बॉट को साइड में छुपाएँ' : 'Hide bot to side'}
            className="w-6 h-6 rounded-full bg-surface border border-line text-muted hover:text-ink shadow-md flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          {/* Sleek floating bot logo circle with soft outer halo */}
          <button
            type="button"
            onClick={() => setState((s) => ({ ...s, open: true }))}
            aria-label={lang === 'hi' ? 'FlockLine असिस्टेंट खोलें' : 'Open FlockLine assistant'}
            className="relative w-14 h-14 rounded-full bg-gradient-to-br from-[#4E2A5C] via-[#3C2046] to-[#24112C] shadow-[0_10px_30px_rgba(60,32,70,0.42)] ring-2 ring-peach/70 ring-offset-2 ring-offset-page/60 flex items-center justify-center hover:scale-108 active:scale-95 transition-all cursor-pointer"
          >
            <BotLogoMark className="w-9 h-9 drop-shadow-sm" />
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-ok border-2 border-white shadow-sm" />
          </button>
        </div>
      )}

      {/* Docked right-edge mini tab (click to bring bot back anytime) */}
      {!state.open && state.docked && (
        <button
          type="button"
          onClick={() => setState((s) => ({ ...s, docked: false, open: true }))}
          aria-label={lang === 'hi' ? 'बॉट वापस दिखाएँ' : 'Show support bot'}
          title={lang === 'hi' ? 'FlockLine असिस्टेंट खोलें' : 'Open FlockLine assistant'}
          className="fixed bottom-24 lg:bottom-8 right-0 z-40 pl-2 pr-1.5 py-3 rounded-l-2xl bg-gradient-to-b from-[#4E2A5C] to-[#2B1534] text-peach shadow-xl border-y border-l border-peach/45 flex flex-col items-center gap-1 hover:pr-2.5 transition-all cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5 text-peach/90" />
          <BotLogoMark className="w-6 h-6" />
        </button>
      )}

      {/* ── Clean Chat Window (Click outside to close, mobile dvh-safe fit) ── */}
      {state.open && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setState((s) => ({ ...s, open: false }))}
            className="fixed inset-0 z-40 bg-black/15 sm:bg-transparent backdrop-blur-[1px] sm:backdrop-blur-none"
          />
          <div
            role="dialog"
            aria-label={lang === 'hi' ? 'FlockLine असिस्टेंट' : 'FlockLine Assistant'}
            className="fixed inset-0 sm:inset-auto sm:bottom-5 sm:right-5 w-full h-[100dvh] sm:w-[390px] sm:h-[600px] sm:max-h-[calc(100dvh-2.5rem)] z-50 bg-[#FAF9F7] sm:rounded-[22px] border-0 sm:border border-line shadow-2xl flex flex-col overflow-hidden overflow-x-hidden max-w-full"
          >
            {/* Compact Chat Header */}
            <div className="bg-shell text-on-shell px-3.5 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-2 shrink-0 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative">
                <BotAvatar size="md" />
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-ok border-2 border-shell" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm leading-tight truncate">
                  {lang === 'hi' ? 'FlockLine असिस्टेंट' : 'FlockLine Assistant'}
                </div>
                <div className="text-[10px] text-peach/90 flex items-center gap-1">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-ok" />
                  <span>{lang === 'hi' ? 'ऑनलाइन · तुरंत मदद' : 'Online · Instant help'}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
                className="px-2 py-1 rounded-md bg-white/12 hover:bg-white/20 text-[10px] font-mono text-on-shell cursor-pointer"
              >
                {lang === 'en' ? 'हिंदी' : 'EN'}
              </button>
              <button
                type="button"
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  setState((s) => ({
                    ...s,
                    view: s.view.kind === 'history' ? { kind: 'home' } : { kind: 'history' },
                  }));
                }}
                title={lang === 'hi' ? 'चैट हिस्ट्री (24 घंटे)' : 'Chat history (24h)'}
                className="relative p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-on-shell cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                {chatHistory.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-peach text-[#3C2046] text-[8px] font-bold flex items-center justify-center">
                    {chatHistory.length > 9 ? '9+' : chatHistory.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={restart}
                title={lang === 'hi' ? 'नया चैट' : 'New chat'}
                className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-on-shell cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, open: false, docked: true }))}
                title={lang === 'hi' ? 'साइड में छुपाएँ' : 'Minimize to side'}
                className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-on-shell cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, open: false }))}
                aria-label="Close assistant"
                className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-on-shell cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mini Action Strip */}
          <div className="px-3.5 py-1.5 bg-surface border-b border-line/80 flex items-center justify-between gap-2 text-[11px] shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goBack}
                disabled={state.history.length === 0}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-muted hover:text-ink hover:bg-page disabled:opacity-35 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>{lang === 'hi' ? 'पीछे' : 'Back'}</span>
              </button>
              <button
                type="button"
                onClick={goHome}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-muted hover:text-ink hover:bg-page cursor-pointer"
              >
                <Home className="w-3 h-3" />
                <span>{lang === 'hi' ? 'मेनू' : 'Menu'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => openTicketWithContext(currentIssue)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-peach/50 hover:bg-peach/80 text-[#5B3212] font-semibold cursor-pointer transition-colors"
            >
              <Ticket className="w-3 h-3" />
              <span>{lang === 'hi' ? 'टिकट' : 'Ticket'}</span>
            </button>
          </div>

          {/* Conversational Chat Body */}
          <div ref={bodyRef} className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3.5 scroll-smooth">
            {clearedNotice && (
              <div className="rounded-xl border border-line bg-lilac/40 px-3 py-2 text-[11px] text-ink flex items-center justify-between gap-2">
                <span>
                  {lang === 'hi'
                    ? '30 सेकंड निष्क्रिय रहने पर चैट साफ़ हो गई (History में सहेजी गई)।'
                    : 'Chat cleared after 30s — saved in History.'}
                </span>
                <button
                  type="button"
                  onClick={() => setState((s) => ({ ...s, view: { kind: 'history' } }))}
                  className="font-semibold text-shell underline shrink-0 cursor-pointer"
                >
                  {lang === 'hi' ? 'देखें' : 'View'}
                </button>
              </div>
            )}

            {/* HISTORY VIEW (24h retention, auto-removed when ticket resolved/closed) */}
            {state.view.kind === 'history' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-ink">
                      {lang === 'hi' ? 'पिछली चैट्स (24 घंटे)' : 'Recent History (24h)'}
                    </div>
                    <div className="text-[10.5px] text-muted">
                      {lang === 'hi'
                        ? 'टिकट बंद होने या 24 घंटे बाद अपने आप हट जाती हैं।'
                        : 'Auto-removed after 24h or when your ticket closes.'}
                    </div>
                  </div>
                  {chatHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setChatHistory([]);
                        saveHistory([]);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-line text-[10px] text-muted hover:text-crit cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{lang === 'hi' ? 'साफ़' : 'Clear'}</span>
                    </button>
                  )}
                </div>

                {chatHistory.length === 0 ? (
                  <div className="rounded-xl border border-line bg-surface p-4 text-center text-xs text-muted">
                    {lang === 'hi'
                      ? 'अभी कोई सहेजी गई चैट नहीं है।'
                      : 'No saved chats yet.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {chatHistory.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-line bg-surface p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink truncate">
                            {item.title}
                          </span>
                          <span className="text-[10px] font-mono text-muted shrink-0">
                            {new Date(item.createdAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted space-y-0.5 max-h-20 overflow-hidden">
                          {item.lines.slice(-3).map((line, i) => (
                            <div key={i} className="truncate">• {line}</div>
                          ))}
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          {item.issueId && (
                            <button
                              type="button"
                              onClick={() =>
                                pushView(
                                  { kind: 'issue', issueId: item.issueId! },
                                  `Reopened from history: ${item.title}`,
                                )
                              }
                              className="text-[10.5px] font-semibold text-shell hover:underline cursor-pointer"
                            >
                              {lang === 'hi' ? 'दोबारा खोलें' : 'Open again'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setChatHistory((prev) => prev.filter((x) => x.id !== item.id))
                            }
                            className="text-[10.5px] text-muted hover:text-crit cursor-pointer"
                          >
                            {lang === 'hi' ? 'हटाएँ' : 'Remove'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* HOME: Greeting Bubble + Compact Mini-Menu Chips */}
            {state.view.kind === 'home' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <BotAvatar size="sm" />
                  <div className="bg-surface border border-line rounded-2xl rounded-tl-sm px-3.5 py-2.5 shadow-sm max-w-[85%] space-y-1">
                    <p className="text-[13px] font-medium text-ink leading-snug">
                      {lang === 'hi'
                        ? 'नमस्ते! मैं FlockLine असिस्टेंट हूँ।'
                        : 'Hi! I’m your FlockLine Assistant.'}
                    </p>
                    <p className="text-xs text-muted leading-relaxed">
                      {lang === 'hi'
                        ? 'अपनी समस्या नीचे लिखें या जल्दी से कोई विषय चुनें:'
                        : 'Ask me anything below, or pick a quick topic:'}
                    </p>
                  </div>
                </div>

                {diag && (
                  <div className="flex items-start gap-2">
                    <div className="w-7 shrink-0" />
                    <div className="bg-lilac/45 border border-shell/15 rounded-2xl px-3 py-2 text-[11px] text-ink max-w-[85%]">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-shell font-semibold block mb-0.5">
                        {lang === 'hi' ? 'लाइव चेक' : 'Live check'}
                      </span>
                      {lang === 'hi' ? diag.summaryHi : diag.summaryEn}
                    </div>
                  </div>
                )}

                {/* Compact Mini-Menu Quick Chips */}
                <div className="pl-9 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {visibleCategories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          pushView(
                            { kind: 'category', categoryId: cat.id },
                            `Category: ${cat.title.en}`,
                          )
                        }
                        className={`px-3 py-1.5 rounded-full border text-[11.5px] font-medium transition-all cursor-pointer ${
                          cat.urgent
                            ? 'border-crit/35 bg-crit-bg/70 text-crit hover:bg-crit-bg'
                            : cat.id === contextCat
                              ? 'border-shell bg-shell text-on-shell shadow-sm'
                              : 'border-line bg-surface text-ink hover:border-shell/40 hover:bg-peach/20'
                        }`}
                      >
                        {cat.urgent ? '⚠ ' : ''}
                        {cat.title[lang]}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowAllTopics((v) => !v)}
                      className="px-3 py-1.5 rounded-full border border-dashed border-line text-[11.5px] font-medium text-muted hover:text-ink hover:border-shell/40 cursor-pointer"
                    >
                      {showAllTopics
                        ? lang === 'hi'
                          ? 'कम दिखाएँ'
                          : 'Show less'
                        : lang === 'hi'
                          ? `+${orderedCategories.length - 6} और विषय`
                          : `+${orderedCategories.length - 6} more`}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* GREETING: Warm welcome bubble + quick chat options + Other */}
            {state.view.kind === 'greeting' && (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <div className="bg-shell text-on-shell rounded-2xl rounded-tr-sm px-3.5 py-2 text-xs font-medium max-w-[82%] shadow-sm">
                    {state.view.query}
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <BotAvatar size="sm" />
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="bg-surface border border-line rounded-2xl rounded-tl-sm px-3.5 py-3 shadow-sm space-y-1">
                      <p className="text-[13px] font-semibold text-ink">
                        {lang === 'hi'
                          ? `नमस्ते${user?.name ? ` ${user.name}` : ''}! FlockLine में आपका स्वागत है 👋`
                          : `Hey${user?.name ? ` ${user.name}` : ''}! Welcome to FlockLine 👋`}
                      </p>
                      <p className="text-xs text-muted leading-relaxed">
                        {lang === 'hi'
                          ? 'बताइए मैं आपकी क्या मदद करूँ? आप नीचे अपनी समस्या लिख सकते हैं, या जल्दी से कोई विकल्प चुन सकते हैं:'
                          : 'How can I help you today? Type your issue below, or pick a quick option:'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {orderedCategories.slice(0, 5).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() =>
                            pushView(
                              { kind: 'category', categoryId: cat.id },
                              `Category: ${cat.title.en}`,
                            )
                          }
                          className={`px-3 py-1.5 rounded-full border text-[11.5px] font-medium transition-all cursor-pointer ${
                            cat.urgent
                              ? 'border-crit/35 bg-crit-bg/70 text-crit hover:bg-crit-bg'
                              : cat.id === contextCat
                                ? 'border-shell bg-shell text-on-shell shadow-sm'
                                : 'border-line bg-surface text-ink hover:border-shell/40 hover:bg-peach/20'
                          }`}
                        >
                          {cat.urgent ? '⚠ ' : ''}
                          {cat.title[lang]}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={goHome}
                        className="px-3 py-1.5 rounded-full border border-line bg-page/70 text-[11.5px] font-medium text-ink hover:border-shell/40 cursor-pointer"
                      >
                        {lang === 'hi' ? 'सभी मेनू विकल्प' : 'Full Menu'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openTicketWithContext(undefined)}
                        className="px-3 py-1.5 rounded-full border border-dashed border-shell/45 text-[11.5px] font-medium text-shell hover:bg-lilac/30 cursor-pointer"
                      >
                        {lang === 'hi' ? 'अन्य — खुद लिखकर बताएँ' : 'Other — Describe myself'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* CATEGORY: Topic Issues as Clean Chat Reply */}
            {state.view.kind === 'category' && (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <div className="bg-shell text-on-shell rounded-2xl rounded-tr-sm px-3.5 py-2 text-xs font-medium max-w-[80%]">
                    {(() => {
                      const catId = state.view.categoryId;
                      return SUPPORT_CATEGORIES.find((c) => c.id === catId)?.title[lang];
                    })()}
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <BotAvatar size="sm" />
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="bg-surface border border-line rounded-2xl rounded-tl-sm px-3.5 py-2 text-xs text-muted shadow-sm">
                      {lang === 'hi' ? 'इनमें से कौन-सी समस्या है?' : 'Which issue matches yours?'}
                    </div>
                    <div className="space-y-1.5">
                      {getIssuesByCategory(state.view.categoryId).map((issue) => (
                        <button
                          key={issue.id}
                          type="button"
                          onClick={() =>
                            pushView({ kind: 'issue', issueId: issue.id }, `Issue: ${issue.title.en}`)
                          }
                          className="w-full text-left px-3 py-2.5 rounded-xl border border-line bg-surface hover:border-shell/40 hover:bg-peach/15 transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-ink">{issue.title[lang]}</div>
                          <div className="text-[11px] text-muted mt-0.5 line-clamp-2">
                            {issue.symptoms[lang]}
                          </div>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => openTicketWithContext()}
                        className="px-3 py-1.5 rounded-full border border-dashed border-shell/40 text-[11px] font-medium text-shell hover:bg-lilac/30 cursor-pointer"
                      >
                        {lang === 'hi' ? 'अन्य — टिकट दर्ज करें' : 'Something else — Raise ticket'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SEARCH: Conversational Bubble Reply */}
            {state.view.kind === 'search' && (() => {
              const sv = state.view;
              const candidates = sv.showNext ? sv.nextMatches : sv.results;
              return (
                <div className="space-y-3">
                  {/* User Bubble */}
                  <div className="flex justify-end">
                    <div className="bg-shell text-on-shell rounded-2xl rounded-tr-sm px-3.5 py-2 text-xs font-medium max-w-[82%] shadow-sm">
                      {sv.query}
                    </div>
                  </div>

                  {/* Bot Bubble */}
                  <div className="flex items-start gap-2">
                    <BotAvatar size="sm" />
                    <div className="space-y-2 flex-1 min-w-0">
                      {/* HIGH confidence single match confirmation */}
                      {!sv.showNext && sv.tier === 'high' && sv.primary && (
                        <div className="bg-surface border border-shell/30 rounded-2xl rounded-tl-sm p-3.5 shadow-sm space-y-2.5">
                          <div className="text-[11px] text-muted">
                            {lang === 'hi'
                              ? 'लगता है यह आपकी समस्या से मेल खाता है। क्या यही है?'
                              : 'I found the best match — is this your problem?'}
                          </div>
                          <div className="rounded-xl bg-page/70 border border-line/70 p-2.5">
                            <div className="text-xs font-semibold text-ink">
                              {sv.primary.title[lang]}
                            </div>
                            <div className="text-[11px] text-muted mt-0.5">
                              {sv.primary.symptoms[lang]}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                pushView(
                                  { kind: 'issue', issueId: sv.primary!.id, sourceQuery: sv.query },
                                  `Confirmed: ${sv.primary!.title.en}`,
                                )
                              }
                              className="flex-1 py-1.5 rounded-lg bg-primary text-on-shell text-xs font-semibold cursor-pointer"
                            >
                              {lang === 'hi' ? 'हाँ, हल दिखाएँ' : 'Yes, show steps'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (sv.nextMatches.length > 0) {
                                  setState((s) => ({
                                    ...s,
                                    view: sv.kind === 'search' ? { ...sv, showNext: true } : s.view,
                                  }));
                                } else {
                                  logUnmatched(sv.query, 'unsolved', sv.primary?.id);
                                  openTicketWithContext(undefined, sv.query, [sv.primary!.title.en]);
                                }
                              }}
                              className="flex-1 py-1.5 rounded-lg border border-line bg-surface text-xs font-medium text-ink hover:bg-page cursor-pointer"
                            >
                              {lang === 'hi' ? 'नहीं' : 'No, other'}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* MEDIUM / Next-best matches */}
                      {(sv.tier === 'medium' || sv.showNext) && candidates.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="bg-surface border border-line rounded-2xl rounded-tl-sm px-3.5 py-2 text-xs text-muted shadow-sm">
                            {sv.showNext
                              ? lang === 'hi'
                                ? 'ये अन्य संभावित उत्तर हो सकते हैं:'
                                : 'Here are the next best matches:'
                              : lang === 'hi'
                                ? 'इनमें से कौन-सा सबसे करीब है?'
                                : 'Which of these looks closest?'}
                          </div>
                          {candidates.map((issue) => (
                            <button
                              key={issue.id}
                              type="button"
                              onClick={() =>
                                pushView(
                                  { kind: 'issue', issueId: issue.id, sourceQuery: sv.query },
                                  `Opened: ${issue.title.en}`,
                                )
                              }
                              className="w-full text-left px-3 py-2.5 rounded-xl border border-line bg-surface hover:border-shell/40 hover:bg-peach/15 transition-colors cursor-pointer"
                            >
                              <div className="text-xs font-semibold text-ink">{issue.title[lang]}</div>
                              <div className="text-[11px] text-muted mt-0.5 line-clamp-2">
                                {issue.symptoms[lang]}
                              </div>
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              logUnmatched(sv.query, 'unsolved', sv.primary?.id);
                              openTicketWithContext(
                                undefined,
                                sv.query,
                                [...sv.results, ...sv.nextMatches].map((x) => x.title.en),
                              );
                            }}
                            className="px-3 py-1.5 rounded-full border border-dashed border-shell/40 text-[11px] font-medium text-shell hover:bg-lilac/30 cursor-pointer"
                          >
                            {lang === 'hi' ? 'कोई नहीं — टिकट दर्ज करें' : 'None of these — Raise ticket'}
                          </button>
                        </div>
                      )}

                      {/* LOW confidence / Out-of-scope */}
                      {(sv.tier === 'low' || (sv.showNext && candidates.length === 0)) && (
                        <div className="space-y-2.5">
                          <div className="bg-surface border border-line rounded-2xl rounded-tl-sm p-3 text-xs text-muted shadow-sm space-y-2">
                            <p>
                              {lang === 'hi'
                                ? 'इसका पक्का उत्तर नहीं मिला। कोई विषय चुनें या सीधे सपोर्ट टिकट खोलें।'
                                : "I couldn't find a confident match. Pick a quick topic or raise a ticket."}
                            </p>
                            <button
                              type="button"
                              onClick={() => openTicketWithContext(undefined, sv.query)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary text-on-shell text-xs font-medium cursor-pointer"
                            >
                              <Ticket className="w-3 h-3" />
                              <span>{lang === 'hi' ? 'टिकट दर्ज करें' : 'Raise a ticket'}</span>
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {orderedCategories.slice(0, 6).map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() =>
                                  pushView(
                                    { kind: 'category', categoryId: cat.id },
                                    `Category: ${cat.title.en}`,
                                  )
                                }
                                className="px-2.5 py-1 rounded-full border border-line bg-surface hover:bg-peach/20 text-[11px] text-ink cursor-pointer"
                              >
                                {cat.title[lang]}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Always show quick Menu + Other (describe myself) after any search */}
                      {(sv.tier === 'high' || sv.tier === 'medium') && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={goHome}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-line bg-surface hover:bg-page text-[11px] font-medium text-ink cursor-pointer"
                          >
                            <Home className="w-3 h-3 text-muted" />
                            <span>{lang === 'hi' ? 'मेनू' : 'Menu'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              logUnmatched(sv.query, 'unsolved', sv.primary?.id);
                              openTicketWithContext(
                                undefined,
                                sv.query,
                                [...sv.results, ...sv.nextMatches].map((x) => x.title.en),
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-dashed border-shell/40 bg-surface hover:bg-lilac/30 text-[11px] font-medium text-shell cursor-pointer"
                          >
                            <Ticket className="w-3 h-3" />
                            <span>{lang === 'hi' ? 'अन्य — खुद बताएँ' : 'Other — Describe myself'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* ISSUE: Solution Steps Bubble */}
            {state.view.kind === 'issue' && currentIssue && (
              <div className="space-y-3">
                {issueView?.sourceQuery && (
                  <div className="flex justify-end">
                    <div className="bg-shell text-on-shell rounded-2xl rounded-tr-sm px-3.5 py-2 text-xs font-medium max-w-[82%] shadow-sm">
                      {issueView.sourceQuery}
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-2">
                  <BotAvatar size="sm" />
                  <div className="space-y-2.5 flex-1 min-w-0">
                    {currentIssue.urgentSafety && (
                      <div className="rounded-2xl rounded-tl-sm border border-crit/30 bg-crit-bg p-3 text-xs text-crit space-y-2">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>{lang === 'hi' ? 'तुरंत सुरक्षा जाँच करें' : 'Immediate Safety Action'}</span>
                        </div>
                        <p className="leading-relaxed">{currentIssue.steps[0]?.[lang]}</p>
                        <button
                          type="button"
                          onClick={() => openTicketWithContext(currentIssue)}
                          className="px-3 py-1.5 rounded-full bg-crit text-white font-semibold cursor-pointer"
                        >
                          {lang === 'hi' ? 'तुरंत Urgent टिकट खोलें' : 'Open Urgent Ticket'}
                        </button>
                      </div>
                    )}

                    <div className="bg-surface border border-line rounded-2xl rounded-tl-sm p-3.5 shadow-sm space-y-2.5">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <h3 className="font-display font-semibold text-sm text-ink leading-snug">
                          {currentIssue.title[lang]}
                        </h3>
                        {currentIssue.comingSoon && (
                          <span className="px-1.5 py-0.5 rounded bg-peach text-[#5B3212] font-mono text-[9px] uppercase">
                            Coming soon
                          </span>
                        )}
                      </div>

                      {currentIssue.options.length > 0 && !currentOption && (
                        <div className="flex flex-wrap gap-1.5">
                          {currentIssue.options.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                pushView(
                                  {
                                    kind: 'issue',
                                    issueId: currentIssue.id,
                                    optionId: opt.id,
                                    sourceQuery: issueView?.sourceQuery,
                                  },
                                  `Option: ${opt.label.en}`,
                                )
                              }
                              className="px-3 py-1.5 rounded-full border border-line bg-page/60 hover:bg-peach/30 text-[11px] font-medium text-ink cursor-pointer"
                            >
                              {opt.label[lang]}
                            </button>
                          ))}
                        </div>
                      )}

                      <ol className="list-decimal list-inside space-y-1.5 text-xs text-body leading-relaxed">
                        {(currentOption ? currentOption.steps : currentIssue.steps).map((s, idx) => (
                          <li key={idx}>{s[lang]}</li>
                        ))}
                      </ol>

                      <div className="pt-2 border-t border-line/70 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-muted">
                          {lang === 'hi' ? 'हल हुआ?' : 'Did this help?'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              pushView({ kind: 'solved' }, `Resolved: ${currentIssue.title.en}`)
                            }
                            className="px-3 py-1 rounded-full bg-ok-bg text-ok border border-ok/20 text-[11px] font-semibold cursor-pointer"
                          >
                            {lang === 'hi' ? 'हाँ' : 'Yes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openTicketWithContext(currentIssue)}
                            className="px-3 py-1 rounded-full bg-primary text-on-shell text-[11px] font-semibold cursor-pointer"
                          >
                            {lang === 'hi' ? 'नहीं, टिकट' : 'No, ticket'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SOLVED */}
            {state.view.kind === 'solved' && (
              <div className="flex items-start gap-2 pt-2">
                <BotAvatar size="sm" />
                <div className="bg-surface border border-line rounded-2xl rounded-tl-sm p-4 shadow-sm space-y-2.5 max-w-[85%]">
                  <div className="flex items-center gap-2 text-ok font-semibold text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{lang === 'hi' ? 'बढ़िया! मदद करके खुशी हुई।' : 'Glad that helped!'}</span>
                  </div>
                  <p className="text-xs text-muted">
                    {lang === 'hi'
                      ? 'कोई और सवाल हो तो नीचे लिखें।'
                      : 'Feel free to ask anything else below.'}
                  </p>
                  <button
                    type="button"
                    onClick={goHome}
                    className="px-3 py-1 rounded-full border border-line text-[11px] font-medium text-ink hover:bg-page cursor-pointer"
                  >
                    {lang === 'hi' ? 'मेनू पर जाएँ' : 'Back to Menu'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sleek Pill Composer (safe-area aware, 16px on mobile to prevent iOS zoom) */}
          <form
            onSubmit={handleSearch}
            className="px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-line bg-surface flex items-center gap-2 shrink-0 min-w-0"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  lastActivityRef.current = Date.now();
                  setQuery(e.target.value);
                }}
                placeholder={
                  lang === 'hi'
                    ? 'अपना सवाल लिखें (EN / हिंदी / Hinglish)…'
                    : 'Ask anything (EN / हिंदी / Hinglish)…'
                }
                className="w-full pl-9 pr-3.5 py-2.5 rounded-full border border-line bg-page/60 text-sm sm:text-xs text-ink outline-none focus:outline-none focus-visible:outline-none focus:border-shell focus:ring-2 focus:ring-shell/15 transition-all"
              />
            </div>
            <button
              type="submit"
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-shell text-peach flex items-center justify-center shadow-sm hover:opacity-90 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
        </>
      )}
    </>
  );
}
