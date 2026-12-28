// Dev-only IoT sensor simulator (MASTER.md §16)
// Refuses to run in production. Sends real HTTP telemetry to /api/v1/iot/telemetry.

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run sensor simulator in production.');
  process.exit(1);
}

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
const DEVICE_ID = process.env.DEVICE_ID;
const DEVICE_SECRET = process.env.DEVICE_SECRET;
const MODE = process.env.MODE ?? 'normal'; // normal | heat_spike | high_ammonia

if (!DEVICE_ID || !DEVICE_SECRET) {
  console.log('Usage: DEVICE_ID=dev_xxx DEVICE_SECRET=xxx [MODE=normal|heat_spike|high_ammonia] pnpm sim');
  process.exit(1);
}

let seq = Math.floor(Date.now() / 1000);

async function sendTick() {
  seq += 1;
  const baseTemp = MODE === 'heat_spike' ? 35.4 : 26.8;
  const baseNh3 = MODE === 'high_ammonia' ? 31 : 12;
  const payload = {
    schemaVersion: 1,
    deviceId: DEVICE_ID,
    seq,
    ts: new Date().toISOString(),
    tempC: Number((baseTemp + (Math.random() - 0.5) * 1.4).toFixed(1)),
    humidityPct: Number((58 + (Math.random() - 0.5) * 6).toFixed(1)),
    ammoniaPpm: Number((baseNh3 + (Math.random() - 0.5) * 3).toFixed(1)),
    co2Ppm: Math.round(900 + Math.random() * 250),
    waterFlowLpm: Number((2.4 + Math.random() * 0.8).toFixed(2)),
    fanStage: MODE === 'heat_spike' ? 3 : 1,
    foggerOn: MODE === 'heat_spike',
    heaterOn: false,
    batteryPct: 96,
    rssiDbm: -62,
  };

  try {
    const res = await fetch(`${API_URL}/api/v1/iot/telemetry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-secret': DEVICE_SECRET,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    console.log(`[SIM ${new Date().toISOString()}] HTTP ${res.status}`, data);
  } catch (err) {
    console.error('[SIM ERROR]', err.message);
  }
}

console.log(`Starting FlockLine dev sensor simulator -> ${API_URL} (mode: ${MODE})`);
sendTick();
setInterval(sendTick, 5000);
