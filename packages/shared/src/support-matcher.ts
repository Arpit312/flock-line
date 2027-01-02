import {
  getContextCategoryForPath,
  getIssueById,
  SUPPORT_KB,
  type SupportCategoryId,
  type SupportIssue,
} from './support.js';
import { SUPPORT_ISSUE_EXAMPLES } from './support-examples.js';

export interface ApprovedPhrase {
  phrase: string;
  issueId: string;
}

export interface MatchContext {
  pageUrl?: string;
  shedCount?: number;
  deviceCount?: number;
  batchCount?: number;
  openAlertCount?: number;
}

export interface MatcherConfig {
  bm25Weight: number;
  charNgramWeight: number;
  bm25K1: number;
  bm25B: number;
  charNMin: number;
  charNMax: number;
  pageContextBoost: number;
  dataContextBoost: number;
  highThreshold: number;
  clearMargin: number;
  mediumThreshold: number;
}

export const DEFAULT_MATCHER_CONFIG: MatcherConfig = {
  bm25Weight: 0.6,
  charNgramWeight: 0.4,
  bm25K1: 1.2,
  bm25B: 0.75,
  charNMin: 3,
  charNMax: 5,
  pageContextBoost: 0.08,
  dataContextBoost: 0.04,
  highThreshold: 0.62,
  clearMargin: 0.14,
  mediumThreshold: 0.42,
};

export type MatchDecisionTier = 'urgent' | 'high' | 'medium' | 'low';

export interface RankedMatch {
  issue: SupportIssue;
  /** Internal ranking score (never show percentages/numbers to end users) */
  score: number;
  bm25Score: number;
  ngramScore: number;
  contextBoost: number;
}

export interface MatchResult {
  tier: MatchDecisionTier;
  normalizedQuery: string;
  urgentRuleMatched?: string;
  primary: SupportIssue | null;
  topMatches: SupportIssue[];
  nextMatches: SupportIssue[];
  showCategories: boolean;
  offerTicket: boolean;
  ranked: RankedMatch[];
  latencyMs: number;
}

/**
 * Editable Hindi/Hinglish/typo synonym dictionary.
 * Negation words are NEVER dropped; they are normalized to canonical forms.
 */
export const SYNONYM_MAP: Record<string, string> = {
  // Negations (ALWAYS kept)
  nhi: 'not',
  nahi: 'not',
  nahin: 'not',
  nai: 'not',
  na: 'not',
  नहीं: 'not',
  नही: 'not',
  मत: 'not',
  cant: 'cannot',
  "can't": 'cannot',
  wont: 'willnot',
  "won't": 'willnot',
  didnt: 'not',
  doesnt: 'not',
  isnt: 'not',

  // Heat / Cold / Gas / Urgent
  garmi: 'heat',
  garam: 'heat',
  गर्मी: 'heat',
  गर्म: 'heat',
  thand: 'cold',
  thandi: 'cold',
  ठंड: 'cold',
  ठंडी: 'cold',
  badbu: 'smell',
  बदबू: 'smell',
  amonia: 'ammonia',
  अमोनिया: 'ammonia',
  गैस: 'gas',
  तापमान: 'temperature',
  temp: 'temperature',
  murgi: 'bird',
  murgiyon: 'bird',
  चूज़े: 'chick',
  chuzo: 'chick',
  chicks: 'chick',
  chicksen: 'chick',
  पक्षी: 'bird',
  पक्षियों: 'bird',
  mar: 'dying',
  mrityu: 'mortality',
  मर: 'dying',
  मृत्यु: 'mortality',
  bijli: 'power',
  बिजली: 'power',
  light: 'power',
  pani: 'water',
  paani: 'water',
  पानी: 'water',
  dana: 'feed',
  दाना: 'feed',
  khatam: 'empty',
  खत्म: 'empty',
  band: 'stopped',
  बंद: 'stopped',

  // Common product terms (HI / Hinglish / typos)
  pasword: 'password',
  passward: 'password',
  passwrd: 'password',
  पासवर्ड: 'password',
  गलत: 'wrong',
  galat: 'wrong',
  लॉगिन: 'login',
  लॉगआउट: 'logout',
  सेशन: 'session',
  seson: 'session',
  expir: 'expired',
  ओटीपी: 'otp',
  सस्पेंड: 'suspended',
  bhul: 'forgot',
  भूल: 'forgot',
  फार्म: 'farm',
  शेड: 'shed',
  डैशबोर्ड: 'dashboard',
  dashbord: 'dashboard',
  khali: 'empty',
  खाली: 'empty',
  चार्ट: 'chart',
  ग्राफ: 'graph',
  थ्रेशहोल्ड: 'threshold',
  threshld: 'threshold',
  बैच: 'batch',
  वज़न: 'weight',
  सेल: 'sale',
  लॉट: 'lot',
  लॉग: 'log',
  दैनिक: 'daily',
  अंडे: 'egg',
  खर्च: 'expense',
  अलर्ट: 'alert',
  alrt: 'alert',
  डिवाइस: 'device',
  ऑफ़लाइन: 'offline',
  क्लेम: 'claim',
  कोड: 'code',
  सीक्रेट: 'secret',
  प्रोफ़ाइल: 'profile',
  ब्रीड: 'breed',
  कर्व: 'curve',
  रिपोर्ट: 'report',
  सीएसवी: 'csv',
  एक्सेल: 'excel',
  ऑडिट: 'audit',
  हैश: 'hash',
  चेन: 'chain',
  भाषा: 'language',
  bhasha: 'language',
  हिंदी: 'hindi',
  अंग्रेज़ी: 'english',
  सेटिंग्स: 'settings',
  सनलाइट: 'sunlight',
  अनुमति: 'permission',
  टीम: 'team',
  रोल: 'role',
  वेबसाइट: 'website',
  धीमी: 'slow',
  मोबाइल: 'mobile',
  हैक: 'hack',
  अनधिकृत: 'unauthorized',
  लीक: 'leak',
  डेटा: 'data',
  सुझाव: 'suggestion',
  sujhav: 'suggestion',
  फीचर: 'feature',
  मदद: 'help',
  madad: 'help',
  onbording: 'onboarding',
  wizrd: 'wizard',
  bohot: 'very',
  bahot: 'very',
  bahut: 'very',
  बहुत: 'very',
};

