import type { Server as SocketServer } from 'socket.io';
import { checkAntiReplay, type TelemetryPayload } from '@poultry/shared';
import { AlertModel, DeviceModel, ReadingModel, ThresholdModel } from '../models/index.js';

export interface IngestResult {
  accepted: boolean;
  reason: 'ok' | 'duplicate' | 'too_old' | 'unknown_device' | 'revoked';
  quality?: 'ok' | 'suspect' | 'fault';
  alertTriggered?: boolean;
}

/** Shared ingestion pipeline used by BOTH MQTT subscriber and HTTP IoT ingest endpoint */
export async function ingestTelemetry(
  payload: TelemetryPayload,
  source: 'mqtt' | 'http' | 'simulator',
  io: SocketServer | null,
): Promise<IngestResult> {
  const device = await DeviceModel.findOne({ deviceId: payload.deviceId });
  if (!device) return { accepted: false, reason: 'unknown_device' };
  if (device.status === 'revoked') return { accepted: false, reason: 'revoked' };

  // Anti-replay / dedupe bitmap check
  const replay = checkAntiReplay(device.lastSeq ?? -1, device.replayBitmapHex ?? '0', payload.seq);
  if (!replay.accept) {
    return { accepted: false, reason: replay.reason };
  }

  const ts = typeof payload.ts === 'number' ? new Date(payload.ts) : new Date(payload.ts);
  const nowMs = Date.now();
  const flags: string[] = [];
  let quality: 'ok' | 'suspect' | 'fault' = 'ok';

  // Clock skew check (> 5 min future)
  if (ts.getTime() > nowMs + 5 * 60 * 1000) {
    flags.push('clock_skew_future');
    quality = 'suspect';
  }
  // Range validation
  if (payload.tempC !== undefined && (payload.tempC < -10 || payload.tempC > 60)) {
    flags.push('temp_out_of_range');
    quality = 'fault';
  }
  if (payload.humidityPct !== undefined && (payload.humidityPct < 0 || payload.humidityPct > 100)) {
    flags.push('humidity_out_of_range');
    quality = 'fault';
  }
  if (payload.ammoniaPpm !== undefined && (payload.ammoniaPpm < 0 || payload.ammoniaPpm > 200)) {
    flags.push('ammonia_out_of_range');
    quality = 'fault';
  }

  await ReadingModel.create({
    farmId: device.farmId,
    shedId: device.shedId,
    deviceId: device.deviceId,
    source,
    seq: payload.seq,
    ts,
    tempC: payload.tempC,
    humidityPct: payload.humidityPct,
    ammoniaPpm: payload.ammoniaPpm,
    co2Ppm: payload.co2Ppm,
    waterFlowLpm: payload.waterFlowLpm,
    siloKg: payload.siloKg,
    fanStage: payload.fanStage,
    foggerOn: payload.foggerOn,
    heaterOn: payload.heaterOn,
    batteryPct: payload.batteryPct,
    rssiDbm: payload.rssiDbm,
    quality,
    flags,
  });

  // Update monotonic device live state
  device.lastSeq = replay.nextMaxSeq;
  device.replayBitmapHex = replay.nextBitmapHex;
  device.status = 'online';
  if (!device.lastSeenAt || ts.getTime() >= device.lastSeenAt.getTime()) {
    device.lastSeenAt = ts;
    device.lastReading = {
      ts: ts.toISOString(),
      tempC: payload.tempC ?? null,
      humidityPct: payload.humidityPct ?? null,
      ammoniaPpm: payload.ammoniaPpm ?? null,
      co2Ppm: payload.co2Ppm ?? null,
      waterFlowLpm: payload.waterFlowLpm ?? null,
      siloKg: payload.siloKg ?? null,
      fanStage: payload.fanStage ?? null,
      foggerOn: payload.foggerOn ?? null,
      heaterOn: payload.heaterOn ?? null,
      batteryPct: payload.batteryPct ?? null,
      rssiDbm: payload.rssiDbm ?? null,
      quality,
      source,
    };
  }
  await device.save();

  // Evaluate threshold alerts
  let alertTriggered = false;
  const threshold = await ThresholdModel.findOne({ shedId: device.shedId }).lean<any>();
  const tempMax = threshold?.tempMaxC ?? 32;
  const tempMin = threshold?.tempMinC ?? 18;
  const nh3Max = threshold?.ammoniaMaxPpm ?? 25;

  if (quality !== 'fault' && payload.tempC !== undefined && payload.tempC > tempMax) {
    const existing = await AlertModel.findOne({
      shedId: device.shedId,
      ruleKey: 'temp_high',
      state: { $in: ['triggered', 'notified', 'acknowledged'] },
    });
    if (!existing) {
      const alert = await AlertModel.create({
        farmId: device.farmId,
        shedId: device.shedId,
        deviceId: device.deviceId,
        severity: payload.tempC > tempMax + 2 ? 'critical' : 'warning',
        ruleKey: 'temp_high',
        state: 'triggered',
        titleEn: `High temperature (${payload.tempC}°C)`,
        titleHi: `उच्च तापमान (${payload.tempC}°C)`,
        messageEn: `Shed temperature ${payload.tempC}°C exceeded limit ${tempMax}°C. Verify tunnel fans and foggers.`,
        messageHi: `शेड का तापमान ${payload.tempC}°C सीमा ${tempMax}°C से अधिक है। फैन और फॉगर की जाँच करें।`,
        currentValue: payload.tempC,
        limitValue: tempMax,
        unit: '°C',
      });
      alertTriggered = true;
      io?.to(`farm:${String(device.farmId)}`).emit('alert:new', alert);
    }
  } else if (quality !== 'fault' && payload.tempC !== undefined && payload.tempC < tempMin) {
    const existing = await AlertModel.findOne({
      shedId: device.shedId,
      ruleKey: 'temp_low',
      state: { $in: ['triggered', 'notified', 'acknowledged'] },
    });
    if (!existing) {
      const alert = await AlertModel.create({
        farmId: device.farmId,
        shedId: device.shedId,
        deviceId: device.deviceId,
        severity: 'warning',
        ruleKey: 'temp_low',
        state: 'triggered',
        titleEn: `Low temperature (${payload.tempC}°C)`,
        titleHi: `कम तापमान (${payload.tempC}°C)`,
        messageEn: `Shed temperature ${payload.tempC}°C dropped below limit ${tempMin}°C. Check heater and curtains.`,
        messageHi: `शेड का तापमान ${payload.tempC}°C सीमा ${tempMin}°C से नीचे है। हीटर और पर्दे जाँचें।`,
        currentValue: payload.tempC,
        limitValue: tempMin,
        unit: '°C',
      });
      alertTriggered = true;
      io?.to(`farm:${String(device.farmId)}`).emit('alert:new', alert);
    }
  }

  if (quality !== 'fault' && payload.ammoniaPpm !== undefined && payload.ammoniaPpm > nh3Max) {
    const existing = await AlertModel.findOne({
      shedId: device.shedId,
      ruleKey: 'ammonia_high',
      state: { $in: ['triggered', 'notified', 'acknowledged'] },
    });
    if (!existing) {
      const alert = await AlertModel.create({
        farmId: device.farmId,
        shedId: device.shedId,
        deviceId: device.deviceId,
        severity: 'warning',
        ruleKey: 'ammonia_high',
        state: 'triggered',
        titleEn: `High ammonia (${payload.ammoniaPpm} ppm)`,
        titleHi: `उच्च अमोनिया (${payload.ammoniaPpm} ppm)`,
        messageEn: `Ammonia ${payload.ammoniaPpm} ppm exceeded safe limit ${nh3Max} ppm. Increase ventilation.`,
        messageHi: `अमोनिया ${payload.ammoniaPpm} ppm सुरक्षित सीमा ${nh3Max} ppm से अधिक है। वेंटिलेशन बढ़ाएँ।`,
        currentValue: payload.ammoniaPpm,
        limitValue: nh3Max,
        unit: 'ppm',
      });
      alertTriggered = true;
      io?.to(`farm:${String(device.farmId)}`).emit('alert:new', alert);
    }
  }

  // Real-time Socket.io broadcast
  io?.to(`farm:${String(device.farmId)}`).emit('shed:live', {
    shedId: String(device.shedId),
    deviceId: device.deviceId,
    ts: ts.toISOString(),
    reading: device.lastReading,
  });

  return { accepted: true, reason: 'ok', quality, alertTriggered };
}
