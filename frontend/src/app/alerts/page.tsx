'use client';

import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCircle2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EmptyState, PrimaryButton, SecondaryButton, StatusChip } from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function AlertsPage() {
  const { user, activeFarm, socket } = useAuth();
  const { lang, t } = useI18n();
  const qc = useQueryClient();

  const alertsQuery = useQuery({
    queryKey: ['alerts', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ alerts: any[] }>(`/api/v1/farms/${activeFarm!.id}/alerts`),
  });

  useEffect(() => {
    if (!socket || !activeFarm?.id) return;
    const refresh = () => qc.invalidateQueries({ queryKey: ['alerts', activeFarm.id] });
    socket.on('alert:new', refresh);
    socket.on('alert:update', refresh);
    return () => {
      socket.off('alert:new', refresh);
      socket.off('alert:update', refresh);
    };
  }, [socket, activeFarm?.id, qc]);

  const act = async (alertId: string, action: 'ack' | 'resolve') => {
    if (!activeFarm) return;
    await apiFetch(`/api/v1/farms/${activeFarm.id}/alerts/${alertId}/${action}`, { method: 'POST' });
    qc.invalidateQueries({ queryKey: ['alerts', activeFarm.id] });
  };

  if (!user) {
    return (
      <AppShell breadcrumb="FlockLine / Alerts" title={t('navAlerts')}>
        <EmptyState
          icon={Bell}
          title="Sign in required"
          description="Sign in to view real-time shed alerts and acknowledge incidents."
          action={<Link to="/login"><PrimaryButton withArrow>{t('signIn')}</PrimaryButton></Link>}
        />
      </AppShell>
    );
  }

  const alerts = alertsQuery.data?.alerts ?? [];

  return (
    <AppShell
      breadcrumb={`${activeFarm?.name ?? 'Farm'} / ${t('navAlerts')}`}
      title={lang === 'hi' ? 'अलर्ट और एस्केलेशन लाइफसाइकिल' : 'Alerts & incident lifecycle'}
    >
      {alerts.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={lang === 'hi' ? 'कोई सक्रिय अलर्ट नहीं है' : 'No alerts triggered'}
          description={
            lang === 'hi'
              ? 'जब कोई सेंसर तापमान या अमोनिया सीमा पार करेगा, तो अलर्ट यहाँ तुरंत दिखाई देगा।'
              : 'When connected IoT sensors breach configured shed thresholds, live alerts appear here automatically.'
          }
        />
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <div
              key={a.id}
              className="rounded-[16px] border border-line bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <StatusChip
                    status={a.severity === 'critical' ? 'critical' : a.severity === 'warning' ? 'warning' : 'info'}
                    label={a.severity.toUpperCase()}
                  />
                  <StatusChip
                    status={a.state === 'resolved' ? 'ok' : a.state === 'acknowledged' ? 'info' : 'pending'}
                    label={a.state}
                  />
                  <span className="text-xs font-mono text-muted">{a.shedName}</span>
                </div>
                <h3 className="font-display text-base font-semibold text-ink">
                  {lang === 'hi' ? a.titleHi : a.titleEn}
                </h3>
                <p className="text-xs text-muted mt-0.5">{lang === 'hi' ? a.messageHi : a.messageEn}</p>
              </div>
              {a.state !== 'resolved' && (
                <div className="flex items-center gap-2 shrink-0">
                  {a.state !== 'acknowledged' && (
                    <SecondaryButton onClick={() => act(a.id, 'ack')}>Acknowledge</SecondaryButton>
                  )}
                  <PrimaryButton onClick={() => act(a.id, 'resolve')}>Resolve</PrimaryButton>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
