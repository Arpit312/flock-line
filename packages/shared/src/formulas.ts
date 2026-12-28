// ── Pure Domain Formulas (MASTER.md §8.1) ────────────────────────────────────
// Zero side effects. Used by API, Web, Mobile, and future Edge Agent.

export interface WeightSampleInput {
  dayAge: number;
  avgWeightGrams: number;
}

export interface StdCurvePoint {
  day: number;
  stdWeightGrams?: number;
  tempMinC?: number;
  tempMaxC?: number;
  feedGramsPerBird?: number;
  stdFcr?: number;
  stdMortalityPct?: number;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Alive birds = placed - dead - culled - sold */
export function computeAliveBirds(
  placedCount: number,
  mortalityCount: number,
  cullCount: number,
  soldCount: number,
): number {
  return Math.max(0, placedCount - mortalityCount - cullCount - soldCount);
}

export function computeMortalityPct(
  placedCount: number,
  mortalityCount: number,
  cullCount: number,
): number | null {
  if (placedCount <= 0) return null;
  return round2(((mortalityCount + cullCount) / placedCount) * 100);
}

export function computeLivabilityPct(
  placedCount: number,
  mortalityCount: number,
  cullCount: number,
): number | null {
  const m = computeMortalityPct(placedCount, mortalityCount, cullCount);
  if (m === null) return null;
  return round2(Math.max(0, 100 - m));
}

/** Final FCR = total feed kg / total live weight sold kg */
export function computeFinalFcr(
  totalFeedGrams: number,
  totalLiveWeightSoldGrams: number,
): number | null {
  if (totalFeedGrams <= 0 || totalLiveWeightSoldGrams <= 0) return null;
  return round2(totalFeedGrams / totalLiveWeightSoldGrams);
}

/** Linear interpolation on sorted points */
export function interpolateCurveValue(
  points: Array<{ day: number; value: number }>,
  targetDay: number,
): number | null {
  if (points.length === 0) return null;
  const sorted = [...points].sort((a, b) => a.day - b.day);
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  if (targetDay <= first.day) return first.value;
  if (targetDay >= last.day) return last.value;

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]!;
    const b = sorted[i + 1]!;
    if (targetDay >= a.day && targetDay <= b.day) {
      const span = b.day - a.day;
      if (span === 0) return a.value;
      const t = (targetDay - a.day) / span;
      return a.value + t * (b.value - a.value);
    }
  }
  return last.value;
}

/** Estimate bird weight at targetDay per MASTER.md §8.1 */
export function estimateBirdWeightGrams(
  targetDay: number,
  samples: WeightSampleInput[],
  stdCurve: StdCurvePoint[],
): { grams: number | null; source: 'measured_sample' | 'interpolated' | 'extrapolated_estimate' | 'standard_curve_estimate' | 'missing' } {
  const sortedSamples = [...samples].sort((a, b) => a.dayAge - b.dayAge);
  const stdPoints = stdCurve
    .filter((p): p is StdCurvePoint & { stdWeightGrams: number } => typeof p.stdWeightGrams === 'number' && p.stdWeightGrams > 0)
    .map((p) => ({ day: p.day, value: p.stdWeightGrams }));

  if (sortedSamples.length === 0) {
    const stdVal = interpolateCurveValue(stdPoints, targetDay);
    if (stdVal === null) return { grams: null, source: 'missing' };
    return { grams: Math.round(stdVal), source: 'standard_curve_estimate' };
  }

  const exact = sortedSamples.find((s) => s.dayAge === targetDay);
  if (exact) return { grams: Math.round(exact.avgWeightGrams), source: 'measured_sample' };

  const last = sortedSamples[sortedSamples.length - 1]!;
  if (targetDay > last.dayAge) {
    const stdNow = interpolateCurveValue(stdPoints, targetDay);
    const stdLast = interpolateCurveValue(stdPoints, last.dayAge);
    if (stdNow && stdLast && stdLast > 0) {
      return {
        grams: Math.round(last.avgWeightGrams * (stdNow / stdLast)),
        source: 'extrapolated_estimate',
      };
    }
    return { grams: Math.round(last.avgWeightGrams), source: 'extrapolated_estimate' };
  }

  const val = interpolateCurveValue(
    sortedSamples.map((s) => ({ day: s.dayAge, value: s.avgWeightGrams })),
    targetDay,
  );
  return { grams: val !== null ? Math.round(val) : null, source: 'interpolated' };
}

