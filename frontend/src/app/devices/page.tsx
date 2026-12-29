'use client';

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  Cpu,
  KeyRound,
  Plus,
  Radio,
  ShieldAlert,
  Terminal,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  EmptyState,
  EyebrowChip,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
} from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { apiFetch, API_BASE } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface ProvisionResult {
  deviceId: string;
  deviceSecret: string;
  claimCode: string;
  mqttTopic: string;
  httpIngestEndpoint: string;
  expiresInHours: number;
}

export default function DevicesPage() {
  const { user, activeFarm } = useAuth();
  const { lang, t } = useI18n();
  const qc = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    shedId: '',
    deviceName: '',
    deviceType: 'climate_gateway' as 'climate_gateway' | 'climate_node' | 'silo_scale' | 'water_meter' | 'feeder_controller',
    sensorNodes: '2',
  });
  const [provisioned, setProvisioned] = useState<ProvisionResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const shedsQuery = useQuery({
    queryKey: ['sheds', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ sheds: any[] }>(`/api/v1/farms/${activeFarm!.id}/sheds`),
  });

  const devicesQuery = useQuery({
    queryKey: ['devices', activeFarm?.id],
    enabled: Boolean(activeFarm?.id),
    queryFn: () => apiFetch<{ mqttConfigured: boolean; mqttUrl: string; devices: any[] }>(`/api/v1/farms/${activeFarm!.id}/devices`),
  });

  const sheds = shedsQuery.data?.sheds ?? [];
  const devices = devicesQuery.data?.devices ?? [];

  const copy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await apiFetch<ProvisionResult>(`/api/v1/farms/${activeFarm.id}/devices/claim-code`, {
        method: 'POST',
        body: JSON.stringify({
          shedId: form.shedId || sheds[0]?.id,
          deviceName: form.deviceName,
          deviceType: form.deviceType,
          sensorNodes: Number(form.sensorNodes),
        }),
      });
      setProvisioned(res);
      setShowForm(false);
      setForm({ shedId: '', deviceName: '', deviceType: 'climate_gateway', sensorNodes: '2' });
      qc.invalidateQueries({ queryKey: ['devices', activeFarm.id] });
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to provision device');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (deviceId: string) => {
    if (!activeFarm) return;
    await apiFetch(`/api/v1/farms/${activeFarm.id}/devices/${deviceId}/revoke`, { method: 'POST' });
    qc.invalidateQueries({ queryKey: ['devices', activeFarm.id] });
  };

  if (!user) {
    return (
      <AppShell breadcrumb="FlockLine / IoT Devices" title={t('connectDevice')}>
        <EmptyState
          icon={Cpu}
          title={lang === 'hi' ? 'IoT डिवाइस जोड़ने के लिए लॉगिन करें' : 'Sign in to connect IoT devices'}
          description="Generate one-time claim codes, configure MQTT topics, and stream live ESP32/gateway telemetry."
          action={<Link to="/login"><PrimaryButton withArrow>{t('signIn')}</PrimaryButton></Link>}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      breadcrumb={`${activeFarm?.name ?? 'Farm'} / ${t('navDevices')}`}
      title={lang === 'hi' ? 'IoT डिवाइस और गेटवे कनेक्शन केंद्र' : 'IoT device connection center'}
      controls={
        <PrimaryButton onClick={() => setShowForm((v) => !v)} disabled={sheds.length === 0}>
          <Plus className="w-4 h-4" />
          <span>{t('connectDevice')}</span>
        </PrimaryButton>
      }
    >
      {/* Editorial Hardware Banner featuring our bespoke generated image */}
      <div className="mb-6 rounded-[20px] bg-shell p-2 grid md:grid-cols-12 gap-2 overflow-hidden">
        <div className="md:col-span-5 rounded-[15px] overflow-hidden relative min-h-[200px]">
          <img
            src="/images/iot-sensor-node.jpg"
            alt="FlockLine IoT Climate & Ammonia Sensor Gateway"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-7 p-5 sm:p-6 text-on-shell flex flex-col justify-center">
          <EyebrowChip className="w-fit mb-3">MQTT + HTTP · ANTI-REPLAY READY</EyebrowChip>
          <h2 className="font-display text-2xl font-semibold tracking-tight">
            {lang === 'hi'
              ? 'ESP32, Raspberry Pi या इंडस्ट्रियल गेटवे जोड़ें'
              : 'Pair ESP32, gateways, or industrial sensors'}
          </h2>
          <p className="mt-2 text-sm text-on-shell-muted leading-relaxed max-w-xl">
            {lang === 'hi'
              ? 'प्रत्येक डिवाइस को अलग एन्क्रिप्टेड सीक्रेट और MQTT टॉपिक ACL मिलता है। डेटा सीधे टाइम-सीरीज़ डेटाबेस और लाइव Socket.io डैशबोर्ड पर स्ट्रीम होता है।'
              : 'Every device receives its own hashed credential, scoped MQTT topic ACL, and anti-replay sequence window streaming live over Socket.io.'}
          </p>
          <div className="mt-4 flex items-center gap-3 flex-wrap text-xs font-mono">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10">
              <Radio className="w-3.5 h-3.5 text-peach" />
              <span>MQTT: {devicesQuery.data?.mqttConfigured ? 'Enabled' : 'HTTP-ready'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10">
              <Terminal className="w-3.5 h-3.5 text-peach" />
              <span>POST /api/v1/iot/telemetry</span>
            </span>
          </div>
        </div>
      </div>

      {err && (
        <div className="mb-4">
          <StatusChip status="critical" label={err} />
        </div>
      )}

      {/* Provisioning Form */}
      {showForm && (
        <form onSubmit={handleProvision} className="mb-6 rounded-[16px] border border-line bg-page/50 p-5 grid sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Shed *</label>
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
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Device name *</label>
            <input
              required
              value={form.deviceName}
              onChange={(e) => setForm({ ...form, deviceName: e.target.value })}
              placeholder="e.g. Shed-1 Gateway"
              className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Hardware type</label>
            <select
              value={form.deviceType}
              onChange={(e) => setForm({ ...form, deviceType: e.target.value as any })}
              className="w-full px-3 py-2 rounded-[9px] border border-line bg-surface text-sm"
            >
              <option value="climate_gateway">Climate Gateway (MQTT/HTTP)</option>
              <option value="climate_node">Climate Sensor Node</option>
              <option value="silo_scale">Silo Load Cell Scale</option>
              <option value="water_meter">Water Flow Meter</option>
              <option value="feeder_controller">Feeder Controller</option>
            </select>
          </div>
          <PrimaryButton type="submit" disabled={busy}>Generate credentials</PrimaryButton>
        </form>
      )}

      {/* One-time Provisioning Credentials Card */}
      {provisioned && (
        <div className="mb-6 rounded-[18px] border-2 border-orange/60 bg-peach/25 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <StatusChip status="warning" label="Save device secret now — shown only once!" />
              <h3 className="font-display text-lg font-semibold text-ink mt-2">
                Device provisioned successfully
              </h3>
            </div>
            <SecondaryButton onClick={() => setProvisioned(null)}>Done</SecondaryButton>
          </div>

          <div className="grid md:grid-cols-2 gap-3 text-xs font-mono">
            {[
              { label: 'CLAIM CODE (for /api/v1/iot/claim)', val: provisioned.claimCode, key: 'cc' },
              { label: 'DEVICE ID', val: provisioned.deviceId, key: 'id' },
              { label: 'DEVICE SECRET (x-device-secret)', val: provisioned.deviceSecret, key: 'sec' },
              { label: 'MQTT TOPIC ACL', val: provisioned.mqttTopic, key: 'topic' },
            ].map((row) => (
              <div key={row.key} className="rounded-[10px] bg-surface border border-line p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] text-muted mb-0.5">{row.label}</div>
                  <div className="text-ink font-semibold truncate">{row.val}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copy(row.val, row.key)}
                  className="p-1.5 rounded-lg hover:bg-page text-ink shrink-0 cursor-pointer"
                  aria-label="Copy"
                >
                  {copiedKey === row.key ? <Check className="w-4 h-4 text-ok" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            ))}
          </div>

          {/* Ready-to-run HTTP & Simulator commands */}
          <div className="rounded-[12px] bg-[#241026] text-[#FFF2FC] p-4 font-mono text-[11px] overflow-x-auto space-y-2">
            <div className="text-peach">// Quick test using dev sensor simulator:</div>
            <div>{`DEVICE_ID=${provisioned.deviceId} DEVICE_SECRET=${provisioned.deviceSecret} MODE=normal pnpm sim`}</div>
            <div className="text-peach pt-2">// Or send a single HTTP reading from ESP32 / curl:</div>
            <div>
              {`curl -X POST ${API_BASE}/api/v1/iot/telemetry -H "Content-Type: application/json" -H "x-device-secret: ${provisioned.deviceSecret}" -d '{"schemaVersion":1,"deviceId":"${provisioned.deviceId}","seq":1,"ts":"${new Date().toISOString()}","tempC":27.4,"humidityPct":59,"ammoniaPpm":11}'`}
            </div>
          </div>
        </div>
      )}

      {/* Devices List */}
      {devices.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title={lang === 'hi' ? 'कोई IoT डिवाइस जुड़ा नहीं है' : 'No IoT devices registered'}
          description="Click 'Connect IoT Device' above to generate a claim code, MQTT topic, and secret key for your shed."
          action={
            sheds.length === 0 ? (
              <Link to="/sheds"><PrimaryButton>Add a shed first</PrimaryButton></Link>
            ) : (
              <PrimaryButton onClick={() => setShowForm(true)}>{t('connectDevice')}</PrimaryButton>
            )
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {devices.map((d) => {
            const statusMap: Record<string, 'ok' | 'pending' | 'stale' | 'critical'> = {
              online: 'ok',
              pending_claim: 'pending',
              offline: 'stale',
              revoked: 'critical',
            };
            return (
              <div key={d.id} className="rounded-[16px] border border-line bg-surface p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink">{d.name}</h3>
                    <div className="text-xs text-muted">
                      {d.shedName} · {d.deviceType.replace('_', ' ')} · {d.sensorNodes} node(s)
                    </div>
                  </div>
                  <StatusChip status={statusMap[d.status] ?? 'stale'} label={d.status.replace('_', ' ')} />
                </div>

                <div className="rounded-[10px] bg-page/70 border border-line p-2.5 text-[11px] font-mono text-muted truncate">
                  {d.mqttTopic}
                </div>

                <div className="flex items-center justify-between text-xs text-muted pt-1">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    {d.status === 'online' ? <Wifi className="w-3.5 h-3.5 text-ok" /> : <WifiOff className="w-3.5 h-3.5" />}
                    {d.lastReading?.tempC != null
                      ? `${d.lastReading.tempC}°C · ${d.lastReading.humidityPct ?? '—'}% RH · ${d.lastReading.ammoniaPpm ?? '—'} ppm`
                      : 'Waiting for first packet'}
                  </span>
                  {d.status !== 'revoked' && (
                    <button
                      type="button"
                      onClick={() => handleRevoke(d.deviceId)}
                      className="inline-flex items-center gap-1 text-crit hover:underline cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Revoke</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
