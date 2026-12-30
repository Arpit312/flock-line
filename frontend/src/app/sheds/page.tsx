'use client';

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Fan,
  Plus,
  Sliders,
  Thermometer,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import {
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
} from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function ShedsPage() {
  const { user, activeFarm } = useAuth();
  const { lang, t } = useI18n();
  const qc = useQueryClient();

  const [showAdd, setShowAdd] = useState(false);
  const [selectedShedId, setSelectedShedId] = useState<string | null>(null);
  const [cmdResult, setCmdResult] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    capacityBirds: '10000',
    ventilationType: 'tunnel' as 'tunnel' | 'natural' | 'mixed',
    birdType: 'broiler' as 'broiler' | 'layer',
  });
  const [thresholdForm, setThresholdForm] = useState({
    tempMaxC: '32',
    tempMinC: '18',
    humidityMaxPct: '75',
    ammoniaMaxPpm: '25',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'warn' | 'crit'; text: string } | null>(null);

  const shedsQuery = useQuery({
    queryKey: ['sheds', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ sheds: any[] }>(`/api/v1/farms/${activeFarm!.id}/sheds`),
  });

  const sheds = shedsQuery.data?.sheds ?? [];
  const activeShed = sheds.find((s) => s.id === selectedShedId) ?? sheds[0] ?? null;

  const readingsQuery = useQuery({
    queryKey: ['readings', activeFarm?.id, activeShed?.id],
    enabled: Boolean(activeFarm?.id && activeShed?.id),
    queryFn: () =>
      apiFetch<{ readings: any[] }>(`/api/v1/farms/${activeFarm!.id}/sheds/${activeShed!.id}/readings?hours=24`),
  });

  const handleAddShed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm) return;
    setBusy(true);
    setMsg(null);
    try {
      await apiFetch(`/api/v1/farms/${activeFarm.id}/sheds`, {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          capacityBirds: Number(form.capacityBirds),
          ventilationType: form.ventilationType,
          birdType: form.birdType,
        }),
      });
      setShowAdd(false);
      setForm({ name: '', capacityBirds: '10000', ventilationType: 'tunnel', birdType: 'broiler' });
      qc.invalidateQueries({ queryKey: ['sheds', activeFarm.id] });
      setMsg({ type: 'ok', text: lang === 'hi' ? 'शेड सफलतापूर्वक जोड़ा गया।' : 'Shed created.' });
    } catch (err: any) {
      setMsg({ type: 'crit', text: err?.message ?? 'Error creating shed' });
    } finally {
      setBusy(false);
    }
  };

  const handleOverride = async (actuator: 'fan' | 'fogger' | 'heater', targetState: 'on' | 'off' | 'auto') => {
    if (!activeFarm || !activeShed) return;
    setCmdResult(null);
    try {
      const res = await apiFetch<{ action: { deliveryStatus: string }; warning?: string }>(
        `/api/v1/farms/${activeFarm.id}/cmd/actuator`,
        {
          method: 'POST',
          body: JSON.stringify({
            shedId: activeShed.id,
            actuator,
            targetState,
            durationMinutes: 15,
            reason: `Manual dashboard command for ${actuator} -> ${targetState}`,
          }),
        },
      );
      setCmdResult(
        res.warning
          ? `Recorded (${res.action.deliveryStatus}): ${res.warning}`
          : `Command queued (${res.action.deliveryStatus}) for 15 minutes.`,
      );
    } catch (err: any) {
      setCmdResult(err?.message ?? 'Failed to issue command');
    }
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !activeShed) return;
    setBusy(true);
    try {
      await apiFetch(`/api/v1/farms/${activeFarm.id}/sheds/${activeShed.id}/thresholds`, {
        method: 'PUT',
        body: JSON.stringify({
          tempMaxC: Number(thresholdForm.tempMaxC),
          tempMinC: Number(thresholdForm.tempMinC),
          humidityMaxPct: Number(thresholdForm.humidityMaxPct),
          ammoniaMaxPpm: Number(thresholdForm.ammoniaMaxPpm),
        }),
      });
      qc.invalidateQueries({ queryKey: ['sheds', activeFarm.id] });
      setMsg({ type: 'ok', text: lang === 'hi' ? 'अलर्ट सीमाएँ अपडेट की गईं।' : 'Alert thresholds updated & audited.' });
    } catch (err: any) {
      setMsg({ type: 'crit', text: err?.message ?? 'Failed to update thresholds' });
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <AppShell breadcrumb="FlockLine / Sheds" title={t('navSheds')}>
        <EmptyState
          icon={Thermometer}
          title={lang === 'hi' ? 'लॉगिन आवश्यक है' : 'Sign in required'}
          description="Sign in to manage sheds, thresholds, and live climate streams."
          action={<Link to="/login"><PrimaryButton withArrow>{t('signIn')}</PrimaryButton></Link>}
        />
      </AppShell>
    );
  }

  const readings = (readingsQuery.data?.readings ?? []).map((r) => ({
    time: new Date(r.ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    tempC: r.tempC,
    humidityPct: r.humidityPct,
    ammoniaPpm: r.ammoniaPpm,
  }));

  return (
    <AppShell
      breadcrumb={`${activeFarm?.name ?? 'Farm'} / ${t('navSheds')}`}
      title={lang === 'hi' ? 'शेड और लाइव क्लाइमेट नियंत्रण' : 'Sheds & climate control'}
      controls={
        <PrimaryButton onClick={() => setShowAdd((v) => !v)}>
          <Plus className="w-4 h-4" />
          <span>{t('createShed')}</span>
        </PrimaryButton>
      }
    >
      {msg && (
        <div className="mb-4">
          <StatusChip status={msg.type === 'ok' ? 'ok' : msg.type === 'warn' ? 'warning' : 'critical'} label={msg.text} />
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleAddShed} className="mb-6 rounded-[16px] border border-line bg-page/50 p-5 grid sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-mono uppercase text-muted mb-1">Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Shed 2"
              className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono uppercase text-muted mb-1">Capacity *</label>
            <input
              required
              type="number"
              min={100}
              value={form.capacityBirds}
              onChange={(e) => setForm({ ...form, capacityBirds: e.target.value })}
              className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm text-ink tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono uppercase text-muted mb-1">Type</label>
            <select
              value={form.birdType}
              onChange={(e) => setForm({ ...form, birdType: e.target.value as 'broiler' | 'layer' })}
              className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm text-ink"
            >
              <option value="broiler">Broiler</option>
              <option value="layer">Layer</option>
            </select>
          </div>
          <PrimaryButton type="submit" disabled={busy}>{t('save')}</PrimaryButton>
        </form>
      )}

      {sheds.length === 0 ? (
        <EmptyState
          icon={Thermometer}
          title={lang === 'hi' ? 'कोई शेड नहीं मिला' : 'No sheds yet'}
          description="Add your first shed to start configuring climate alert limits and pairing Devices."
          action={<PrimaryButton onClick={() => setShowAdd(true)}>{t('createShed')}</PrimaryButton>}
        />
      ) : (
        <div className="space-y-6">
          {/* Shed Cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sheds.map((s) => {
              const online = s.live?.status === 'online';
              const active = activeShed?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedShedId(s.id)}
                  className={`text-left rounded-[16px] border p-4 transition-all cursor-pointer ${
                    active ? 'border-shell bg-peach/20 shadow-sm' : 'border-line bg-surface hover:bg-page/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-ink">{s.name}</h3>
                      <p className="text-xs text-muted capitalize">
                        {s.birdType} · {s.ventilationType} · {s.capacityBirds.toLocaleString('en-IN')} birds
                      </p>
                    </div>
                    <StatusChip
                      status={online ? 'ok' : 'stale'}
                      label={online ? t('online') : t('offline')}
                    />
                  </div>
                  <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 text-ink">
                      {online ? <Wifi className="w-3.5 h-3.5 text-ok" /> : <WifiOff className="w-3.5 h-3.5 text-muted" />}
                      {s.live?.reading?.tempC != null ? `${s.live.reading.tempC} °C` : 'No reading'}
                    </span>
                    <span className="text-muted">
                      RH: {s.live?.reading?.humidityPct != null ? `${s.live.reading.humidityPct}%` : '—'}
                    </span>
                    <span className="text-muted">
                      NH₃: {s.live?.reading?.ammoniaPpm != null ? `${s.live.reading.ammoniaPpm} ppm` : '—'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {activeShed && (
            <div className="grid lg:grid-cols-12 gap-5">
              {/* 24h Climate Chart */}
              <div className="lg:col-span-8 min-w-0 rounded-[16px] border border-line bg-surface p-4 sm:p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      24H TELEMETRY · {activeShed.name}
                    </div>
                    <h2 className="font-display text-lg font-semibold text-ink">
                      {lang === 'hi' ? 'तापमान और आर्द्रता ग्राफ' : 'Temperature & humidity trend'}
                    </h2>
                  </div>
                  <Link to="/devices" className="text-xs font-medium text-shell hover:underline">
                    Manage Devices →
                  </Link>
                </div>

                {readings.length === 0 ? (
                  <div className="h-[240px] rounded-[12px] bg-hatched flex flex-col items-center justify-center text-center px-4">
                    <WifiOff className="w-6 h-6 text-muted mb-2" />
                    <div className="text-sm font-medium text-ink">No telemetry readings in the last 24 hours</div>
                    <div className="text-xs text-muted mt-1">
                      Connect a real Device or run the dev simulator to stream readings.
                    </div>
                  </div>
                ) : (
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={readings}>
                        <CartesianGrid stroke="#EAE6E3" strokeDasharray="3 3" />
                        <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#6E6872' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#6E6872' }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="tempC" name="Temp (°C)" stroke="#3C2046" strokeWidth={2.2} dot={false} />
                        <Line type="monotone" dataKey="humidityPct" name="Humidity (%)" stroke="#FBAC73" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Manual Control Override & Thresholds */}
              <div className="lg:col-span-4 min-w-0 space-y-4">
                <div className="rounded-[16px] border border-line bg-surface p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink mb-2">
                    <Fan className="w-4 h-4 text-shell" />
                    <span>{lang === 'hi' ? 'मैनुअल कंट्रोल ओवरराइड' : 'Manual control override'}</span>
                  </div>
                  <p className="text-xs text-muted mb-3">
                    Safety rule (MASTER §16): physical manual switches always override cloud commands.
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <SecondaryButton onClick={() => handleOverride('fan', 'on')}>Fan ON</SecondaryButton>
                    <SecondaryButton onClick={() => handleOverride('fogger', 'on')}>Fogger ON</SecondaryButton>
                    <SecondaryButton onClick={() => handleOverride('heater', 'on')}>Heater ON</SecondaryButton>
                  </div>
                  {cmdResult && (
                    <div className="mt-3 p-2.5 rounded-[8px] bg-warn-bg/60 border border-warn/20 text-[11px] text-warn">
                      {cmdResult}
                    </div>
                  )}
                </div>

                <form onSubmit={handleSaveThresholds} className="rounded-[16px] border border-line bg-surface p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Sliders className="w-4 h-4 text-shell" />
                    <span>{lang === 'hi' ? 'अलर्ट सीमाएँ' : 'Alert thresholds'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-mono text-muted">MAX TEMP (°C)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={thresholdForm.tempMaxC}
                        onChange={(e) => setThresholdForm({ ...thresholdForm, tempMaxC: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-[8px] border border-line text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-muted">MIN TEMP (°C)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={thresholdForm.tempMinC}
                        onChange={(e) => setThresholdForm({ ...thresholdForm, tempMinC: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-[8px] border border-line text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-muted">MAX RH (%)</label>
                      <input
                        type="number"
                        value={thresholdForm.humidityMaxPct}
                        onChange={(e) => setThresholdForm({ ...thresholdForm, humidityMaxPct: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-[8px] border border-line text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-muted">MAX NH₃ (ppm)</label>
                      <input
                        type="number"
                        value={thresholdForm.ammoniaMaxPpm}
                        onChange={(e) => setThresholdForm({ ...thresholdForm, ammoniaMaxPpm: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-[8px] border border-line text-sm tabular-nums"
                      />
                    </div>
                  </div>
                  <PrimaryButton type="submit" disabled={busy} className="w-full">
                    {t('save')}
                  </PrimaryButton>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