const STOP_WORDS = new Set([
  'how',
  'what',
  'which',
  'when',
  'where',
  'who',
  'should',
  'would',
  'could',
  'give',
  'can',
  'you',
  'your',
  'want',
  'please',
  'kya',
  'aaj',
  'kaise',
  'kab',
  'kaha',
  'mujhe',
  'the',
  'is',
  'are',
  'am',
  'was',
  'were',
  'a',
  'an',
  'in',
  'on',
  'at',
  'to',
  'of',
  'for',
  'my',
  'me',
  'i',
  'and',
  'or',
  'hai',
  'hain',
  'ho',
  'ka',
  'ki',
  'ke',
  'ko',
  'se',
  'me',
  'mein',
  'par',
  'pe',
  'mera',
  'meri',
  'mere',
  'यह',
  'है',
  'हैं',
  'को',
  'से',
  'का',
  'की',
  'के',
  'में',
  'पर',
  'मेरा',
  'मेरी',
]);

/** Curated urgent safety phrases — evaluated BEFORE any scoring */
interface UrgentRule {
  name: string;
  issueId: 'urgent_climate_extreme' | 'urgent_mortality_power';
  patterns: RegExp[];
}

const URGENT_RULES: UrgentRule[] = [
  {
    name: 'heat_cold_gas',
    issueId: 'urgent_climate_extreme',
    patterns: [
      /\b(heat wave|heat stress|too hot|very hot|birds panting|panting|gasping|bahut heat|tez heat|excess heat)\b/i,
      /\b(heat)\b.*\b(shed|house|bird|chick|brooder|high|very|inside)\b/i,
      /\b(shed|house|bird|chick|brooder|high|very|inside)\b.*\b(heat)\b/i,
      /\b(extreme cold|too cold|very cold|shivering|chicks shivering|heater stopped|cold)\b.*\b(bird|chick|shed|brooder|very|too)\b/i,
      /\b(ammonia|nh3)\b/i,
      /\b(gas)\b.*\b(smell|strong|high|shed|house)\b/i,
      /\b(temperature)\b.*\b(danger|extreme|high|low|dropped|spike|wrong)\b/i,
    ],
  },
  {
    name: 'mortality_power_water_feed',
    issueId: 'urgent_mortality_power',
    patterns: [
      /\b(sudden|many|rapid|overnight|multiple)\b.*\b(mortality|dead|deaths?|dying)\b/i,
      /\b(bird|chick|hen)s?\b.*\b(dying|dead)\b/i,
      /\b(dying)\b.*\b(bird|chick|hen|sudden|rapid|fast|many)\b/i,
      /\b(power cut|power outage|no power|electricity outage|generator failed|generator not|inverter)\b/i,
      /\b(power)\b.*\b(stopped|cut|outage|gone|chali|off|fail)\b/i,
      /\b(no water|water stopped|water pump stopped|pipe dry|no drinking water|water.*stopped)\b/i,
      /\b(no feed|feed bin.*empty|feed.*empty|feed.*finished|dana.*empty)\b/i,
      /\b(emergency)\b/i,
    ],
  },
];

