'use client';

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Layers, Plus, ShoppingBag, XCircle } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  EmptyState,
  KpiTile,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
} from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function BatchesPage() {
  const { user, activeFarm } = useAuth();
  const { lang, t } = useI18n();
  const qc = useQueryClient();

  const [showCreate, setShowCreate] = useState(false);
  const [saleBatchId, setSaleBatchId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'crit'; text: string } | null>(null);

  const [form, setForm] = useState({
    shedId: '',
    name: '',
    breed: 'Cobb 400',
    birdType: 'broiler' as 'broiler' | 'layer',
    placedCount: '10000',
    placementDate: new Date().toISOString().slice(0, 10),
    targetHarvestDay: '42',
  });

  const [saleForm, setSaleForm] = useState({
    saleDate: new Date().toISOString().slice(0, 10),
    birdsCount: '',
    totalLiveWeightKg: '',
    ratePerKg: '',
    buyerName: '',
  });

  const shedsQuery = useQuery({
    queryKey: ['sheds', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ sheds: any[] }>(`/api/v1/farms/${activeFarm!.id}/sheds`),
  });

  const batchesQuery = useQuery({
    queryKey: ['batches', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ batches: any[] }>(`/api/v1/farms/${activeFarm!.id}/batches`),
  });

  const sheds = shedsQuery.data?.sheds ?? [];
  const batches = batchesQuery.data?.batches ?? [];

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm) return;
    setMsg(null);
    try {
      await apiFetch(`/api/v1/farms/${activeFarm.id}/batches`, {
        method: 'POST',
        body: JSON.stringify({
          shedId: form.shedId || sheds[0]?.id,
          name: form.name,
          breed: form.breed,
          birdType: form.birdType,
          placedCount: Number(form.placedCount),
          placementDate: form.placementDate,
          targetHarvestDay: Number(form.targetHarvestDay),
        }),
      });
      setShowCreate(false);
      qc.invalidateQueries({ queryKey: ['batches', activeFarm.id] });
      qc.invalidateQueries({ queryKey: ['sheds', activeFarm.id] });
      setMsg({ type: 'ok', text: lang === 'hi' ? 'नया बैच सफलतापूर्वक शुरू किया गया।' : 'Batch placed successfully.' });
    } catch (err: any) {
      setMsg({ type: 'crit', text: err?.message ?? 'Error placing batch' });
    }
  };

  const handleSaleLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !saleBatchId) return;
    try {
      await apiFetch(`/api/v1/farms/${activeFarm.id}/batches/${saleBatchId}/sale-lots`, {
        method: 'POST',
        body: JSON.stringify({
          saleDate: saleForm.saleDate,
          birdsCount: Number(saleForm.birdsCount),
          totalLiveWeightGrams: Math.round(Number(saleForm.totalLiveWeightKg) * 1000),
          ratePaisePerKg: saleForm.ratePerKg ? Math.round(Number(saleForm.ratePerKg) * 100) : undefined,
          buyerName: saleForm.buyerName || undefined,
        }),
      });
      setSaleBatchId(null);
      setSaleForm({ saleDate: new Date().toISOString().slice(0, 10), birdsCount: '', totalLiveWeightKg: '', ratePerKg: '', buyerName: '' });
      qc.invalidateQueries({ queryKey: ['batches', activeFarm.id] });
      setMsg({ type: 'ok', text: 'Sale lot recorded & FCR recalculated.' });
    } catch (err: any) {
      setMsg({ type: 'crit', text: err?.message ?? 'Failed to record sale lot' });
    }
  };

  const handleCloseBatch = async (batchId: string) => {
    if (!activeFarm) return;
    try {
      await apiFetch(`/api/v1/farms/${activeFarm.id}/batches/${batchId}/close`, { method: 'POST' });
      qc.invalidateQueries({ queryKey: ['batches', activeFarm.id] });
      setMsg({ type: 'ok', text: 'Batch closed.' });
    } catch (err: any) {
      setMsg({ type: 'crit', text: err?.message ?? 'Error closing batch' });
    }
  };

  if (!user) {
    return (
      <AppShell breadcrumb="FlockLine / Batches" title={t('navBatches')}>
        <EmptyState
          icon={Layers}
          title="Sign in required"
          description="Sign in to track flock batches, FCR, EPEF, and partial sale lots."
          action={<Link to="/login"><PrimaryButton withArrow>{t('signIn')}</PrimaryButton></Link>}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      breadcrumb={`${activeFarm?.name ?? 'Farm'} / ${t('navBatches')}`}
      title={lang === 'hi' ? 'बैच, बिक्री लॉट और FCR विश्लेषण' : 'Batches & FCR analytics'}
      controls={
        <PrimaryButton onClick={() => setShowCreate((v) => !v)} disabled={sheds.length === 0}>
          <Plus className="w-4 h-4" />
          <span>{t('createBatch')}</span>
        </PrimaryButton>
      }
    >
      {msg && (
        <div className="mb-4">
          <StatusChip status={msg.type === 'ok' ? 'ok' : 'critical'} label={msg.text} />
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateBatch} className="mb-6 rounded-[16px] border border-line bg-page/50 p-5 grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-mono uppercase text-muted mb-1">Shed *</label>
            <select
              value={form.shedId || sheds[0]?.id || ''}
              onChange={(e) => setForm({ ...form, shedId: e.target.value })}
              className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm"
            >
              {sheds.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-mono uppercase text-muted mb-1">Batch name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Batch Dec-2026" className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-mono uppercase text-muted mb-1">Breed *</label>
            <input required value={form.breed} onChange={(e) => setForm({ ...form, breed: e.target.value })} className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-mono uppercase text-muted mb-1">Placed count *</label>
            <input required type="number" min={1} value={form.placedCount} onChange={(e) => setForm({ ...form, placedCount: e.target.value })} className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-[11px] font-mono uppercase text-muted mb-1">Placement date *</label>
            <input required type="date" value={form.placementDate} onChange={(e) => setForm({ ...form, placementDate: e.target.value })} className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm" />
          </div>
          <div className="flex items-end">
            <PrimaryButton type="submit" className="w-full">{t('save')}</PrimaryButton>
          </div>
        </form>
      )}

      {saleBatchId && (
        <form onSubmit={handleSaleLot} className="mb-6 rounded-[16px] border border-orange/40 bg-peach/25 p-5 grid sm:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Sale date</label>
            <input required type="date" value={saleForm.saleDate} onChange={(e) => setSaleForm({ ...saleForm, saleDate: e.target.value })} className="w-full px-2.5 py-2 rounded-[8px] border border-line bg-surface text-sm" />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Birds sold *</label>
            <input required type="number" min={1} value={saleForm.birdsCount} onChange={(e) => setSaleForm({ ...saleForm, birdsCount: e.target.value })} className="w-full px-2.5 py-2 rounded-[8px] border border-line bg-surface text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Total weight (kg) *</label>
            <input required type="number" step="0.1" min={1} value={saleForm.totalLiveWeightKg} onChange={(e) => setSaleForm({ ...saleForm, totalLiveWeightKg: e.target.value })} className="w-full px-2.5 py-2 rounded-[8px] border border-line bg-surface text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Rate (₹/kg)</label>
            <input type="number" step="0.5" value={saleForm.ratePerKg} onChange={(e) => setSaleForm({ ...saleForm, ratePerKg: e.target.value })} className="w-full px-2.5 py-2 rounded-[8px] border border-line bg-surface text-sm tabular-nums" />
          </div>
          <div className="flex gap-2">
            <PrimaryButton type="submit" className="flex-1">Save</PrimaryButton>
            <SecondaryButton onClick={() => setSaleBatchId(null)}>Cancel</SecondaryButton>
          </div>
        </form>
      )}

      {batches.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={lang === 'hi' ? 'कोई सक्रिय बैच नहीं है' : 'No batches placed yet'}
          description="Place your first flock batch to calculate live FCR, mortality %, livability %, and EPEF with transparent formulas."
          action={
            sheds.length === 0 ? (
              <Link to="/sheds"><PrimaryButton>Add a shed first</PrimaryButton></Link>
            ) : (
              <PrimaryButton onClick={() => setShowCreate(true)}>{t('createBatch')}</PrimaryButton>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {batches.map((b) => {
            const k = b.kpi;
            return (
              <div key={b.id} className="rounded-[18px] border border-line bg-surface p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="font-display text-xl font-semibold text-ink">{b.name}</h2>
                      <StatusChip
                        status={b.status === 'closed' ? 'info' : 'ok'}
                        label={`${b.status} · Day ${b.dayAge}`}
                      />
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      {b.shedName} · {b.breed} ({b.birdType}) · Placed {b.placedCount.toLocaleString('en-IN')} birds on {b.placementDate}
                    </p>
                  </div>
                  {b.status !== 'closed' && (
                    <div className="flex items-center gap-2">
                      <SecondaryButton onClick={() => setSaleBatchId(b.id)}>
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Add sale lot</span>
                      </SecondaryButton>
                      <SecondaryButton onClick={() => handleCloseBatch(b.id)}>
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Close</span>
                      </SecondaryButton>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <KpiTile
                    label="ALIVE BIRDS"
                    value={k?.aliveBirds?.toLocaleString('en-IN') ?? null}
                    target={`of ${b.placedCount.toLocaleString('en-IN')}`}
                    badge="measured"
                    formula="placed - dead - culled - sold"
                  />
                  <KpiTile
                    label="MORTALITY %"
                    value={k?.mortalityPct ?? null}
                    unit="%"
                    target={`${k?.mortalityCount ?? 0} dead · ${k?.cullCount ?? 0} cull`}
                    badge="measured"
                    formula="(dead + culled) / placed × 100"
                  />
                  <KpiTile
                    label="FCR"
                    value={k?.fcr?.value ?? null}
                    target={k?.fcr?.inputs?.totalFeedKg ? `${k.fcr.inputs.totalFeedKg} kg feed` : 'Log feed & weight'}
                    badge={k?.fcr?.kind ?? 'missing'}
                    formula={k?.fcr?.formula}
                    accent
                  />
                  <KpiTile
                    label="AVG WEIGHT"
                    value={k?.avgWeight?.grams ?? null}
                    unit="g"
                    target={k?.avgWeight?.lastSampleUniformityPct != null ? `Unif: ${k.avgWeight.lastSampleUniformityPct}%` : 'Add weight sample'}
                    badge={k?.avgWeight?.grams ? (k.avgWeight.source === 'measured_sample' ? 'measured' : 'estimated') : 'missing'}
                  />
                  <KpiTile
                    label="EPEF"
                    value={k?.epef?.value ?? null}
                    target="Higher is better"
                    badge={k?.epef?.value ? k.epef.kind : 'missing'}
                    formula={k?.epef?.formula}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
