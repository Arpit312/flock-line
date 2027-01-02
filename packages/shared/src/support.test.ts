import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getContextCategoryForPath,
  getIssueById,
  searchSupportKb,
  validateSupportKb,
} from './support.js';

test('support KB tree is valid with zero orphan or missing EN/HI fields', () => {
  const result = validateSupportKb();
  assert.equal(result.valid, true, result.errors.join('; '));
});

test('30+ English, Hindi and Hinglish queries match relevant issues or safe fallback', () => {
  const cases: Array<[string, string | null]> = [
    ['wrong password', 'acc_wrong_password'],
    ['login nahi ho raha', 'acc_wrong_password'],
    ['galat password', 'acc_wrong_password'],
    ['password bhul gaya', 'acc_otp_register'],
    ['otp nahi aaya', 'acc_otp_register'],
    ['session expired', 'acc_session_expired'],
    ['bar bar logout', 'acc_session_expired'],
    ['temperature galat', 'urgent_climate_extreme'],
    ['high temp', 'urgent_climate_extreme'],
    ['high ammonia', 'urgent_climate_extreme'],
    ['garmi', 'urgent_climate_extreme'],
    ['birds dying', 'urgent_mortality_power'],
    ['mar rahe', 'urgent_mortality_power'],
    ['power cut', 'urgent_mortality_power'],
    ['pani band', 'urgent_mortality_power'],
    ['dana khatam', 'urgent_mortality_power'],
    ['farm nahi ban raha', 'setup_wizard'],
    ['onboarding stuck', 'setup_wizard'],
    ['dashboard empty', 'dash_empty'],
    ['wrong farm', 'dash_empty'],
    ['chart nahi', 'shed_no_chart'],
    ['threshold error', 'shed_no_chart'],
    ['fcr blank', 'batch_fcr'],
    ['fcr galat', 'batch_fcr'],
    ['sale lot error', 'batch_fcr'],
    ['daily log save nahi ho raha', 'log_save'],
    ['alert nahi aa raha', 'alert_lifecycle'],
    ['device offline', 'device_provision'],
    ['claim code expired', 'device_provision'],
    ['csv nahi', 'report_csv'],
    ['audit hash chain', 'report_csv'],
    ['hindi language', 'settings_lang'],
    ['permission denied 403', 'team_forbidden'],
    ['mobile slow', 'perf_browser'],
    ['account hacked', 'security_incident'],
    ['zzzzunknownword12345', null],
  ];

  for (const [query, expectedId] of cases) {
    const matches = searchSupportKb(query, 3);
    if (expectedId === null) {
      assert.equal(matches.length, 0, `Expected empty fallback for "${query}"`);
    } else {
      assert.ok(matches.length >= 1, `Expected at least 1 match for "${query}"`);
      assert.ok(
        matches.some((m) => m.id === expectedId),
        `Expected "${expectedId}" in top 3 for "${query}", got: ${matches.map((m) => m.id).join(', ')}`,
      );
    }
  }
});

test('route context maps app pages to the right support category', () => {
  assert.equal(getContextCategoryForPath('/batches'), 'batches_fcr');
  assert.equal(getContextCategoryForPath('/sheds'), 'sheds_climate');
  assert.equal(getContextCategoryForPath('/devices'), 'devices');
  assert.equal(getContextCategoryForPath('/login'), 'account_login');
  assert.equal(getContextCategoryForPath('/'), null);
});

test('urgent issues have urgentSafety flag and reports audit maps high priority', () => {
  assert.equal(getIssueById('urgent_climate_extreme')?.urgentSafety, true);
  assert.equal(getIssueById('urgent_mortality_power')?.priority, 'urgent');
  assert.equal(getIssueById('report_csv')?.priority, 'high');
  assert.equal(getIssueById('security_incident')?.priority, 'urgent');
});
