'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, Home, Layers, Sprout } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EyebrowChip, PrimaryButton, SecondaryButton, StatusChip } from '@/components/primitives';
import { apiFetch, setActiveFarmId } from '@/lib/api';
import { useAuth } from '@/components/Providers';
import { useI18n } from '@/lib/i18n';

export default function OnboardingPage() {
  const router = useRouter();
  const { user, refreshMe } = useAuth();
  const { lang } = useI18n();

  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [farmId, setFarmId] = useState('');
  const [shedId, setShedId] = useState('');

  const [farm, setFarm] = useState({ name: '', village: '', district: '', state: '' });
  const [shed, setShed] = useState({
    name: 'Shed 1',
    capacityBirds: '10000',
    ventilationType: 'tunnel' as 'tunnel' | 'natural' | 'mixed',
    birdType: 'broiler' as 'broiler' | 'layer',
  });
  const [batch, setBatch] = useState({
    name: '',
    breed: 'Cobb 400',
    placedCount: '10000',
    placementDate: new Date().toISOString().slice(0, 10),
    targetHarvestDay: '42',
  });

  if (!user) {
    return (
      <AppShell
        breadcrumb="FlockLine / Setup"
        title={lang === 'hi' ? 'फार्म सेटअप विज़ार्ड' : 'Farm setup wizard'}
      >
        <div className="max-w-lg rounded-[16px] border border-line p-6 bg-page/40">
          <p className="text-sm text-ink">
            {lang === 'hi'
              ? 'नया फार्म, शेड और बैच बनाने के लिए कृपया पहले OTP से लॉगिन करें।'
              : 'Please sign in with your mobile OTP first to create a real farm, shed, and batch.'}
          </p>
          <Link href="/login" className="mt-4 inline-block">
            <PrimaryButton withArrow>{lang === 'hi' ? 'लॉगिन पेज पर जाएँ' : 'Go to login'}</PrimaryButton>
          </Link>
        </div>
      </AppShell>
    );
  }

  const handleCreateFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ farm: { id: string } }>('/api/v1/farms', {
        method: 'POST',
        body: JSON.stringify(farm),
      });
      setFarmId(res.farm.id);
      setActiveFarmId(res.farm.id);
      await refreshMe();
      setStep(2);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to create farm');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateShed = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ shed: { id: string } }>(`/api/v1/farms/${farmId}/sheds`, {
        method: 'POST',
        body: JSON.stringify({
          name: shed.name,
          capacityBirds: Number(shed.capacityBirds),
          ventilationType: shed.ventilationType,
          birdType: shed.birdType,
        }),
      });
      setShedId(res.shed.id);
      setBatch((b) => ({ ...b, placedCount: shed.capacityBirds, name: `${shed.name} — ${new Date().toLocaleString('en-IN', { month: 'short' })}` }));
      setStep(3);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to create shed');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/farms/${farmId}/batches`, {
        method: 'POST',
        body: JSON.stringify({
          shedId,
          name: batch.name,
          birdType: shed.birdType,
          breed: batch.breed,
          placedCount: Number(batch.placedCount),
          placementDate: batch.placementDate,
          targetHarvestDay: Number(batch.targetHarvestDay),
        }),
      });
      router.push('/dashboard');
    } catch (err: any) {
      setError(err?.message ?? 'Failed to place batch');
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    { num: 1, label: lang === 'hi' ? 'फार्म' : 'Farm', icon: Home },
    { num: 2, label: lang === 'hi' ? 'शेड' : 'Shed', icon: Layers },
    { num: 3, label: lang === 'hi' ? 'बैच' : 'Batch', icon: Sprout },
  ];

  return (
    <AppShell
      breadcrumb="Onboarding / Real Setup"
      title={lang === 'hi' ? 'फार्म → शेड → बैच सेटअप' : 'Farm → Shed → Batch setup'}
    >
      <div className="max-w-2xl">
        {/* Progress bar */}
        <div className="flex items-center gap-3 mb-7">
          {steps.map(({ num, label, icon: Icon }) => {
            const done = step > num;
            const active = step === num;
            return (
              <div key={num} className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                      done
                        ? 'bg-ok text-white'
                        : active
                          ? 'bg-shell text-on-shell'
                          : 'bg-page border border-line text-muted'
                    }`}
                  >
                    {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : num}
                  </span>
                  <Icon className="w-3.5 h-3.5 text-muted" />
                  <span className={`text-xs font-medium ${active ? 'text-ink' : 'text-muted'}`}>
                    {label}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-page overflow-hidden">
                  <div
                    className="h-full bg-shell transition-all duration-300"
                    style={{ width: step >= num ? '100%' : '0%' }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="mb-5">
            <StatusChip status="critical" label={error} />
          </div>
        )}

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.form
              key="s1"
              onSubmit={handleCreateFarm}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="rounded-[18px] border border-line p-6 bg-surface space-y-4"
            >
              <EyebrowChip>STEP 1 OF 3</EyebrowChip>
              <h2 className="font-display text-xl font-semibold text-ink">
                {lang === 'hi' ? 'अपने फार्म का विवरण दर्ज करें' : 'Create your poultry farm'}
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Farm name *</label>
                  <input
                    required
                    value={farm.name}
                    onChange={(e) => setFarm({ ...farm, name: e.target.value })}
                    placeholder="e.g. Green Valley Broilers"
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Village</label>
                  <input
                    value={farm.village}
                    onChange={(e) => setFarm({ ...farm, village: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">District</label>
                  <input
                    value={farm.district}
                    onChange={(e) => setFarm({ ...farm, district: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-mono uppercase text-muted mb-1">State</label>
                  <input
                    value={farm.state}
                    onChange={(e) => setFarm({ ...farm, state: e.target.value })}
                    placeholder="e.g. Maharashtra / Haryana / UP"
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                  />
                </div>
              </div>
              <PrimaryButton type="submit" disabled={busy} withArrow>
                {busy ? 'Creating…' : 'Create farm & continue'}
              </PrimaryButton>
            </motion.form>
          )}

          {step === 2 && (
            <motion.form
              key="s2"
              onSubmit={handleCreateShed}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="rounded-[18px] border border-line p-6 bg-surface space-y-4"
            >
              <EyebrowChip>STEP 2 OF 3</EyebrowChip>
              <h2 className="font-display text-xl font-semibold text-ink">
                {lang === 'hi' ? 'अपना पहला शेड जोड़ें' : 'Add your first shed'}
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Shed name *</label>
                  <input
                    required
                    value={shed.name}
                    onChange={(e) => setShed({ ...shed, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Bird capacity *</label>
                  <input
                    required
                    type="number"
                    min={100}
                    value={shed.capacityBirds}
                    onChange={(e) => setShed({ ...shed, capacityBirds: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Bird type</label>
                  <select
                    value={shed.birdType}
                    onChange={(e) => setShed({ ...shed, birdType: e.target.value as 'broiler' | 'layer' })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink bg-surface"
                  >
                    <option value="broiler">Broiler</option>
                    <option value="layer">Layer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Ventilation</label>
                  <select
                    value={shed.ventilationType}
                    onChange={(e) => setShed({ ...shed, ventilationType: e.target.value as 'tunnel' | 'natural' | 'mixed' })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink bg-surface"
                  >
                    <option value="tunnel">Tunnel (EC / Automated)</option>
                    <option value="natural">Natural Curtain</option>
                    <option value="mixed">Mixed</option>
                  </select>
                </div>
              </div>
              <PrimaryButton type="submit" disabled={busy} withArrow>
                {busy ? 'Saving…' : 'Save shed & continue'}
              </PrimaryButton>
            </motion.form>
          )}

          {step === 3 && (
            <motion.form
              key="s3"
              onSubmit={handleCreateBatch}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="rounded-[18px] border border-line p-6 bg-surface space-y-4"
            >
              <EyebrowChip>STEP 3 OF 3</EyebrowChip>
              <h2 className="font-display text-xl font-semibold text-ink">
                {lang === 'hi' ? 'अपना पहला बैच प्लेस करें' : 'Place your first batch'}
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Batch name *</label>
                  <input
                    required
                    value={batch.name}
                    onChange={(e) => setBatch({ ...batch, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Breed *</label>
                  <input
                    required
                    value={batch.breed}
                    onChange={(e) => setBatch({ ...batch, breed: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Placed chicks count *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={batch.placedCount}
                    onChange={(e) => setBatch({ ...batch, placedCount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Placement date *</label>
                  <input
                    required
                    type="date"
                    value={batch.placementDate}
                    onChange={(e) => setBatch({ ...batch, placementDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1">Target harvest day</label>
                  <input
                    type="number"
                    min={20}
                    max={550}
                    value={batch.targetHarvestDay}
                    onChange={(e) => setBatch({ ...batch, targetHarvestDay: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink outline-none focus:border-shell tabular-nums"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <PrimaryButton type="submit" disabled={busy} withArrow>
                  {busy ? 'Saving…' : 'Finish & open dashboard'}
                </PrimaryButton>
                <SecondaryButton onClick={() => router.push('/dashboard')}>Skip batch for now</SecondaryButton>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </AppShell>
  );
}