/** Normalise query: lowercase, preserve Devanagari, trim punctuation, map synonyms, KEEP negations. */
export function normalizeQuery(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\u0900-\u097F\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';
  const mapped = cleaned
    .split(' ')
    .map((tok) => SYNONYM_MAP[tok] ?? tok)
    .join(' ');
  return mapped.replace(/\s+/g, ' ').trim();
}

function tokenizeWords(normalized: string): string[] {
  if (!normalized) return [];
  return normalized
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function charNgrams(normalized: string, nMin: number, nMax: number): Map<string, number> {
  const counts = new Map<string, number>();
  const padded = ` ${normalized} `;
  for (let n = nMin; n <= nMax; n += 1) {
    if (padded.length < n) continue;
    for (let i = 0; i <= padded.length - n; i += 1) {
      const gram = padded.slice(i, i + n);
      if (gram.trim().length < 2) continue;
      counts.set(gram, (counts.get(gram) ?? 0) + 1);
    }
  }
  return counts;
}

/** Strip phone numbers, emails, passwords, OTPs, and secret tokens before storing unmatched queries. */
export function redactPii(raw: string): string {
  return raw
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
    .replace(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[PHONE]')
    .replace(/\b\d{10,15}\b/g, '[NUMBER]')
    .replace(/(?:password|pwd|pass|otp|pin|secret|token|key)\s*[:=]\s*\S+/gi, '[REDACTED_SECRET]')
    .replace(/\b[a-f0-9]{24,}\b/gi, '[HEX_TOKEN]')
    .trim()
    .slice(0, 400);
}

interface IndexedDoc {
  issue: SupportIssue;
  wordFreq: Map<string, number>;
  wordLen: number;
  ngramVec: Map<string, number>;
  ngramNorm: number;
}

export interface SupportMatcher {
  match: (rawQuery: string, context?: MatchContext) => MatchResult;
  getDocumentCount: () => number;
}

export function createSupportMatcher(
  approvedPhrases: ApprovedPhrase[] = [],
  customConfig: Partial<MatcherConfig> = {},
): SupportMatcher {
  const config: MatcherConfig = { ...DEFAULT_MATCHER_CONFIG, ...customConfig };

  // Group approved phrases by issueId
  const extraByIssue = new Map<string, string[]>();
  for (const ap of approvedPhrases) {
    if (!ap.phrase.trim()) continue;
    const list = extraByIssue.get(ap.issueId) ?? [];
    list.push(ap.phrase);
    extraByIssue.set(ap.issueId, list);
  }

  // Build document representations
  const rawDocs = SUPPORT_KB.map((issue) => {
    const examples = SUPPORT_ISSUE_EXAMPLES[issue.id] ?? [];
    const extras = extraByIssue.get(issue.id) ?? [];
    const fullText = [
      issue.title.en,
      issue.title.hi,
      issue.symptoms.en,
      issue.symptoms.hi,
      ...issue.keywords,
      ...examples,
      ...extras,
    ].join(' ');
    const norm = normalizeQuery(fullText);
    const words = tokenizeWords(norm);
    const wordFreq = new Map<string, number>();
    for (const w of words) wordFreq.set(w, (wordFreq.get(w) ?? 0) + 1);
    const ngrams = charNgrams(norm, config.charNMin, config.charNMax);
    return { issue, wordFreq, wordLen: words.length || 1, rawNgrams: ngrams };
  });

  const N = rawDocs.length;
  const avgDocLen = rawDocs.reduce((acc, d) => acc + d.wordLen, 0) / Math.max(1, N);

  // Word DF for BM25
  const wordDf = new Map<string, number>();
  for (const doc of rawDocs) {
    for (const w of doc.wordFreq.keys()) wordDf.set(w, (wordDf.get(w) ?? 0) + 1);
  }

  // N-gram IDF for TF-IDF cosine
  const ngramDf = new Map<string, number>();
  for (const doc of rawDocs) {
    for (const g of doc.rawNgrams.keys()) ngramDf.set(g, (ngramDf.get(g) ?? 0) + 1);
  }
  const ngramIdf = (g: string) => Math.log((N + 1) / ((ngramDf.get(g) ?? 0) + 1)) + 1;

  const docs: IndexedDoc[] = rawDocs.map((d) => {
    const vec = new Map<string, number>();
    let sqSum = 0;
    for (const [g, count] of d.rawNgrams.entries()) {
      const w = (1 + Math.log(count)) * ngramIdf(g);
      vec.set(g, w);
      sqSum += w * w;
    }
    return {
      issue: d.issue,
      wordFreq: d.wordFreq,
      wordLen: d.wordLen,
      ngramVec: vec,
      ngramNorm: Math.sqrt(sqSum) || 1,
    };
  });

  function checkUrgent(normalized: string): { ruleName: string; issue: SupportIssue } | null {
    // Do not bypass to urgent for explicit software/alert questions mentioning temperature
    const isSoftwareQuestion =
      /\b(chart|graph|threshold|csv|report|export|audit|alert|notification|settings)\b/.test(normalized) &&
      !/\b(panting|dying|dead|outage|cut|stopped|empty|emergency|ammonia|gas|shivering)\b/.test(normalized);
    if (isSoftwareQuestion) return null;

    for (const rule of URGENT_RULES) {
      if (rule.patterns.some((re) => re.test(normalized))) {
        const issue = getIssueById(rule.issueId);
        if (issue) return { ruleName: rule.name, issue };
      }
    }
    return null;
  }

  function computeContextBoost(issue: SupportIssue, context?: MatchContext): number {
    if (!context) return 0;
    let boost = 0;
    const pageCat: SupportCategoryId | null = context.pageUrl
      ? getContextCategoryForPath(context.pageUrl)
      : null;
    if (pageCat && issue.category === pageCat) {
      boost += config.pageContextBoost;
    }
    if (context.shedCount === 0 && (issue.id === 'dash_empty' || issue.id === 'setup_wizard')) {
      boost += config.dataContextBoost;
    }
    if (context.deviceCount === 0 && issue.id === 'device_provision') {
      boost += config.dataContextBoost;
    }
    if ((context.openAlertCount ?? 0) > 0 && issue.id === 'alert_lifecycle') {
      boost += config.dataContextBoost;
    }
    return boost;
  }

  function match(rawQuery: string, context?: MatchContext): MatchResult {
    const start = Date.now();
    const normalized = normalizeQuery(rawQuery);
    if (!normalized) {
      return {
        tier: 'low',
        normalizedQuery: '',
        primary: null,
        topMatches: [],
        nextMatches: [],
        showCategories: true,
        offerTicket: true,
        ranked: [],
        latencyMs: Date.now() - start,
      };
    }

    // 1. Urgent rules always run FIRST and bypass scoring
    const urgent = checkUrgent(normalized);
    if (urgent) {
      return {
        tier: 'urgent',
        normalizedQuery: normalized,
        urgentRuleMatched: urgent.ruleName,
        primary: urgent.issue,
        topMatches: [urgent.issue],
        nextMatches: SUPPORT_KB.filter((i) => i.urgentSafety && i.id !== urgent.issue.id),
        showCategories: false,
        offerTicket: true,
        ranked: [
          {
            issue: urgent.issue,
            score: 1,
            bm25Score: 1,
            ngramScore: 1,
            contextBoost: 0,
          },
        ],
        latencyMs: Date.now() - start,
      };
    }

    // 2. Hybrid BM25 (words) + TF-IDF Cosine (char 3-5 grams)
    const qWords = tokenizeWords(normalized);
    const qNgrams = charNgrams(normalized, config.charNMin, config.charNMax);
    const qVec = new Map<string, number>();
    let qSq = 0;
    for (const [g, count] of qNgrams.entries()) {
      if (!ngramDf.has(g)) continue;
      const w = (1 + Math.log(count)) * ngramIdf(g);
      qVec.set(g, w);
      qSq += w * w;
    }
    const qNorm = Math.sqrt(qSq) || 1;

    const rawScores = docs.map((doc) => {
      // BM25 sum + matched token coverage
      let bm25 = 0;
      let matchedWords = 0;
      for (const w of qWords) {
        const tf = doc.wordFreq.get(w) ?? 0;
        if (tf === 0) continue;
        matchedWords += 1;
        const df = wordDf.get(w) ?? 0;
        const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
        const denom = tf + config.bm25K1 * (1 - config.bm25B + (config.bm25B * doc.wordLen) / avgDocLen);
        bm25 += idf * ((tf * (config.bm25K1 + 1)) / denom);
      }
      const coverage = qWords.length > 0 ? matchedWords / qWords.length : 0;

      // Char n-gram cosine similarity (already 0..1)
      let dot = 0;
      for (const [g, qw] of qVec.entries()) {
        const dw = doc.ngramVec.get(g);
        if (dw) dot += qw * dw;
      }
      const cosine = dot / (qNorm * doc.ngramNorm);

      return { doc, bm25, cosine, matchedWords, coverage };
    });

    // Normalise BM25 and cosine to 0–1 (preserving low absolute relevance for OOS)
    const maxBm25 = Math.max(...rawScores.map((r) => r.bm25), 0);
    const maxCos = Math.max(...rawScores.map((r) => r.cosine), 0);

    const ranked: RankedMatch[] = rawScores
      .map((r) => {
        const bm25Norm = maxBm25 > 0 ? Math.min(1, r.bm25 / maxBm25) : 0;
        const cosNorm = maxCos > 0 ? Math.min(1, r.cosine / maxCos) : 0;
        // Require real semantic coverage or strong char-ngram similarity so 1-word OOS hits stay low
        const strongEnough =
          r.cosine >= 0.16 ||
          r.matchedWords >= 2 ||
          (qWords.length === 1 && r.matchedWords === 1 && r.cosine >= 0.06);
        const rawStrength = strongEnough
          ? Math.min(1, Math.max(r.cosine * 4.2, Math.min(1, r.bm25 / 2.2) * (0.45 + 0.55 * r.coverage)))
          : Math.min(0.32, r.cosine * 2.5);
        const base =
          (config.bm25Weight * bm25Norm + config.charNgramWeight * cosNorm) * rawStrength;
        const ctxBoost = base > 0.18 ? computeContextBoost(r.doc.issue, context) : 0;
        return {
          issue: r.doc.issue,
          score: Math.min(1, base + ctxBoost),
          bm25Score: bm25Norm,
          ngramScore: cosNorm,
          contextBoost: ctxBoost,
        };
      })
      .sort((a, b) => b.score - a.score);

    const top1 = ranked[0];
    const top2 = ranked[1];
    const s1 = top1?.score ?? 0;
    const s2 = top2?.score ?? 0;

    if (top1 && s1 >= config.highThreshold && s1 - s2 >= config.clearMargin) {
      return {
        tier: 'high',
        normalizedQuery: normalized,
        primary: top1.issue,
        topMatches: [top1.issue],
        nextMatches: ranked.slice(1, 4).filter((x) => x.score >= 0.15).map((x) => x.issue),
        showCategories: false,
        offerTicket: false,
        ranked: ranked.slice(0, 5),
        latencyMs: Date.now() - start,
      };
    }

    if (top1 && s1 >= config.mediumThreshold) {
      return {
        tier: 'medium',
        normalizedQuery: normalized,
        primary: top1.issue,
        topMatches: ranked.slice(0, 3).map((x) => x.issue),
        nextMatches: ranked.slice(3, 5).filter((x) => x.score >= 0.15).map((x) => x.issue),
        showCategories: false,
        offerTicket: true,
        ranked: ranked.slice(0, 5),
        latencyMs: Date.now() - start,
      };
    }

    return {
      tier: 'low',
      normalizedQuery: normalized,
      primary: null,
      topMatches: [],
      nextMatches: ranked.slice(0, 3).filter((x) => x.score >= 0.18).map((x) => x.issue),
      showCategories: true,
      offerTicket: true,
      ranked: ranked.slice(0, 5),
      latencyMs: Date.now() - start,
    };
  }

  return {
    match,
    getDocumentCount: () => docs.length,
  };
}

let defaultMatcherInstance: SupportMatcher | null = null;
export function getDefaultSupportMatcher(): SupportMatcher {
  if (!defaultMatcherInstance) {
    defaultMatcherInstance = createSupportMatcher();
  }
  return defaultMatcherInstance;
}