/** EPEF = (livability% * avgLiveWeightKg * 100) / (ageDays * fcr) */
export function computeEpef(
  livabilityPct: number,
  avgLiveWeightGrams: number,
  ageDays: number,
  fcr: number,
): number | null {
  if (ageDays <= 0 || fcr <= 0 || avgLiveWeightGrams <= 0 || livabilityPct <= 0) return null;
  const avgKg = avgLiveWeightGrams / 1000;
  return round2((livabilityPct * avgKg * 100) / (ageDays * fcr));
}

/** Uniformity (% within ±10% of mean) and CV (σ/mean * 100) */
export function computeUniformity(individualWeightsGrams: number[]): {
  meanGrams: number;
  uniformityPct: number;
  cvPct: number;
  withinBandCount: number;
} | null {
  if (individualWeightsGrams.length === 0) return null;
  const n = individualWeightsGrams.length;
  const sum = individualWeightsGrams.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  if (mean <= 0) return null;

  const low = mean * 0.9;
  const high = mean * 1.1;
  const withinBandCount = individualWeightsGrams.filter((w) => w >= low && w <= high).length;
  const variance = individualWeightsGrams.reduce((acc, w) => acc + (w - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);

  return {
    meanGrams: Math.round(mean),
    uniformityPct: round2((withinBandCount / n) * 100),
    cvPct: round2((stdDev / mean) * 100),
    withinBandCount,
  };
}

/** Layer metrics */
export function computeHenDayPct(eggs: number, hensAlive: number): number | null {
  if (hensAlive <= 0) return null;
  return round2((eggs / hensAlive) * 100);
}

export function computeFeedPerEggGrams(feedGrams: number, eggs: number): number | null {
  if (eggs <= 0) return null;
  return round2(feedGrams / eggs);
}

/** Silo days-left estimate */
export function computeSiloDaysLeft(
  siloRemainingKg: number,
  aliveBirds: number,
  expectedFeedGramsPerBird: number | null,
  trailingDailyIntakeKg?: number | null,
): number | null {
  if (siloRemainingKg <= 0) return 0;
  const curveKg = expectedFeedGramsPerBird && aliveBirds > 0
    ? (expectedFeedGramsPerBird * aliveBirds) / 1000
    : null;
  let projectedDailyKg: number | null = null;
  if (curveKg && trailingDailyIntakeKg && trailingDailyIntakeKg > 0) {
    projectedDailyKg = curveKg * 0.5 + trailingDailyIntakeKg * 0.5;
  } else if (trailingDailyIntakeKg && trailingDailyIntakeKg > 0) {
    projectedDailyKg = trailingDailyIntakeKg;
  } else if (curveKg && curveKg > 0) {
    projectedDailyKg = curveKg;
  }
  if (!projectedDailyKg || projectedDailyKg <= 0) return null;
  return round2(siloRemainingKg / projectedDailyKg);
}

/** Water-to-feed ratio (liters / kg feed) */
export function computeWaterFeedRatio(waterLiters: number, feedKg: number): number | null {
  if (waterLiters <= 0 || feedKg <= 0) return null;
  return round2(waterLiters / feedKg);
}

/** Trapezoidal integral of degree-hours above limit (MASTER.md §8.1) */
export function computeDegreeHoursAbove(
  readings: Array<{ tsMs: number; tempC: number }>,
  limitC: number,
  maxGapMs = 15 * 60 * 1000,
): { degreeHours: number; gapCount: number } {
  if (readings.length < 2) return { degreeHours: 0, gapCount: 0 };
  const sorted = [...readings].sort((a, b) => a.tsMs - b.tsMs);
  let total = 0;
  let gapCount = 0;
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    const dtMs = curr.tsMs - prev.tsMs;
    if (dtMs <= 0) continue;
    if (dtMs > maxGapMs) {
      gapCount += 1;
      continue; // gaps flagged, not interpolated
    }
    const exA = Math.max(0, prev.tempC - limitC);
    const exB = Math.max(0, curr.tempC - limitC);
    const hours = dtMs / (1000 * 60 * 60);
    total += ((exA + exB) / 2) * hours;
  }
  return { degreeHours: round2(total), gapCount };
}

/** Mortality spike alert rule with floor (MASTER.md E14) */
export function isMortalitySpike(
  todayDead: number,
  trailing7DayAvg: number,
  aliveBirds: number,
): boolean {
  const floor = Math.max(3, Math.ceil(aliveBirds * 0.0005)); // 0.05% or 3 birds
  if (todayDead < floor) return false;
  return todayDead > trailing7DayAvg * 2;
}

