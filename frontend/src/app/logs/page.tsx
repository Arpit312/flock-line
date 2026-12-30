'use client';

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardEdit, Minus, Plus, Scale } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EmptyState, PrimaryButton, StatusChip } from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

const LOG_TYPES = [
  { key: 'mortality', en: 'Mortality', hi: 'मृत्यु', unit: 'birds' },
  { key: 'cull', en: 'Cull', hi: 'छँटाई', unit: 'birds' },
  { key: 'feed_manual', en: 'Feed (kg)', hi: 'दाना (kg)', unit: 'grams' },
  { key: 'water_manual', en: 'Water (L)', hi: 'पानी (L)', unit: 'liters' },
  { key: 'egg_collection', en: 'Eggs', hi: 'अंडे', unit: 'eggs' },
  { key: 'expense', en: 'Expense (₹)', hi: 'खर्च (₹)', unit: 'paise' },
] as const;

export default function LogsPage() {
  const { user, activeFarm } = useAuth();
  const { lang, t } = useI18n();
  const qc = useQueryClient();

  const [tab, setTab] = useState<'daily' | 'weight'>('daily');
  const [logType, setLogType] = useState<(typeof LOG_TYPES)[number]['key']>('mortality');
  const [batchId, setBatchId] = useState('');
  const [localDate, setLocalDate] = useState(new Date().toISOString().slice(0, 10));
  const [valueNum, setValueNum] = useState(1);
  const [causeTag, setCauseTag] = useState('');
  const [note, setNote] = useState('');

  // Weight sample state
  const [sampleCount, setSampleCount] = useState('25');
  const [totalWeightKg, setTotalWeightKg] = useState('');
  const [individualStr, setIndividualStr] = useState('');

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'crit'; text: string } | null>(null);

  const batchesQuery = useQuery({
    queryKey: ['batches', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ batches: any[] }>(`/api/v1/farms/${activeFarm!.id}/batches`),
  });

  const logsQuery = useQuery({
    queryKey: ['logs', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ logs: any[] }>(`/api/v1/farms/${activeFarm!.id}/logs`),
  });

  const weightsQuery = useQuery({
    queryKey: ['weight-samples', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ samples: any[] }>(`/api/v1/farms/${activeFarm!.id}/weight-samples`),
  });

  const batches = (batchesQuery.data?.batches ?? []).filter((b) => b.status !== 'closed');
  const activeBatch = batches.find((b) => b.id === batchId) ?? batches[0] ?? null;
  const activeType = LOG_TYPES.find((l) => l.key === logType)!;

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !activeBatch) return;
    setBusy(true);
    setMsg(null);
    const valueInt =
      activeType.unit === 'grams'
        ? Math.round(valueNum * 1000)
        : activeType.unit === 'paise'
          ? Math.round(valueNum * 100)
          : Math.round(valueNum);
    try {
      const entryId = `web_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await apiFetch(`/api/v1/farms/${activeFarm.id}/logs`, {
        method: 'POST',
        body: JSON.stringify({
          entryId,
          batchId: activeBatch.id,
          shedId: activeBatch.shedId,
          localDate,
          type: logType,
          valueInt,
          unit: activeType.unit,
          causeTag: causeTag || undefined,
          note: note || undefined,
        }),
      });
      setNote('');
      setCauseTag('');
      qc.invalidateQueries({ queryKey: ['logs', activeFarm.id] });
      qc.invalidateQueries({ queryKey: ['batches', activeFarm.id] });
      setMsg({ type: 'ok', text: lang === 'hi' ? 'लॉग सुरक्षित दर्ज हो गया।' : 'Entry saved & KPIs updated.' });
    } catch (err: any) {
      setMsg({ type: 'crit', text: err?.message ?? 'Failed to save log' });
    } finally {
      setBusy(false);
    }
  };

  const handleWeightSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !activeBatch) return;
    setBusy(true);
    setMsg(null);
    try {
      const parsedIndiv = individualStr
        .split(/[\s,]+/)
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n >= 10);

      await apiFetch(`/api/v1/farms/${activeFarm.id}/weight-samples`, {
        method: 'POST',
        body: JSON.stringify({
          batchId: activeBatch.id,
          shedId: activeBatch.shedId,
          localDate,
          dayAge: activeBatch.dayAge || 1,
          sampleCount: parsedIndiv.length > 0 ? parsedIndiv.length : Number(sampleCount),
          totalWeightGrams: totalWeightKg ? Math.round(Number(totalWeightKg) * 1000) : undefined,
          individualWeightsGrams: parsedIndiv.length > 0 ? parsedIndiv : undefined,
        }),
      });
      setTotalWeightKg('');
      setIndividualStr('');
      qc.invalidateQueries({ queryKey: ['weight-samples', activeFarm.id] });
      qc.invalidateQueries({ queryKey: ['batches', activeFarm.id] });
      setMsg({ type: 'ok', text: 'Weight sample saved & uniformity calculated.' });
    } catch (err: any) {
      setMsg({ type: 'crit', text: err?.message ?? 'Failed to save weight sample' });
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <AppShell breadcrumb="FlockLine / Logs" title={t('navLogs')}>
        <EmptyState
          icon={ClipboardEdit}
          title="Sign in required"
          description="Sign in to log daily mortality, feed, water, eggs, and weight samples."
          action={<Link to="/login"><PrimaryButton withArrow>{t('signIn')}</PrimaryButton></Link>}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      breadcrumb={`${activeFarm?.name ?? 'Farm'} / ${t('navLogs')}`}
      title={lang === 'hi' ? 'दैनिक लॉग और वज़न सैंपल' : 'Daily log & weight samples'}
      controls={
        <div className="inline-flex rounded-[9px] border border-line bg-page p-1">
          <button
            type="button"
            onClick={() => setTab('daily')}
            className={`px-3 py-1.5 rounded-[7px] text-xs font-medium cursor-pointer ${
              tab === 'daily' ? 'bg-surface text-ink shadow-xs' : 'text-muted'
            }`}
          >
            {lang === 'hi' ? 'दैनिक लॉग' : 'Daily entry'}
          </button>
          <button
            type="button"
            onClick={() => setTab('weight')}
            className={`px-3 py-1.5 rounded-[7px] text-xs font-medium cursor-pointer ${
              tab === 'weight' ? 'bg-surface text-ink shadow-xs' : 'text-muted'
            }`}
          >
            {lang === 'hi' ? 'वज़न सैंपल' : 'Weight sample'}
          </button>
        </div>
      }
    >
      {msg && (
        <div className="mb-4">
          <StatusChip status={msg.type === 'ok' ? 'ok' : 'critical'} label={msg.text} />
        </div>
      )}

      {batches.length === 0 ? (
        <EmptyState
          icon={ClipboardEdit}
          title="No active batch to log against"
          description="Place an active batch first before recording daily mortality, feed, or weight samples."
          action={<Link to="/batches"><PrimaryButton>{t('createBatch')}</PrimaryButton></Link>}
        />
      ) : tab === 'daily' ? (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Quick Big-Stepper Entry Card (≥48dp touch targets for farmers) */}
          <form onSubmit={handleLogSubmit} className="lg:col-span-5 min-w-0 rounded-[18px] border border-line bg-surface p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted mb-1">Batch</label>
                <select
                  value={activeBatch?.id ?? ''}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-[9px] border border-line bg-surface text-sm"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted mb-1">Date</label>
                <input
                  type="date"
                  value={localDate}
                  onChange={(e) => setLocalDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-[9px] border border-line bg-surface text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {LOG_TYPES.map((lt) => (
                <button
                  key={lt.key}
                  type="button"
                  onClick={() => setLogType(lt.key)}
                  className={`py-2.5 px-2 rounded-[10px] border text-xs font-medium transition-colors cursor-pointer ${
                    logType === lt.key
                      ? 'bg-peach border-orange/60 text-ink font-semibold'
                      : 'bg-page/50 border-line text-muted hover:text-ink'
                  }`}
                >
                  {lang === 'hi' ? lt.hi : lt.en}
                </button>
              ))}
            </div>

            {/* Large Farmer-friendly Stepper (≥48dp) */}
            <div className="flex items-center justify-between gap-3 py-3 px-4 rounded-[14px] bg-page/60 border border-line">
              <button
                type="button"
                onClick={() => setValueNum((v) => Math.max(0, v - (logType === 'feed_manual' ? 5 : 1)))}
                className="w-12 h-12 rounded-[12px] bg-surface border border-line flex items-center justify-center text-ink hover:bg-lilac/40 active:scale-95 cursor-pointer"
                aria-label="Decrease"
              >
                <Minus className="w-5 h-5" />
              </button>
              <div className="text-center">
                <input
                  type="number"
                  min={0}
                  step={logType === 'feed_manual' || logType === 'expense' ? '0.5' : '1'}
                  value={valueNum}
                  onChange={(e) => setValueNum(Math.max(0, Number(e.target.value)))}
                  className="w-28 text-center font-display text-3xl font-semibold text-ink bg-transparent outline-none tabular-nums"
                />
                <div className="text-[11px] font-mono text-muted uppercase">{lang === 'hi' ? activeType.hi : activeType.en}</div>
              </div>
              <button
                type="button"
                onClick={() => setValueNum((v) => v + (logType === 'feed_manual' ? 5 : 1))}
                className="w-12 h-12 rounded-[12px] bg-primary text-on-shell flex items-center justify-center hover:opacity-95 active:scale-95 cursor-pointer"
                aria-label="Increase"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            <input
              placeholder={lang === 'hi' ? 'कारण / नोट (वैकल्पिक)' : 'Cause tag or note (optional)'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm"
            />

            <PrimaryButton type="submit" disabled={busy} className="w-full py-3.5 text-base">
              {busy ? t('loading') : t('save')}
            </PrimaryButton>
          </form>

          {/* Recent Append-only Ledger */}
          <div className="lg:col-span-7 min-w-0 rounded-[18px] border border-line bg-surface p-4 sm:p-5">
            <h2 className="font-display text-lg font-semibold text-ink mb-3">
              {lang === 'hi' ? 'हाल के लॉग (ऑफ़लाइन-सेफ़ लेजर)' : 'Recent log ledger'}
            </h2>
            {(logsQuery.data?.logs ?? []).length === 0 ? (
              <div className="py-10 text-center text-sm text-muted">No entries logged yet.</div>
            ) : (
              <div className="divide-y divide-line">
                {(logsQuery.data?.logs ?? []).map((l) => (
                  <div key={l.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <div className="font-medium text-ink capitalize">{l.type.replace('_', ' ')}</div>
                      <div className="text-xs text-muted font-mono">
                        {l.localDate} {l.note ? `· ${l.note}` : ''}
                      </div>
                    </div>
                    <div className="font-mono font-semibold text-ink tabular-nums">
                      {l.unit === 'grams'
                        ? `${(l.valueInt / 1000).toFixed(1)} kg`
                        : l.unit === 'paise'
                          ? `₹${(l.valueInt / 100).toLocaleString('en-IN')}`
                          : `${l.valueInt} ${l.unit}`}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <form onSubmit={handleWeightSubmit} className="lg:col-span-5 min-w-0 rounded-[18px] border border-line bg-surface p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
              <Scale className="w-5 h-5 text-shell" />
              <span>{lang === 'hi' ? 'नया वज़न सैंपल' : 'Record weight sample'}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted mb-1">Sample count</label>
                <input type="number" min={1} value={sampleCount} onChange={(e) => setSampleCount(e.target.value)} className="w-full px-3 py-2 rounded-[9px] border border-line text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted mb-1">Total weight (kg)</label>
                <input type="number" step="0.01" value={totalWeightKg} onChange={(e) => setTotalWeightKg(e.target.value)} placeholder="e.g. 42.5" className="w-full px-3 py-2 rounded-[9px] border border-line text-sm tabular-nums" />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-muted mb-1">
                Individual bird weights in grams (optional — computes ±10% Uniformity & CV%)
              </label>
              <textarea
                rows={3}
                value={individualStr}
                onChange={(e) => setIndividualStr(e.target.value)}
                placeholder="e.g. 1680, 1710, 1650, 1740, 1690"
                className="w-full px-3 py-2 rounded-[9px] border border-line text-sm font-mono"
              />
            </div>
            <PrimaryButton type="submit" disabled={busy} className="w-full">Save weight sample</PrimaryButton>
          </form>

          <div className="lg:col-span-7 min-w-0 rounded-[18px] border border-line bg-surface p-4 sm:p-5">
            <h2 className="font-display text-lg font-semibold text-ink mb-3">Saved weight samples</h2>
            {(weightsQuery.data?.samples ?? []).length === 0 ? (
              <div className="py-10 text-center text-sm text-muted">No weight samples recorded yet.</div>
            ) : (
              <div className="divide-y divide-line">
                {(weightsQuery.data?.samples ?? []).map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <div className="font-medium text-ink">Day {s.dayAge} · {s.sampleCount} birds</div>
                      <div className="text-xs text-muted font-mono">{s.localDate}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="font-semibold text-ink">{s.avgWeightGrams} g avg</div>
                      {s.uniformityPct != null && (
                        <div className="text-[11px] text-ok">Unif {s.uniformityPct}% · CV {s.cvPct}%</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
