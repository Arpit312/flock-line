import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAliveBirds,
  computeFinalFcr,
  computeEpef,
  computeUniformity,
  computeMortalityPct,
  computeLivabilityPct,
  computeDegreeHoursAbove,
  isMortalitySpike,
  resolveSensorAverage,
  checkAntiReplay,
  lttbDownsample,
  computeSiloDaysLeft,
  computeHenDayPct,
} from './formulas.js';

test('alive birds and mortality/livability', () => {
  assert.equal(computeAliveBirds(10000, 320, 80, 0), 9600);
  assert.equal(computeMortalityPct(10000, 320, 80), 4);
  assert.equal(computeLivabilityPct(10000, 320, 80), 96);
});

test('final FCR reproduces PRD example 1.65', () => {
  // 34,848 kg feed / 21,120 kg live weight = 1.65
  assert.equal(computeFinalFcr(34_848_000, 21_120_000), 1.65);
  assert.equal(computeFinalFcr(0, 1000), null);
});

test('EPEF calculation', () => {
  // (96 * 2.2 * 100) / (42 * 1.65) = 21120 / 69.3 = 304.76
  assert.equal(computeEpef(96, 2200, 42, 1.65), 304.76);
});

test('uniformity and CV', () => {
  const res = computeUniformity([1000, 1020, 980, 1010, 990]);
  assert.ok(res);
  assert.equal(res.uniformityPct, 100);
  assert.ok(res.cvPct < 2);
});

test('mortality spike floor rule (E14)', () => {
  // Even if avg is 0, 2 dead should NOT spike
  assert.equal(isMortalitySpike(2, 0, 1000), false);
  // 6 dead in 10,000 birds (floor = max(3, 5) = 5) with avg 1 -> spikes
  assert.equal(isMortalitySpike(6, 1, 10000), true);
});

test('sensor disagreement uses higher temp when spread > 2°C', () => {
  const r1 = resolveSensorAverage([27, 28]);
  assert.equal(r1.disagreementWarning, false);
  assert.equal(r1.effectiveTempC, 27.5);
  const r2 = resolveSensorAverage([26, 31]);
  assert.equal(r2.disagreementWarning, true);
  assert.equal(r2.effectiveTempC, 31);
});

test('degree hours ignores gaps > 15m', () => {
  const t0 = Date.parse('2026-12-25T10:00:00Z');
  const res = computeDegreeHoursAbove(
    [
      { tsMs: t0, tempC: 30 },
      { tsMs: t0 + 10 * 60_000, tempC: 32 }, // 10m avg excess above 28 = 3°C * (1/6 h) = 0.5
      { tsMs: t0 + 60 * 60_000, tempC: 34 }, // gap > 15m -> flagged
    ],
    28,
  );
  assert.equal(res.gapCount, 1);
  assert.equal(res.degreeHours, 0.5);
});

test('anti-replay bitmap window deduplicates', () => {
  const a = checkAntiReplay(-1, '0', 10);
  assert.equal(a.accept, true);
  const b = checkAntiReplay(a.nextMaxSeq, a.nextBitmapHex, 10);
  assert.equal(b.accept, false);
  assert.equal(b.reason, 'duplicate');
  const c = checkAntiReplay(a.nextMaxSeq, a.nextBitmapHex, 12);
  assert.equal(c.accept, true);
  const d = checkAntiReplay(c.nextMaxSeq, c.nextBitmapHex, 11);
  assert.equal(d.accept, true);
  const e = checkAntiReplay(d.nextMaxSeq, d.nextBitmapHex, 11);
  assert.equal(e.accept, false);
});

test('lttb downsampling keeps endpoints and size', () => {
  const pts = Array.from({ length: 100 }, (_, i) => ({ x: i, y: Math.sin(i / 5) }));
  const sampled = lttbDownsample(pts, 20);
  assert.equal(sampled.length, 20);
  assert.deepEqual(sampled[0], pts[0]);
  assert.deepEqual(sampled[19], pts[99]);
});

test('silo days left and hen day pct', () => {
  assert.equal(computeSiloDaysLeft(1000, 10000, 100), 1);
  assert.equal(computeHenDayPct(850, 1000), 85);
});
