import { searchSupportKb } from './support.js';
import { createSupportMatcher } from './support-matcher.js';
import { SUPPORT_EVAL_DATA, type EvalQuery } from './support-eval-data.js';

function evalOld(rows: EvalQuery[]) {
  const inScope = rows.filter((r) => r.expectedIssueId !== null);
  const urgent = rows.filter((r) => r.kind === 'urgent');
  const oos = rows.filter((r) => r.kind === 'oos');
  let top1 = 0;
  let top3 = 0;
  let urgentHit = 0;
  let oosOk = 0;
  const fails: string[] = [];

  for (const r of inScope) {
    const m = searchSupportKb(r.query, 3).map((x) => x.id);
    const ok = [r.expectedIssueId!, ...(r.acceptableIds ?? [])];
    if (m[0] && ok.includes(m[0])) top1 += 1;
    if (m.some((id) => ok.includes(id))) top3 += 1;
    else fails.push(`  [OLD MISS] (${r.kind}) "${r.query}" exp=${r.expectedIssueId} got=[${m.join(', ')}]`);
  }
  for (const r of urgent) {
    const m = searchSupportKb(r.query, 3).map((x) => x.id);
    if (m[0] === r.expectedIssueId) urgentHit += 1;
  }
  for (const r of oos) {
    const m = searchSupportKb(r.query, 3);
    if (m.length === 0) oosOk += 1;
  }
  return {
    top1Pct: (100 * top1) / Math.max(1, inScope.length),
    top3Pct: (100 * top3) / Math.max(1, inScope.length),
    urgentPct: (100 * urgentHit) / Math.max(1, urgent.length),
    oosPct: (100 * oosOk) / Math.max(1, oos.length),
    fails,
  };
}

function evalNew(rows: EvalQuery[]) {
  const matcher = createSupportMatcher();
  const inScope = rows.filter((r) => r.expectedIssueId !== null);
  const urgent = rows.filter((r) => r.kind === 'urgent');
  const oos = rows.filter((r) => r.kind === 'oos');
  let top1 = 0;
  let top3 = 0;
  let urgentHit = 0;
  let oosOk = 0;
  const latencies: number[] = [];
  const fails: string[] = [];

  for (const r of rows) {
    const res = matcher.match(r.query, r.contextPath ? { pageUrl: r.contextPath } : undefined);
    latencies.push(res.latencyMs);
    if (r.expectedIssueId !== null) {
      const ids = res.ranked.map((x) => x.issue.id);
      const ok = [r.expectedIssueId, ...(r.acceptableIds ?? [])];
      if (ids[0] && ok.includes(ids[0]) && res.tier !== 'low') top1 += 1;
      else if (r.kind === 'urgent' && res.tier === 'urgent' && ok.includes(res.primary?.id ?? '')) top1 += 1;
      else if (ids[0] && ok.includes(ids[0])) {
        // predicted right issue but confidence dropped to low
      }
      const top3Ids = res.tier === 'low' ? [] : ids.slice(0, 3);
      if (top3Ids.some((id) => ok.includes(id))) top3 += 1;
      else {
        fails.push(
          `  [NEW MISS] (${r.kind}/${res.tier}) "${r.query}" exp=${r.expectedIssueId} top=[${res.ranked
            .slice(0, 3)
            .map((x) => `${x.issue.id}:${x.score.toFixed(2)}`)
            .join(', ')}]`,
        );
      }
      if (r.kind === 'urgent') {
        if (res.tier === 'urgent' && res.primary?.id === r.expectedIssueId) urgentHit += 1;
        else {
          fails.push(`  [URGENT FAIL] "${r.query}" tier=${res.tier} got=${res.primary?.id}`);
        }
      }
    } else {
      if (res.tier === 'low' && res.offerTicket) oosOk += 1;
      else {
        fails.push(
          `  [OOS FALSE POS] (${res.tier}) "${r.query}" got=[${res.ranked
            .slice(0, 2)
            .map((x) => `${x.issue.id}:${x.score.toFixed(2)}`)
            .join(', ')}]`,
        );
      }
    }
  }

  latencies.sort((a, b) => a - b);
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;

  return {
    top1Pct: (100 * top1) / Math.max(1, inScope.length),
    top3Pct: (100 * top3) / Math.max(1, inScope.length),
    urgentPct: (100 * urgentHit) / Math.max(1, urgent.length),
    oosPct: (100 * oosOk) / Math.max(1, oos.length),
    p95Ms: p95,
    fails,
  };
}

for (const split of ['dev', 'heldout'] as const) {
  const rows = SUPPORT_EVAL_DATA.filter((r) => r.split === split);
  const oldM = evalOld(rows);
  const newM = evalNew(rows);
  console.log(`\n=== SPLIT: ${split.toUpperCase()} (${rows.length} queries) ===`);
  console.log(
    `OLD | Top1: ${oldM.top1Pct.toFixed(1)}% | Top3: ${oldM.top3Pct.toFixed(1)}% | Urgent: ${oldM.urgentPct.toFixed(1)}% | OOS: ${oldM.oosPct.toFixed(1)}%`,
  );
  console.log(
    `NEW | Top1: ${newM.top1Pct.toFixed(1)}% | Top3: ${newM.top3Pct.toFixed(1)}% | Urgent: ${newM.urgentPct.toFixed(1)}% | OOS: ${newM.oosPct.toFixed(1)}% | p95: ${newM.p95Ms}ms`,
  );
  if (newM.fails.length > 0) {
    console.log(`Failures (${newM.fails.length}):`);
    for (const f of newM.fails.slice(0, 20)) console.log(f);
  }
}