/** Sensor disagreement rule (MASTER.md §8.2 #8): bird-safe uses higher temp if diff > 2°C */
export function resolveSensorAverage(tempsC: number[]): {
  effectiveTempC: number | null;
  disagreementWarning: boolean;
  spreadC: number;
} {
  const valid = tempsC.filter((t) => Number.isFinite(t) && t >= -10 && t <= 60);
  if (valid.length === 0) return { effectiveTempC: null, disagreementWarning: false, spreadC: 0 };
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const spreadC = round2(max - min);
  if (spreadC > 2) {
    return { effectiveTempC: round2(max), disagreementWarning: true, spreadC };
  }
  const avg = valid.reduce((a, b) => a + b, 0) / valid.length;
  return { effectiveTempC: round2(avg), disagreementWarning: false, spreadC };
}

/** Profile age-advance (day 1 = placement date, Asia/Kolkata calendar date) */
export function computeBatchDayAge(placementDate: string, todayLocalDate?: string): number {
  const ref = todayLocalDate ?? formatLocalDateIST(new Date());
  const p = Date.parse(`${placementDate}T00:00:00Z`);
  const t = Date.parse(`${ref}T00:00:00Z`);
  if (!Number.isFinite(p) || !Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((t - p) / (1000 * 60 * 60 * 24)) + 1);
}

export function formatLocalDateIST(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/** LTTB (Largest-Triangle-Three-Buckets) downsampling for charts (MASTER.md §8.2 #9) */
export function lttbDownsample<T extends { x: number; y: number }>(data: T[], threshold: number): T[] {
  if (threshold >= data.length || threshold <= 2) return data;
  const sampled: T[] = [data[0]!];
  const every = (data.length - 2) / (threshold - 2);
  let a = 0;

  for (let i = 0; i < threshold - 2; i++) {
    const avgRangeStart = Math.floor((i + 1) * every) + 1;
    const avgRangeEnd = Math.min(Math.floor((i + 2) * every) + 1, data.length);
    let avgX = 0;
    let avgY = 0;
    const avgRangeLength = avgRangeEnd - avgRangeStart;
    for (let j = avgRangeStart; j < avgRangeEnd; j++) {
      avgX += data[j]!.x;
      avgY += data[j]!.y;
    }
    avgX /= avgRangeLength || 1;
    avgY /= avgRangeLength || 1;

    const rangeOffs = Math.floor(i * every) + 1;
    const rangeTo = Math.min(Math.floor((i + 1) * every) + 1, data.length - 1);
    const pointA = data[a]!;
    let maxArea = -1;
    let nextA = rangeOffs;
    for (let j = rangeOffs; j < rangeTo; j++) {
      const pt = data[j]!;
      const area = Math.abs(
        (pointA.x - avgX) * (pt.y - pointA.y) - (pointA.x - pt.x) * (avgY - pointA.y),
      );
      if (area > maxArea) {
        maxArea = area;
        nextA = j;
      }
    }
    sampled.push(data[nextA]!);
    a = nextA;
  }
  sampled.push(data[data.length - 1]!);
  return sampled;
}

/** Format Indian currency from integer paise */
export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

/** Format Indian grouped numbers */
export function formatIndianNumber(val: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: maxFractionDigits }).format(val);
}

/** Anti-replay sequence check (64-bit sliding bitmap window, MASTER.md §8.2 #3) */
export function checkAntiReplay(
  maxSeq: number,
  bitmapHex: string,
  incomingSeq: number,
): { accept: boolean; reason: 'ok' | 'duplicate' | 'too_old'; nextMaxSeq: number; nextBitmapHex: string } {
  const WINDOW = 64n;
  let bitmap = BigInt(`0x${bitmapHex || '0'}`);

  if (maxSeq < 0) {
    return { accept: true, reason: 'ok', nextMaxSeq: incomingSeq, nextBitmapHex: '1' };
  }
  if (incomingSeq > maxSeq) {
    const shift = BigInt(incomingSeq - maxSeq);
    if (shift >= WINDOW) {
      bitmap = 1n;
    } else {
      bitmap = ((bitmap << shift) | 1n) & ((1n << WINDOW) - 1n);
    }
    return { accept: true, reason: 'ok', nextMaxSeq: incomingSeq, nextBitmapHex: bitmap.toString(16) };
  }
  const diff = BigInt(maxSeq - incomingSeq);
  if (diff >= WINDOW) {
    return { accept: false, reason: 'too_old', nextMaxSeq: maxSeq, nextBitmapHex: bitmap.toString(16) };
  }
  const mask = 1n << diff;
  if ((bitmap & mask) !== 0n) {
    return { accept: false, reason: 'duplicate', nextMaxSeq: maxSeq, nextBitmapHex: bitmap.toString(16) };
  }
  bitmap |= mask;
  return { accept: true, reason: 'ok', nextMaxSeq: maxSeq, nextBitmapHex: bitmap.toString(16) };
}
