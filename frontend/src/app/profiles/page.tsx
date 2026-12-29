'use client';

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, SlidersHorizontal } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EmptyState, PrimaryButton, StatusChip } from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function ProfilesPage() {
  const { user, activeFarm } = useAuth();
  const { lang, t } = useI18n();
  const qc = useQueryClient();

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [breed, setBreed] = useState('Cobb 400');
  const [sourceNote, setSourceNote] = useState('');
  const [day1TempMin, setDay1TempMin] = useState('31');
  const [day1TempMax, setDay1TempMax] = useState('33');
  const [day42TempMin, setDay42TempMin] = useState('21');
  const [day42TempMax, setDay42TempMax] = useState('24');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const profilesQuery = useQuery({
    queryKey: ['profiles', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ profiles: any[] }>(`/api/v1/farms/${activeFarm!.id}/profiles`),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm) return;
    setBusy(true);
    setErr(null);
    try {
      await apiFetch(`/api/v1/farms/${activeFarm.id}/profiles`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          breed,
          birdType: 'broiler',
          sourceNote,
          verified: false, // Unverified until vet sign-off (MASTER.md D6)
          curve: [
            { day: 1, tempMinC: Number(day1TempMin), tempMaxC: Number(day1TempMax) },
            { day: 42, tempMinC: Number(day42TempMin), tempMaxC: Number(day42TempMax) },
          ],
        }),
      });
      setShowAdd(false);
      setName('');
      setSourceNote('');
      qc.invalidateQueries({ queryKey: ['profiles', activeFarm.id] });
    } catch (e: any) {
      setErr(lang === 'hi' ? e?.messageHi ?? e?.message : e?.message ?? 'Failed to create profile');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <AppShell breadcrumb="FlockLine / Profiles" title={t('navProfiles')}>
        <EmptyState
          icon={SlidersHorizontal}
          title="Sign in required"
          description="Sign in to create age-wise climate and breed standard profiles."
          action={<Link to="/login"><PrimaryButton withArrow>{t('signIn')}</PrimaryButton></Link>}
        />
      </AppShell>
    );
  }

  const profiles = profilesQuery.data?.profiles ?? [];

  return (
    <AppShell
      breadcrumb={`${activeFarm?.name ?? 'Farm'} / ${t('navProfiles')}`}
      title={lang === 'hi' ? 'ब्रीड और क्लाइमेट प्रोफ़ाइल' : 'Breed & climate profiles'}
      controls={
        <PrimaryButton onClick={() => setShowAdd((v) => !v)}>
          <Plus className="w-4 h-4" />
          <span>New profile</span>
        </PrimaryButton>
      }
    >
      {showAdd && (
        <form onSubmit={handleCreate} className="mb-6 rounded-[16px] border border-line bg-page/50 p-5 space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <input required placeholder="Profile name (e.g. Winter Broiler)" value={name} onChange={(e) => setName(e.target.value)} className="px-3 py-2 rounded-[9px] border border-line bg-surface text-sm" />
            <input required placeholder="Breed" value={breed} onChange={(e) => setBreed(e.target.value)} className="px-3 py-2 rounded-[9px] border border-line bg-surface text-sm" />
            <input placeholder="Source note / Vet reference" value={sourceNote} onChange={(e) => setSourceNote(e.target.value)} className="px-3 py-2 rounded-[9px] border border-line bg-surface text-sm" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-mono text-muted">DAY 1 MIN °C</label>
              <input type="number" value={day1TempMin} onChange={(e) => setDay1TempMin(e.target.value)} className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm tabular-nums" />
            </div>
            <div>
              <label className="text-[10px] font-mono text-muted">DAY 1 MAX °C</label>
              <input type="number" value={day1TempMax} onChange={(e) => setDay1TempMax(e.target.value)} className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm tabular-nums" />
            </div>
            <div>
              <label className="text-[10px] font-mono text-muted">DAY 42 MIN °C</label>
              <input type="number" value={day42TempMin} onChange={(e) => setDay42TempMin(e.target.value)} className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm tabular-nums" />
            </div>
            <div>
              <label className="text-[10px] font-mono text-muted">DAY 42 MAX °C</label>
              <input type="number" value={day42TempMax} onChange={(e) => setDay42TempMax(e.target.value)} className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm tabular-nums" />
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? t('loading') : t('save')}
            </PrimaryButton>
            {err && <StatusChip status="critical" label={err} />}
          </div>
        </form>
      )}

      {profiles.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          title="No breed profiles configured"
          description="Per MASTER.md D6, breed curves are never invented silently. Add your vet-approved curves here."
          action={<PrimaryButton onClick={() => setShowAdd(true)}>Create first profile</PrimaryButton>}
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {profiles.map((p) => (
            <div key={p.id} className="rounded-[16px] border border-line bg-surface p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-semibold text-ink">{p.name}</h3>
                  <div className="text-xs text-muted">{p.breed} · {p.birdType} · v{p.version}</div>
                </div>
                <StatusChip
                  status={p.verified ? 'ok' : 'warning'}
                  label={p.verified ? 'Vet verified' : 'Draft / unverified'}
                />
              </div>
              {p.sourceNote && <div className="text-xs text-muted">{p.sourceNote}</div>}
              <div className="flex gap-2 flex-wrap">
                {(p.curve ?? []).map((pt: any) => (
                  <span key={pt.day} className="px-2.5 py-1 rounded-[7px] bg-page border border-line font-mono text-[11px] text-ink">
                    Day {pt.day}: {pt.tempMinC}–{pt.tempMaxC}°C
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
