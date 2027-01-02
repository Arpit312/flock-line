import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSupportMatcher,
  normalizeQuery,
  redactPii,
} from './support-matcher.js';
import { SUPPORT_ISSUE_EXAMPLES } from './support-examples.js';
import { SUPPORT_KB } from './support.js';

test('every SUPPORT_KB issue has at least 10 curated example phrases', () => {
  for (const issue of SUPPORT_KB) {
    const list = SUPPORT_ISSUE_EXAMPLES[issue.id] ?? [];
    assert.ok(
      list.length >= 10,
      `Issue ${issue.id} has only ${list.length} examples (need >= 10)`,
    );
  }
});

test('normalizer preserves Devanagari, maps Hinglish synonyms, and keeps negation words', () => {
  const n1 = normalizeQuery('login nhi ho raha!');
  assert.ok(n1.includes('not'), `Expected negation "not" in "${n1}"`);
  assert.ok(n1.includes('login'));

  const n2 = normalizeQuery('शेड में बहुत गर्मी है');
  assert.ok(n2.includes('heat'), `Expected "heat" synonym in "${n2}"`);
  assert.ok(n2.includes('shed'), `Expected "shed" synonym in "${n2}"`);

  const n3 = normalizeQuery('pasword galat nahi hai');
  assert.ok(n3.includes('password'));
  assert.ok(n3.includes('wrong'));
  assert.ok(n3.includes('not'));
});

test('urgent rules bypass scoring immediately', () => {
  const matcher = createSupportMatcher();
  const r1 = matcher.match('bahut garmi hai shed me birds panting');
  assert.equal(r1.tier, 'urgent');
  assert.equal(r1.primary?.id, 'urgent_climate_extreme');

  const r2 = matcher.match('bijli chali gayi fan band ho gaye');
  assert.equal(r2.tier, 'urgent');
  assert.equal(r2.primary?.id, 'urgent_mortality_power');
});

test('PII redactor strips emails, phones, and secrets', () => {
  const raw = 'Call me at 9876543210 or mail test.user@gmail.com password=MySecret123';
  const clean = redactPii(raw);
  assert.ok(!clean.includes('9876543210'));
  assert.ok(!clean.includes('test.user@gmail.com'));
  assert.ok(!clean.includes('MySecret123'));
  assert.ok(clean.includes('[PHONE]'));
  assert.ok(clean.includes('[EMAIL]'));
});

test('context boost helps disambiguate without overriding urgent rules', () => {
  const matcher = createSupportMatcher();
  const urgentWithCtx = matcher.match('ammonia gas very strong', { pageUrl: '/reports' });
  assert.equal(urgentWithCtx.tier, 'urgent');
  assert.equal(urgentWithCtx.primary?.id, 'urgent_climate_extreme');
});

test('admin-approved phrases dynamically improve matching', () => {
  const matcher = createSupportMatcher([
    { phrase: 'zorblox export glitch', issueId: 'report_csv' },
  ]);
  const res = matcher.match('zorblox export glitch');
  assert.equal(res.primary?.id, 'report_csv');
});
