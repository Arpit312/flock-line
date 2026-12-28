import {
  computeAliveBirds,
  computeBatchDayAge,
  computeEpef,
  computeFeedPerEggGrams,
  computeFinalFcr,
  computeHenDayPct,
  computeLivabilityPct,
  computeMortalityPct,
  computeWaterFeedRatio,
  estimateBirdWeightGrams,
  round2,
  type StdCurvePoint,
} from '@poultry/shared';
import {
  BatchModel,
  LogEntryModel,
  ProfileModel,
  SaleLotModel,
  WeightSampleModel,
} from '../models/index.js';

export async function computeBatchKpis(farmId: string, batchId: string) {
  const batch = await BatchModel.findOne({ _id: batchId, farmId }).lean<any>();
  if (!batch) return null;

  const [logs, weights, sales, profile] = await Promise.all([
    LogEntryModel.find({ farmId, batchId }).lean<any[]>(),
    WeightSampleModel.find({ farmId, batchId }).sort({ dayAge: 1 }).lean<any[]>(),
    SaleLotModel.find({ farmId, batchId }).sort({ saleDate: 1 }).lean<any[]>(),
    batch.profileId ? ProfileModel.findOne({ _id: batch.profileId, farmId }).lean<any>() : Promise.resolve(null),
  ]);

  let mortalityCount = 0;
  let cullCount = 0;
  let totalFeedGrams = 0;
  let totalWaterLiters = 0;
  let totalEggs = 0;
  let totalCrackedEggs = 0;
  let totalExpensePaise = 0;

  for (const l of logs) {
    switch (l.type) {
      case 'mortality':
        mortalityCount += l.valueInt;
        break;
      case 'cull':
        cullCount += l.valueInt;
        break;
      case 'feed_manual':
        totalFeedGrams += l.valueInt;
        break;
      case 'water_manual':
        totalWaterLiters += l.valueInt;
        break;
      case 'egg_collection':
        totalEggs += l.valueInt;
        totalCrackedEggs += l.crackedEggs ?? 0;
        break;
      case 'expense':
        totalExpensePaise += l.valueInt;
        break;
    }
  }

  const soldCount = sales.reduce((a, s) => a + s.birdsCount, 0);
  const soldLiveWeightGrams = sales.reduce((a, s) => a + s.totalLiveWeightGrams, 0);
  const revenuePaise = sales.reduce(
    (a, s) => a + (s.ratePaisePerKg ? Math.round((s.totalLiveWeightGrams / 1000) * s.ratePaisePerKg) : 0),
    0,
  );
  const chickTotalPaise = batch.chickCostPaisePerBird ? batch.chickCostPaisePerBird * batch.placedCount : 0;
  const totalCostPaise = totalExpensePaise + chickTotalPaise;

  const aliveBirds = computeAliveBirds(batch.placedCount, mortalityCount, cullCount, soldCount);
  const mortalityPct = computeMortalityPct(batch.placedCount, mortalityCount, cullCount);
  const livabilityPct = computeLivabilityPct(batch.placedCount, mortalityCount, cullCount);
  const dayAge = computeBatchDayAge(batch.placementDate);

  const curve: StdCurvePoint[] = profile?.curve ?? [];
  const weightEst = estimateBirdWeightGrams(
    dayAge,
    weights.map((w) => ({ dayAge: w.dayAge, avgWeightGrams: w.avgWeightGrams })),
    curve,
  );

  // Final FCR if sold, else in-batch estimate using biomass
  const finalFcr = computeFinalFcr(totalFeedGrams, soldLiveWeightGrams);
  const estimatedBiomassGrams =
    weightEst.grams !== null ? aliveBirds * weightEst.grams + soldLiveWeightGrams : null;
  const estimatedFcr =
    finalFcr === null && estimatedBiomassGrams && totalFeedGrams > 0
      ? round2(totalFeedGrams / estimatedBiomassGrams)
      : null;

  const activeFcr = finalFcr ?? estimatedFcr;
  const fcrKind = finalFcr !== null ? 'measured' : estimatedFcr !== null ? 'estimated' : 'missing';

  const avgSoldWeight = soldCount > 0 ? Math.round(soldLiveWeightGrams / soldCount) : weightEst.grams;
  const epef =
    livabilityPct !== null && avgSoldWeight && activeFcr
      ? computeEpef(livabilityPct, avgSoldWeight, dayAge, activeFcr)
      : null;

  const waterFeedRatio = computeWaterFeedRatio(totalWaterLiters, totalFeedGrams / 1000);
  const latestWeight = weights.length > 0 ? weights[weights.length - 1] : null;

  // Target point for current age from profile
  const targetPoint = curve.length
    ? curve.reduce((prev, curr) =>
        Math.abs(curr.day - dayAge) < Math.abs(prev.day - dayAge) ? curr : prev,
      )
    : null;

  // Advisories (min-data rules per MASTER.md §8.1)
  const advisories: Array<{ level: 'info' | 'warning'; titleEn: string; titleHi: string; detailEn: string; detailHi: string }> = [];
  if (weights.length === 0 && dayAge >= 7) {
    advisories.push({
      level: 'info',
      titleEn: 'Add a weight sample',
      titleHi: 'वज़न सैंपल जोड़ें',
      detailEn: 'In-batch FCR is currently missing or relies on standard curve estimates. Weigh 20–50 birds to measure real FCR.',
      detailHi: 'सटीक FCR मापने के लिए 20–50 पक्षियों का वज़न सैंपल दर्ज करें।',
    });
  }
  if (waterFeedRatio !== null && (waterFeedRatio < 1.6 || waterFeedRatio > 2.4)) {
    advisories.push({
      level: 'warning',
      titleEn: 'Water:Feed ratio outside typical band (1.8–2.2)',
      titleHi: 'पानी:दाना अनुपात सामान्य सीमा (1.8–2.2) से बाहर',
      detailEn: `Current ratio is ${waterFeedRatio}. Check drinker pressure, leaks, or ambient heat stress.`,
      detailHi: `वर्तमान अनुपात ${waterFeedRatio} है। ड्रिंकर प्रेशर, लीकेज या गर्मी की जाँच करें।`,
    });
  }

  return {
    batchId: String(batch._id),
    name: batch.name,
    birdType: batch.birdType,
    breed: batch.breed,
    status: batch.status,
    placementDate: batch.placementDate,
    dayAge,
    placedCount: batch.placedCount,
    aliveBirds,
    mortalityCount,
    cullCount,
    soldCount,
    mortalityPct,
    livabilityPct,
    totalFeedKg: round2(totalFeedGrams / 1000),
    totalWaterLiters,
    waterFeedRatio,
    totalEggs: batch.birdType === 'layer' ? totalEggs : null,
    crackedEggsPct: batch.birdType === 'layer' && totalEggs > 0 ? round2((totalCrackedEggs / totalEggs) * 100) : null,
    henDayPct: batch.birdType === 'layer' ? computeHenDayPct(totalEggs, aliveBirds) : null,
    feedPerEggGrams: batch.birdType === 'layer' ? computeFeedPerEggGrams(totalFeedGrams, totalEggs) : null,
    fcr: {
      value: activeFcr,
      kind: fcrKind,
      formula: fcrKind === 'measured'
        ? 'totalFeedKg / soldLiveWeightKg'
        : 'totalFeedKg / (aliveBirds × estimatedAvgWeight + soldLiveWeight)',
      inputs: {
        totalFeedKg: round2(totalFeedGrams / 1000),
        soldLiveWeightKg: round2(soldLiveWeightGrams / 1000),
        estimatedAvgWeightGrams: weightEst.grams,
        weightSource: weightEst.source,
      },
    },
    avgWeight: {
      grams: weightEst.grams,
      source: weightEst.source,
      lastSampleUniformityPct: latestWeight?.uniformityPct ?? null,
      lastSampleCvPct: latestWeight?.cvPct ?? null,
    },
    epef: {
      value: epef,
      kind: fcrKind,
      formula: '(livability% × avgLiveWeightKg × 100) / (ageDays × FCR)',
    },
    economics: {
      totalCostPaise: totalCostPaise > 0 ? totalCostPaise : null,
      revenuePaise: revenuePaise > 0 ? revenuePaise : null,
      marginPaise: revenuePaise > 0 && totalCostPaise > 0 ? revenuePaise - totalCostPaise : null,
      costPerKgPaise:
        totalCostPaise > 0 && soldLiveWeightGrams > 0
          ? Math.round(totalCostPaise / (soldLiveWeightGrams / 1000))
          : null,
    },
    target: targetPoint,
    profileVerified: profile?.verified ?? false,
    profileName: profile?.name ?? null,
    weightSampleCount: weights.length,
    saleLotsCount: sales.length,
    advisories,
  };
}
