import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Home,
  LifeBuoy,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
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
      loading?: boolean;
    };

interface PersistedBotState {
  open: boolean;
  view: BotView;
  history: BotView[];
  transcript: string[];
}

const STORAGE_KEY = 'flockline_support_bot_v1';

function loadBotState(): PersistedBotState {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedBotState;
      if (parsed && parsed.view && Array.isArray(parsed.transcript)) return parsed;
    }
  } catch {
    // ignore
  }
  return { open: false, view: { kind: 'home' }, history: [], transcript: [] };
}

export function SupportBot() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { lang, setLang } = useI18n();
  const { user, activeFarm } = useAuth();

  const [state, setState] = useState<PersistedBotState>(() => loadBotState());
  const [query, setQuery] = useState('');
  const [diag, setDiag] = useState<{ summaryEn: string; summaryHi: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const searchSeqRef = useRef(0);

  // Smoothly scroll bot panel to top on view change so replies are immediately visible
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [state.view.kind, state.open]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  // Escape key closes bot cleanly
  useEffect(() => {
    if (!state.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setState((s) => ({ ...s, open: false }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.open]);

  // Load real diagnostics for signed-in users (zero fake data)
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

  // Don't float over login form distraction on tiny screens unless opened
  const contextCat = getContextCategoryForPath(pathname);

  const pushView = (next: BotView, logLine: string) => {
    setState((s) => ({
      ...s,
      history: [...s.history.slice(-15), s.view],
      view: next,
      transcript: [...s.transcript.slice(-29), logLine],
    }));
  };

  const goBack = () => {
    setState((s) => {
      const prev = s.history[s.history.length - 1] ?? { kind: 'home' };
      return {
        ...s,
        history: s.history.slice(0, -1),
        view: prev,
      };
    });
  };

  const goHome = () => {
    setState((s) => ({ ...s, view: { kind: 'home' }, history: [] }));
  };

  const restart = () => {
    setQuery('');
    setState({ open: true, view: { kind: 'home' }, history: [], transcript: [] });
  };

  const openTicketWithContext = (issue?: SupportIssue, extraQuery?: string, candidateTitles?: string[]) => {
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

    // 1. Instant local hybrid match (< 1 ms) — zero lag, never blocks on network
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

    // 2. Background refinement from server (includes admin-approved phrases + real farm context)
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

  // Order categories with current-page context category right at the top (after urgent)
  const orderedCategories = [...SUPPORT_CATEGORIES].sort((a, b) => {
    if (a.urgent && !b.urgent) return -1;
    if (!a.urgent && b.urgent) return 1;
    if (a.id === contextCat) return -1;
    if (b.id === contextCat) return 1;
    return 0;
  });

  const issueView = state.view.kind === 'issue' ? state.view : null;
  const currentIssue = issueView ? getIssueById(issueView.issueId) : undefined;
  const currentOption =
    currentIssue && issueView?.optionId
      ? currentIssue.options.find((o) => o.id === issueView.optionId)
      : undefined;

  return (
    <>
      {/* Floating launcher button */}
      {!state.open && (
        <button
          type="button"
          onClick={() => setState((s) => ({ ...s, open: true }))}
          aria-label={lang === 'hi' ? 'सपोर्ट बॉट खोलें' : 'Open support assistant'}
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-shell text-on-shell shadow-xl border border-white/15 hover:opacity-95 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 text-peach" />
          <span className="text-xs font-semibold hidden sm:inline">
            {lang === 'hi' ? 'मदद' : 'Support'}
          </span>
        </button>
      )}

      {/* Drawer / Fullscreen Mobile Panel */}
      {state.open && (
        <div
          role="dialog"
          aria-label={lang === 'hi' ? 'FlockLine सपोर्ट बॉट' : 'FlockLine Support Bot'}
          className="fixed inset-0 sm:inset-auto sm:bottom-5 sm:right-5 sm:w-[400px] sm:h-[620px] sm:max-h-[calc(100vh-2.5rem)] z-50 bg-surface sm:rounded-[20px] border border-line shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-shell text-on-shell px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-peach text-ink flex items-center justify-center shrink-0">
                <LifeBuoy className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm leading-tight truncate">
                  {lang === 'hi' ? 'FlockLine सपोर्ट' : 'FlockLine Support'}
                </div>
                <div className="text-[10px] font-mono text-peach/90">
                  {lang === 'hi' ? 'तुरंत गाइड · कोई AI नहीं' : 'Guided Help · No Password Asked'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
                className="px-2 py-1 rounded bg-white/15 text-[10px] font-mono text-on-shell cursor-pointer"
              >
                {lang === 'en' ? 'हिंदी' : 'EN'}
              </button>
              <button
                type="button"
                onClick={restart}
                title="Restart"
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-on-shell cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setState((s) => ({ ...s, open: false }))}
                aria-label="Close support bot"
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-on-shell cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Nav Bar inside bot */}
          <div className="px-3 py-2 bg-page/60 border-b border-line flex items-center justify-between gap-2 text-[11px] shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goBack}
                disabled={state.history.length === 0}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-line bg-surface text-ink disabled:opacity-40 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>{lang === 'hi' ? 'पीछे' : 'Back'}</span>
              </button>
              <button
                type="button"
                onClick={goHome}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-line bg-surface text-ink cursor-pointer"
              >
                <Home className="w-3 h-3" />
                <span>{lang === 'hi' ? 'मेनू' : 'Menu'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => openTicketWithContext(currentIssue)}
              className="px-2 py-1 rounded bg-peach text-[#5B3212] font-semibold cursor-pointer"
            >
              {lang === 'hi' ? 'टिकट दर्ज करें' : 'Raise ticket'}
            </button>
          </div>

          {/* Body */}
          <div ref={bodyRef} className="flex-1 overflow-y-auto p-4 space-y-3 scroll-smooth">
            {/* Live diagnostics banner for signed-in users */}
            {diag && state.view.kind === 'home' && (
              <div className="rounded-[12px] border border-line bg-lilac/40 p-3 text-xs text-ink">
                <div className="font-mono text-[10px] uppercase tracking-wider text-shell font-semibold mb-0.5">
                  {lang === 'hi' ? 'आपकी लाइव स्थिति' : 'Your account check'}
                </div>
                {lang === 'hi' ? diag.summaryHi : diag.summaryEn}
              </div>
            )}

            {state.view.kind === 'home' && (
              <div className="space-y-3">
                <p className="text-sm font-medium text-ink">
                  {lang === 'hi' ? 'आपको कहाँ समस्या आ रही है?' : 'Where are you facing a problem?'}
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {orderedCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        pushView({ kind: 'category', categoryId: cat.id }, `Category: ${cat.title.en}`)
                      }
                      className={`text-left px-3 py-2.5 rounded-[10px] border text-xs transition-colors cursor-pointer ${
                        cat.urgent
                          ? 'border-crit/30 bg-crit-bg/50 text-crit hover:bg-crit-bg font-semibold'
                          : cat.id === contextCat
                            ? 'border-shell/40 bg-peach/35 text-ink font-medium'
                            : 'border-line bg-surface text-ink hover:bg-page/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>{cat.title[lang]}</span>
                        {cat.id === contextCat && (
                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-shell text-on-shell">
                            {lang === 'hi' ? 'यह पेज' : 'This page'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted font-normal mt-0.5">{cat.description[lang]}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {state.view.kind === 'category' && (
              <div className="space-y-2">
                <div className="text-xs font-mono uppercase tracking-wider text-muted">
                  {(() => {
                    const catId = state.view.categoryId;
                    return SUPPORT_CATEGORIES.find((c) => c.id === catId)?.title[lang];
                  })()}
                </div>
                {getIssuesByCategory(state.view.categoryId).map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => pushView({ kind: 'issue', issueId: issue.id }, `Issue: ${issue.title.en}`)}
                    className="w-full text-left px-3 py-3 rounded-[10px] border border-line bg-surface hover:bg-page/60 cursor-pointer"
                  >
                    <div className="text-sm font-medium text-ink">{issue.title[lang]}</div>
                    <div className="text-xs text-muted mt-0.5">{issue.symptoms[lang]}</div>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => openTicketWithContext()}
                  className="w-full px-3 py-2.5 rounded-[10px] border border-dashed border-shell/40 text-xs font-medium text-shell hover:bg-lilac/30 cursor-pointer"
                >
                  {lang === 'hi' ? 'अन्य समस्या — टिकट दर्ज करें' : 'Other problem — Raise a ticket'}
                </button>
              </div>
            )}

            {state.view.kind === 'search' && (() => {
              const sv = state.view;
              const candidates = sv.showNext ? sv.nextMatches : sv.results;
              return (
                <div className="space-y-2.5">
                  <div className="text-xs text-muted">
                    {lang === 'hi' ? `"${sv.query}" के लिए सुझाव:` : `Suggestions for "${sv.query}":`}
                  </div>

                  {/* HIGH confidence single match confirmation ("Is this your problem?") */}
                  {!sv.showNext && sv.tier === 'high' && sv.primary && (
                    <div className="rounded-[12px] border border-shell/35 bg-peach/20 p-3.5 space-y-2.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-shell font-semibold">
                        {lang === 'hi' ? 'क्या यह आपकी समस्या है?' : 'Is this your problem?'}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink">{sv.primary.title[lang]}</div>
                        <div className="text-xs text-muted mt-0.5">{sv.primary.symptoms[lang]}</div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            pushView(
                              { kind: 'issue', issueId: sv.primary!.id, sourceQuery: sv.query },
                              `Confirmed: ${sv.primary!.title.en}`,
                            )
                          }
                          className="py-2 rounded-[9px] bg-primary text-on-shell text-xs font-semibold cursor-pointer"
                        >
                          {lang === 'hi' ? 'हाँ, यही है' : 'Yes, open steps'}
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
                          className="py-2 rounded-[9px] border border-line bg-surface text-xs font-medium text-ink cursor-pointer"
                        >
                          {lang === 'hi' ? 'नहीं, कुछ और' : 'No, show others'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* MEDIUM / Next-best matches */}
                  {(sv.tier === 'medium' || sv.showNext) && candidates.length > 0 && (
                    <div className="space-y-2">
                      {sv.showNext && (
                        <div className="text-[11px] font-medium text-muted">
                          {lang === 'hi' ? 'अन्य संभावित समस्याएँ:' : 'Next best matches:'}
                        </div>
                      )}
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
                          className="w-full text-left px-3 py-3 rounded-[10px] border border-line bg-surface hover:bg-page/60 cursor-pointer"
                        >
                          <div className="text-sm font-medium text-ink">{issue.title[lang]}</div>
                          <div className="text-xs text-muted mt-0.5">{issue.symptoms[lang]}</div>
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
                        className="w-full px-3 py-2.5 rounded-[10px] border border-dashed border-shell/40 text-xs font-medium text-shell hover:bg-lilac/30 cursor-pointer"
                      >
                        {lang === 'hi'
                          ? 'इनमें से कोई नहीं — टिकट दर्ज करें'
                          : 'None of these — Raise a ticket'}
                      </button>
                    </div>
                  )}

                  {/* LOW confidence / Out-of-scope fallback: categories + Raise ticket */}
                  {(sv.tier === 'low' || (sv.showNext && candidates.length === 0)) && (
                    <div className="space-y-3">
                      <div className="rounded-[12px] border border-line bg-page/50 p-3.5 text-xs text-muted space-y-2">
                        <p>
                          {lang === 'hi'
                            ? 'इसका सीधा उत्तर नहीं मिला। नीचे से श्रेणी चुनें या टिकट दर्ज करें।'
                            : 'We could not find a confident match. Pick a category below or raise a ticket.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => openTicketWithContext(undefined, sv.query)}
                          className="px-3 py-1.5 rounded bg-primary text-on-shell text-xs font-medium cursor-pointer"
                        >
                          {lang === 'hi' ? 'टिकट दर्ज करें' : 'Raise a ticket'}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {orderedCategories.slice(0, 6).map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() =>
                              pushView({ kind: 'category', categoryId: cat.id }, `Category: ${cat.title.en}`)
                            }
                            className="text-left px-3 py-2 rounded-[9px] border border-line bg-surface hover:bg-page/60 text-xs text-ink cursor-pointer"
                          >
                            {cat.title[lang]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {state.view.kind === 'issue' && currentIssue && (
              <div className="space-y-3">
                {currentIssue.urgentSafety && (
                  <div className="rounded-[12px] border border-crit/30 bg-crit-bg p-3 text-xs text-crit space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{lang === 'hi' ? 'तुरंत सुरक्षा जाँच करें' : 'Immediate Safety Action'}</span>
                    </div>
                    <p>{currentIssue.steps[0]?.[lang]}</p>
                    <button
                      type="button"
                      onClick={() => openTicketWithContext(currentIssue)}
                      className="px-3 py-1.5 rounded bg-crit text-white font-semibold cursor-pointer"
                    >
                      {lang === 'hi' ? 'तुरंत Urgent टिकट खोलें' : 'Open Urgent Ticket Now'}
                    </button>
                  </div>
                )}

                <h3 className="font-display font-semibold text-base text-ink">{currentIssue.title[lang]}</h3>
                {currentIssue.comingSoon && (
                  <span className="inline-block px-2 py-0.5 rounded bg-peach text-[#5B3212] font-mono text-[10px] uppercase">
                    Hardware Coming Soon
                  </span>
                )}

                {currentIssue.options.length > 0 && !currentOption && (
                  <div className="space-y-1.5">
                    <div className="text-xs text-muted">
                      {lang === 'hi' ? 'कृपया अपनी स्थिति चुनें:' : 'Select what best matches:'}
                    </div>
                    {currentIssue.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          pushView(
                            { kind: 'issue', issueId: currentIssue.id, optionId: opt.id },
                            `Option: ${opt.label.en}`,
                          )
                        }
                        className="w-full text-left px-3 py-2.5 rounded-[10px] border border-line bg-page/50 hover:bg-peach/30 text-xs font-medium text-ink cursor-pointer"
                      >
                        {opt.label[lang]}
                      </button>
                    ))}
                  </div>
                )}

                <ol className="list-decimal list-inside space-y-1.5 text-xs text-body leading-relaxed bg-page/40 rounded-[12px] p-3 border border-line">
                  {(currentOption ? currentOption.steps : currentIssue.steps).map((s, idx) => (
                    <li key={idx}>{s[lang]}</li>
                  ))}
                </ol>

                <div className="pt-2 border-t border-line space-y-2">
                  <div className="text-xs font-medium text-ink">
                    {lang === 'hi' ? 'क्या आपकी समस्या हल हो गई?' : 'Did this solve your problem?'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => pushView({ kind: 'solved' }, `Resolved: ${currentIssue.title.en}`)}
                      className="py-2 rounded-[9px] bg-ok-bg text-ok border border-ok/20 text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'hi' ? 'हाँ, हल हो गई' : 'Yes, solved'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openTicketWithContext(currentIssue)}
                      className="py-2 rounded-[9px] bg-primary text-on-shell text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'hi' ? 'नहीं, टिकट खोलें' : 'No, raise ticket'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {state.view.kind === 'solved' && (
              <div className="text-center py-8 space-y-3">
                <CheckCircle2 className="w-10 h-10 text-ok mx-auto" />
                <div className="font-display font-semibold text-base text-ink">
                  {lang === 'hi' ? 'खुशी हुई कि मदद हो गई!' : 'Glad we could help!'}
                </div>
                <p className="text-xs text-muted">
                  {lang === 'hi'
                    ? 'कोई और समस्या हो तो नीचे लिखें या मेनू पर वापस जाएँ।'
                    : 'Type another question below or return to the main menu.'}
                </p>
                <button
                  type="button"
                  onClick={goHome}
                  className="px-4 py-2 rounded-[9px] border border-line text-xs font-medium text-ink cursor-pointer"
                >
                  {lang === 'hi' ? 'मुख्य मेनू' : 'Back to Menu'}
                </button>
              </div>
            )}
          </div>

          {/* Search input (sticky bottom — keyboard safe) */}
          <form onSubmit={handleSearch} className="p-3 border-t border-line bg-surface flex items-center gap-2 shrink-0">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'hi' ? 'समस्या लिखें (e.g. login nahi ho raha)' : 'Type issue (EN / हिंदी / Hinglish)…'}
                className="w-full pl-8 pr-3 py-2 rounded-[9px] border border-line bg-page/50 text-xs text-ink outline-none focus:border-shell"
              />
            </div>
            <button
              type="submit"
              aria-label="Search help"
              className="p-2 rounded-[9px] bg-primary text-on-shell cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
