'use client';

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, FileBarChart2, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EmptyState, PrimaryButton, StatusChip } from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function ReportsPage() {
  const { user, activeFarm } = useAuth();
  const { lang, t } = useI18n();
  const [downloading, setDownloading] = useState(false);

  const auditQuery = useQuery({
    queryKey: ['audit', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () =>
      apiFetch<{
        integrity: { valid: boolean; totalRecords: number; brokenAtSeq: number | null };
        logs: any[];
      }>(`/api/v1/farms/${activeFarm!.id}/audit`),
  });

  const handleExportCsv = async () => {
    if (!activeFarm) return;
    setDownloading(true);
    try {
      const csv = await apiFetch<string>(`/api/v1/farms/${activeFarm.id}/reports/export.csv`);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `flockline-logs-${activeFarm.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  if (!user) {
    return (
      <AppShell breadcrumb="FlockLine / Reports" title={t('navReports')}>
        <EmptyState
          icon={FileBarChart2}
          title="Sign in required"
          description="Sign in to export CSV reports and verify your farm's tamper-evident SHA-256 audit chain."
          action={<Link to="/login"><PrimaryButton withArrow>{t('signIn')}</PrimaryButton></Link>}
        />
      </AppShell>
    );
  }

  const integrity = auditQuery.data?.integrity;
  const logs = auditQuery.data?.logs ?? [];

  return (
    <AppShell
      breadcrumb={`${activeFarm?.name ?? 'Farm'} / ${t('navReports')}`}
      title={lang === 'hi' ? 'रिपोर्ट्स और ऑडिट चेन' : 'Reports & immutable audit log'}
      controls={
        <PrimaryButton onClick={handleExportCsv} disabled={downloading || !activeFarm}>
          <Download className="w-4 h-4" />
          <span>{downloading ? 'Exporting…' : 'Export Logs CSV'}</span>
        </PrimaryButton>
      }
    >
      {/* Hash-Chain Integrity Banner */}
      {integrity && (
        <div className="mb-5 rounded-[14px] border border-line bg-page/60 p-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <ShieldCheck className={`w-5 h-5 ${integrity.valid ? 'text-ok' : 'text-crit'}`} />
            <div>
              <div className="text-sm font-semibold text-ink">
                {integrity.valid ? 'Audit hash chain verified' : `Chain broken at seq #${integrity.brokenAtSeq}`}
              </div>
              <div className="text-xs text-muted font-mono">
                {integrity.totalRecords} tamper-evident SHA-256 chained event(s)
              </div>
            </div>
          </div>
          <StatusChip status={integrity.valid ? 'ok' : 'critical'} label={integrity.valid ? 'Integrity OK' : 'Tamper alert'} />
        </div>
      )}

      {logs.length === 0 ? (
        <EmptyState
          icon={FileBarChart2}
          title="No audit events yet"
          description="Every farm mutation, device provisioning, threshold change, and CSV export is recorded here automatically."
        />
      ) : (
        <div className="rounded-[16px] border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-page/60 border-b border-line font-mono text-[11px] uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Seq</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3">Hash (prefix)</th>
                  <th className="px-4 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-page/30">
                    <td className="px-4 py-3 font-mono text-xs text-muted">#{l.seq}</td>
                    <td className="px-4 py-3 font-mono text-xs font-medium text-shell">{l.action}</td>
                    <td className="px-4 py-3 text-xs text-ink">{l.summary}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted">{String(l.hash).slice(0, 14)}…</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted">
                      {new Date(l.createdAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
