'use client';

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Cpu,
  Plus,
  RefreshCw,
  Thermometer,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  EmptyState,
  EyebrowChip,
  KpiTile,
  PrimaryButton,
  SecondaryButton,
  SkeletonBlock,
  StatusChip,
} from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

const HOURS = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];

export default function DashboardPage() {
  const { user, activeFarm, loading, socket, socketConnected } = useAuth();
  const { lang, t } = useI18n();
  const qc = useQueryClient();
  const [selectedHourIdx, setSelectedHourIdx] = useState(4); // 14:00 focus band
  const [highlightedShedId, setHighlightedShedId] = useState<string | null>(null);

  const shedsQuery = useQuery({
    queryKey: ['sheds', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ sheds: any[] }>(`/api/v1/farms/${activeFarm!.id}/sheds`),
  });

  const alertsQuery = useQuery({
    queryKey: ['alerts', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ alerts: any[] }>(`/api/v1/farms/${activeFarm!.id}/alerts`),
  });

  const batchesQuery = useQuery({
    queryKey: ['batches', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ batches: any[] }>(`/api/v1/farms/${activeFarm!.id}/batches`),
  });

  useEffect(() => {
    if (!socket || !activeFarm?.id) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onLive = (payload?: { shedId?: string }) => {
      if (payload?.shedId) {
        setHighlightedShedId(payload.shedId);
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => setHighlightedShedId(null), 600);
      }
      qc.invalidateQueries({ queryKey: ['sheds', activeFarm.id] });
    };
    const onAlert = () => qc.invalidateQueries({ queryKey: ['alerts', activeFarm.id] });
    socket.on('shed:live', onLive);
    socket.on('alert:new', onAlert);
    socket.on('alert:update', onAlert);
    return () => {
      if (timer) clearTimeout(timer);
      socket.off('shed:live', onLive);
      socket.off('alert:new', onAlert);
      socket.off('alert:update', onAlert);
    };
  }, [socket, activeFarm?.id, qc]);

  const sheds = shedsQuery.data?.sheds ?? [];
  const alerts = alertsQuery.data?.alerts ?? [];
  const batches = batchesQuery.data?.batches ?? [];
  const openAlerts = alerts.filter((a) => a.state !== 'resolved');
  const onlineSheds = sheds.filter((s) => s.live?.status === 'online');
  const totalAlive = batches
    .filter((b) => b.status !== 'closed')
    .reduce((acc, b) => acc + (b.kpi?.aliveBirds ?? 0), 0);

  if (!loading && !user) {
    return (
      <AppShell
        breadcrumb={`${t('brand')} / ${t('navHome')}`}
        title={lang === 'hi' ? 'फार्म होम' : 'Farm overview'}
      >
        <EmptyState
          icon={Thermometer}
          title={lang === 'hi' ? 'डैशबोर्ड देखने के लिए लॉगिन करें' : 'Sign in to view your farm'}
          description={
            lang === 'hi'
              ? 'यह स्क्रीन केवल असली API डेटा और लाइव डिवाइस दिखाती है। कोई डमी डेटा नहीं है।'
              : 'This dashboard displays only real API records and live Device telemetry — zero dummy data.'
          }
          action={
            <Link to="/login">
              <PrimaryButton withArrow>{t('signIn')}</PrimaryButton>
            </Link>
          }
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      breadcrumb={`${activeFarm?.name ?? 'Farm'} / ${t('navHome')}`}
      title={lang === 'hi' ? 'शेड क्लाइमेट और लाइव स्थिति' : 'Farm climate timeline'}
      controls={
        <>
          <SecondaryButton
            onClick={() => {
              qc.invalidateQueries({ queryKey: ['sheds', activeFarm?.id] });
              qc.invalidateQueries({ queryKey: ['alerts', activeFarm?.id] });
              qc.invalidateQueries({ queryKey: ['batches', activeFarm?.id] });
            }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('refresh')}</span>
          </SecondaryButton>
          <Link to="/devices">
            <PrimaryButton withArrow>
              <Cpu className="w-4 h-4" />
              <span>{t('connectDevice')}</span>
            </PrimaryButton>
          </Link>
        </>
      }
    >
      {/* Top KPI Strip (No naked numbers) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 mb-5 sm:mb-6">
        <KpiTile
          label={lang === 'hi' ? 'कुल शेड्स' : 'SHEDS'}
          value={sheds.length}
          target={`${onlineSheds.length} online`}
          badge={sheds.length > 0 ? 'measured' : 'missing'}
        />
        <KpiTile
          label={lang === 'hi' ? 'जीवित पक्षी' : 'ALIVE BIRDS'}
          value={totalAlive > 0 ? totalAlive.toLocaleString('en-IN') : null}
          target={lang === 'hi' ? 'सक्रिय बैच योग' : 'Sum of active batches'}
          badge={totalAlive > 0 ? 'measured' : 'missing'}
          formula="alive = placed - mortality - culled - sold"
        />
        <KpiTile
          label={lang === 'hi' ? 'खुले अलर्ट' : 'OPEN ALERTS'}
          value={openAlerts.length}
          target={openAlerts.length === 0 ? 'All clear' : 'Action needed'}
          badge="measured"
          accent={openAlerts.length > 0}
        />
        <KpiTile
          label={lang === 'hi' ? 'ऑनलाइन डिवाइस' : 'ONLINE DEVICES'}
          value={onlineSheds.length}
          unit={`/ ${sheds.length}`}
          target="MQTT + HTTP"
          badge={onlineSheds.length > 0 ? 'measured' : 'missing'}
        />
      </div>

      {/* Main Signature Split: TimelineGrid + Right Advisory Panel (UI-GUIDE.md §1) */}
      {shedsQuery.isLoading ? (
        <div className="grid xl:grid-cols-12 gap-5">
          <div className="xl:col-span-9 min-w-0 space-y-3">
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-20" />
            <SkeletonBlock className="h-20" />
          </div>
          <div className="xl:col-span-3 min-w-0">
            <SkeletonBlock className="h-64" />
          </div>
        </div>
      ) : !activeFarm || sheds.length === 0 ? (
        <EmptyState
          icon={Plus}
          title={lang === 'hi' ? 'अभी कोई शेड नहीं जोड़ा गया है' : 'No sheds created yet'}
          description={
            lang === 'hi'
              ? 'लाइव टाइमलाइन, सेंसर रीडिंग और अलर्ट देखने के लिए अपना पहला फार्म और शेड बनाएँ।'
              : 'Create your first farm and shed to unlock the live climate timeline, Device provisioning, and FCR tracking.'
          }
          action={
            <Link to="/onboarding">
              <PrimaryButton withArrow>{t('setupFarm')}</PrimaryButton>
            </Link>
          }
        />
      ) : (
        <div className="grid xl:grid-cols-12 gap-5 items-start">
          {/* Timeline Grid */}
          <div className="xl:col-span-9 min-w-0 rounded-[16px] border border-line bg-surface overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[720px]">
                {/* Header row */}
                <div className="grid grid-cols-[190px_repeat(8,1fr)] border-b border-line bg-page/40">
                  <div className="px-4 py-2.5 text-[11px] font-mono uppercase tracking-wider text-muted flex items-center justify-between">
                    <span>Sheds · IST</span>
                    <Link to="/sheds" className="text-shell font-semibold hover:underline">+ Add</Link>
                  </div>
                  {HOURS.map((h, idx) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setSelectedHourIdx(idx)}
                      className={`py-2.5 text-center text-[11px] font-mono transition-colors cursor-pointer ${
                        idx === selectedHourIdx
                          ? 'text-ink font-semibold bg-peach/50'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>

                {/* Shed rows */}
                {sheds.map((shed) => {
                  const reading = shed.live?.reading;
                  const isOnline = shed.live?.status === 'online';
                  const hasTemp = typeof reading?.tempC === 'number';
                  const inBand =
                    hasTemp &&
                    reading.tempC <= shed.threshold.tempMaxC &&
                    reading.tempC >= shed.threshold.tempMinC;

                  return (
                    <div
                      key={shed.id}
                      className={`grid grid-cols-[190px_repeat(8,1fr)] border-b border-line min-h-[76px] items-stretch transition-colors duration-[600ms] motion-reduce:transition-none ${
                        highlightedShedId === shed.id ? 'bg-peach/35' : ''
                      }`}
                    >
                      {/* Shed Label Column */}
                      <Link
                        to="/sheds"
                        className="px-4 py-3 flex items-center gap-3 border-r border-line hover:bg-page/40 transition-colors"
                      >
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                            isOnline ? 'bg-peach text-ink' : 'bg-lilac text-shell'
                          }`}
                        >
                          {shed.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-ink truncate">{shed.name}</div>
                          <div className="text-[11px] text-muted truncate">
                            {shed.activeBatch
                              ? `Day ${shed.activeBatch.dayAge} · ${shed.activeBatch.breed}`
                              : `${shed.capacityBirds.toLocaleString('en-IN')} cap`}
                          </div>
                        </div>
                      </Link>

                      {/* Hour Slots */}
                      {HOURS.map((h, idx) => {
                        const isSelected = idx === selectedHourIdx;
                        return (
                          <div
                            key={h}
                            className={`relative border-r border-line/60 last:border-r-0 p-1.5 flex items-center justify-center ${
                              isSelected
                                ? 'bg-peach/45 border-x border-orange/40'
                                : !isOnline
                                  ? 'bg-hatched'
                                  : ''
                            }`}
                          >
                            {isSelected && (
                              <span
                                className="hidden sm:block absolute top-0 bottom-0 right-0 w-[1.5px] bg-ink/70"
                                aria-hidden="true"
                              />
                            )}
                            {isSelected && hasTemp ? (
                              <span
                                className={`px-2 py-1 rounded-[7px] text-[11px] font-mono font-semibold tabular-nums ${
                                  inBand ? 'bg-ok-bg text-ok' : 'bg-warn-bg text-warn'
                                }`}
                              >
                                {reading.tempC}°C
                              </span>
                            ) : isSelected && !isOnline ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-muted">
                                <WifiOff className="w-3 h-3" />
                                <span>{t('noData')}</span>
                              </span>
                            ) : isOnline && idx === selectedHourIdx - 1 ? (
                              <span className="px-1.5 py-1 rounded-[6px] bg-lilac text-[#5B3A6B] text-[10px] font-mono">
                                {reading?.humidityPct != null ? `${reading.humidityPct}% RH` : 'Live'}
                              </span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}

                {/* Aggregate Row (maps to ref "Everyone" row) */}
                <div className="grid grid-cols-[190px_repeat(8,1fr)] bg-page/55 min-h-[60px] items-center">
                  <div className="px-4 py-2 border-r border-line">
                    <div className="text-xs font-semibold text-ink">{t('allSheds')}</div>
                    <div className="text-[10px] text-muted">
                      {onlineSheds.length}/{sheds.length} {t('online')}
                    </div>
                  </div>
                  {HOURS.map((h, idx) => {
                    const pct = sheds.length > 0 ? Math.round((onlineSheds.length / sheds.length) * 100) : 0;
                    const active = idx === selectedHourIdx;
                    return (
                      <div key={h} className="px-2 flex flex-col items-center justify-end h-10">
                        <div
                          className={`w-full max-w-[34px] rounded-t-[4px] transition-all duration-300 ${
                            active ? 'bg-orange' : 'bg-neutral-bar/80'
                          }`}
                          style={{ height: `${Math.max(6, Math.round(pct * 0.28))}px` }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Legend */}
            <div className="px-4 py-3 border-t border-line flex items-center gap-5 flex-wrap text-xs text-muted bg-surface">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-lilac border border-line" />
                <span>{t('legendEvent')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-hatched border border-line" />
                <span>{t('legendNoData')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-peach border border-orange/40" />
                <span>{t('legendInRange')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    socketConnected ? 'bg-ok live-pulse' : 'bg-muted'
                  }`}
                />
                <span>{socketConnected ? 'Socket.io Live' : 'Socket.io Offline'}</span>
              </span>
            </div>
          </div>

          {/* Right Advisory / Insight Panel (maps to ref "EARLIEST MATCH") */}
          <aside className="xl:col-span-3 min-w-0 rounded-[16px] border border-line bg-surface p-5 space-y-4">
            <EyebrowChip>{t('advisoryTitle')}</EyebrowChip>

            {openAlerts.length > 0 ? (
              <div className="space-y-2.5">
                {openAlerts.slice(0, 3).map((a) => (
                  <Link
                    key={a.id}
                    to="/alerts"
                    className="block p-3 rounded-[11px] bg-warn-bg/60 border border-warn/20 hover:bg-warn-bg transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-warn">
                      <Bell className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? a.titleHi : a.titleEn}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-body leading-snug">
                      {lang === 'hi' ? a.messageHi : a.messageEn}
                    </div>
                  </Link>
                ))}
              </div>
            ) : onlineSheds.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm font-medium text-ink">
                  {lang === 'hi'
                    ? 'कोई लाइव सेंसर कनेक्ट नहीं है'
                    : 'No live Device connected yet'}
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  {lang === 'hi'
                    ? 'हैच की गई खाली जगहें ऑफ़लाइन शेड दर्शाती हैं। लाइव रीडिंग के लिए डिवाइस जोड़ें।'
                    : 'Hatched timeline slots indicate missing Device telemetry. Connect a Device to see live curves.'}
                </p>
                <div className="space-y-2 pt-1">
                  <div className="h-3 rounded bg-hatched w-full" />
                  <div className="h-3 rounded bg-lilac/80 w-4/5" />
                  <div className="h-3 rounded bg-peach/50 w-3/5" />
                </div>
                <Link to="/devices" className="block pt-2">
                  <PrimaryButton withArrow className="w-full">
                    {t('connectDevice')}
                  </PrimaryButton>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <StatusChip
                  status="ok"
                  label={lang === 'hi' ? 'सभी जुड़े शेड स्थिर हैं' : 'Connected sheds are reporting'}
                />
                <div className="text-xs text-muted flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-ok" />
                  <span>{onlineSheds.length} active telemetry stream(s)</span>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </AppShell>
  );
}
