import type { SupportCategoryId } from './support.js';

export interface EvalQuery {
  query: string;
  /** Expected primary issue ID, or null if out-of-scope */
  expectedIssueId: string | null;
  /** Optional secondary acceptable issue IDs for genuinely ambiguous/mixed queries */
  acceptableIds?: string[];
  kind: 'en' | 'hi' | 'hinglish' | 'typo' | 'short' | 'mixed' | 'negation' | 'urgent' | 'oos';
  split: 'dev' | 'heldout';
  contextPath?: string;
}

/**
 * 180 labelled queries: 126 dev (70%) + 54 held-out (30%).
 * Held-out queries MUST NEVER be copied into example phrases or hard-coded rules.
 */
export const SUPPORT_EVAL_DATA: EvalQuery[] = [
  // ── Urgent: Climate / Gas (dev) ────────────────────────────────────────────
  { query: 'shed temperature is dangerously high birds panting', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'dev' },
  { query: 'bahut tez garmi hai shed ke andar', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'dev' },
  { query: 'शेड में बहुत गर्मी है और पक्षी हाँफ रहे हैं', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'dev' },
  { query: 'amonia gas smell very strong inside house', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'dev' },
  { query: 'shed me bahut thandi ho gayi chicks shivering', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'dev' },
  { query: 'extreme cold temperature brooder dropped', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'dev' },
  { query: 'gas ki badbu aa rahi hai shed mein', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'dev' },
  { query: 'ammonia reading spiking high', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'dev' },
  { query: 'शेड में अमोनिया गैस बहुत ज़्यादा है', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'dev' },

  // ── Urgent: Mortality / Power / Water / Feed (dev) ─────────────────────────
  { query: 'sudden bird deaths overnight in shed 2', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'dev' },
  { query: 'achanak bahut murgi mar rahi hain', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'dev' },
  { query: 'अचानक पक्षी मर रहे हैं मदद करें', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'dev' },
  { query: 'power outage generator not starting fans stopped', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'dev' },
  { query: 'bijli chali gayi fan band ho gaye', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'dev' },
  { query: 'no drinking water in nipple line pipe dry', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'dev' },
  { query: 'pani band ho gaya hai shed mein', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'dev' },
  { query: 'बिजली चली गई है और पंखे बंद हैं', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'dev' },
  { query: 'feed bin completely empty birds have no dana', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'dev' },

  // ── Account: Wrong Password (dev) ──────────────────────────────────────────
  { query: 'invalid email or password when signing in', expectedIssueId: 'acc_wrong_password', kind: 'en', split: 'dev' },
  { query: 'login nahi ho raha galat password dikha raha', expectedIssueId: 'acc_wrong_password', kind: 'negation', split: 'dev' },
  { query: 'गलत पासवर्ड बता रहा है लॉगिन पेज पर', expectedIssueId: 'acc_wrong_password', kind: 'hi', split: 'dev' },
  { query: 'wrng pasword error on login', expectedIssueId: 'acc_wrong_password', kind: 'typo', split: 'dev' },
  { query: 'cant sign in with my mobile number', expectedIssueId: 'acc_wrong_password', kind: 'en', split: 'dev' },
  { query: 'password wrong', expectedIssueId: 'acc_wrong_password', kind: 'short', split: 'dev' },
  { query: 'meri id login nhi ho rhi', expectedIssueId: 'acc_wrong_password', kind: 'negation', split: 'dev' },

  // ── Account: Session Expired (dev) ─────────────────────────────────────────
  { query: 'app keeps logging me out every few minutes', expectedIssueId: 'acc_session_expired', kind: 'en', split: 'dev' },
  { query: 'session expired redirecting back to login', expectedIssueId: 'acc_session_expired', kind: 'en', split: 'dev' },
  { query: 'bar bar logout ho jata hai', expectedIssueId: 'acc_session_expired', kind: 'hinglish', split: 'dev' },
  { query: 'बार बार लॉगआउट हो रहा है', expectedIssueId: 'acc_session_expired', kind: 'hi', split: 'dev' },
  { query: 'unauthorized 401 session revoked', expectedIssueId: 'acc_session_expired', kind: 'en', split: 'dev' },
  { query: 'seson expir ho gaya', expectedIssueId: 'acc_session_expired', kind: 'typo', split: 'dev' },

  // ── Account: OTP / Register / Forgot / Suspended (dev) ─────────────────────
  { query: 'where is the register button to create new account', expectedIssueId: 'acc_otp_register', kind: 'en', split: 'dev' },
  { query: 'otp nahi aa raha phone pe', expectedIssueId: 'acc_otp_register', kind: 'negation', split: 'dev' },
  { query: 'forgot my password how to reset', expectedIssueId: 'acc_otp_register', kind: 'en', split: 'dev' },
  { query: 'मेरा अकाउंट सस्पेंड हो गया है', expectedIssueId: 'acc_otp_register', kind: 'hi', split: 'dev' },
  { query: 'password bhul gaya reset kaise karu', expectedIssueId: 'acc_otp_register', kind: 'hinglish', split: 'dev' },
  { query: 'new user signup disabled', expectedIssueId: 'acc_otp_register', kind: 'en', split: 'dev' },

  // ── Farm Setup (dev) ───────────────────────────────────────────────────────
  { query: 'onboarding wizard stuck cannot create farm', expectedIssueId: 'setup_wizard', kind: 'en', split: 'dev' },
  { query: 'naya farm kaise banaye setup nahi ho raha', expectedIssueId: 'setup_wizard', kind: 'negation', split: 'dev' },
  { query: 'नया फार्म सेटअप विज़ार्ड में अटक गया', expectedIssueId: 'setup_wizard', kind: 'hi', split: 'dev' },
  { query: 'capacity validation error during farm creation', expectedIssueId: 'setup_wizard', kind: 'en', split: 'dev' },
  { query: 'onbording form save nhi ho rha', expectedIssueId: 'setup_wizard', kind: 'typo', split: 'dev' },
  { query: 'setup farm', expectedIssueId: 'setup_wizard', kind: 'short', split: 'dev' },

  // ── Dashboard (dev) ────────────────────────────────────────────────────────
  { query: 'dashboard is completely empty showing zero sheds', expectedIssueId: 'dash_empty', kind: 'en', split: 'dev' },
  { query: 'home screen pe koi data nahi dikh raha', expectedIssueId: 'dash_empty', kind: 'negation', split: 'dev' },
  { query: 'डैशबोर्ड खाली है और गलत फार्म दिख रहा है', expectedIssueId: 'dash_empty', kind: 'hi', split: 'dev' },
  { query: 'dashbord showing wrong farm after login', expectedIssueId: 'dash_empty', kind: 'typo', split: 'dev' },
  { query: 'dashboard numbers not updating stale view', expectedIssueId: 'dash_empty', kind: 'en', split: 'dev' },
  { query: 'empty dashboard', expectedIssueId: 'dash_empty', kind: 'short', split: 'dev' },

  // ── Sheds & Climate (dev) ──────────────────────────────────────────────────
  { query: '24 hour climate graph is blank on sheds page', expectedIssueId: 'shed_no_chart', kind: 'en', split: 'dev' },
  { query: 'cannot save min max temperature threshold', expectedIssueId: 'shed_no_chart', kind: 'en', split: 'dev' },
  { query: 'shed chart nahi dikh raha', expectedIssueId: 'shed_no_chart', kind: 'negation', split: 'dev' },
  { query: 'शेड का थ्रेशहोल्ड सेव नहीं हो रहा', expectedIssueId: 'shed_no_chart', kind: 'hi', split: 'dev' },
  { query: 'temp threshld edit error on shed', expectedIssueId: 'shed_no_chart', kind: 'typo', split: 'dev' },
  { query: 'shed graph blank', expectedIssueId: 'shed_no_chart', kind: 'short', split: 'dev' },

  // ── Batches & FCR (dev) ────────────────────────────────────────────────────
  { query: 'fcr shows not entered for my broiler batch', expectedIssueId: 'batch_fcr', kind: 'en', split: 'dev' },
  { query: 'epef calculation looks completely wrong', expectedIssueId: 'batch_fcr', kind: 'en', split: 'dev' },
  { query: 'fcr galat aa raha hai batch mein', expectedIssueId: 'batch_fcr', kind: 'hinglish', split: 'dev' },
  { query: 'बैच का सेल लॉट सेव नहीं हो रहा', expectedIssueId: 'batch_fcr', kind: 'hi', split: 'dev' },
  { query: 'sale lot bird count exceeds alive birds', expectedIssueId: 'batch_fcr', kind: 'en', split: 'dev' },
  { query: 'cannot close batch after thinning', expectedIssueId: 'batch_fcr', kind: 'en', split: 'dev' },
  { query: 'fcr blank', expectedIssueId: 'batch_fcr', kind: 'short', split: 'dev' },

  // ── Daily Log (dev) ────────────────────────────────────────────────────────
  { query: 'daily log entry is not saving offline', expectedIssueId: 'log_save', kind: 'negation', split: 'dev' },
  { query: 'aaj ka feed aur mortality log save nahi ho raha', expectedIssueId: 'log_save', kind: 'hinglish', split: 'dev' },
  { query: 'दैनिक लॉग में अंडे और खर्च दर्ज नहीं हो रहे', expectedIssueId: 'log_save', kind: 'hi', split: 'dev' },
  { query: 'duplicate expense entry in daily logs', expectedIssueId: 'log_save', kind: 'en', split: 'dev' },
  { query: 'log sync failed after reconnecting internet', expectedIssueId: 'log_save', kind: 'en', split: 'dev' },
  { query: 'daily log', expectedIssueId: 'log_save', kind: 'short', split: 'dev' },

  // ── Alerts (dev) ───────────────────────────────────────────────────────────
  { query: 'not receiving alerts when shed crosses limit', expectedIssueId: 'alert_lifecycle', kind: 'negation', split: 'dev' },
  { query: 'cannot acknowledge or resolve old alert', expectedIssueId: 'alert_lifecycle', kind: 'en', split: 'dev' },
  { query: 'alert nahi aa raha hai phone par', expectedIssueId: 'alert_lifecycle', kind: 'hinglish', split: 'dev' },
  { query: 'बार बार एक ही झूठा अलर्ट आ रहा है', expectedIssueId: 'alert_lifecycle', kind: 'hi', split: 'dev' },
  { query: 'repeated false alerts notification', expectedIssueId: 'alert_lifecycle', kind: 'en', split: 'dev' },
  { query: 'alrt not coming', expectedIssueId: 'alert_lifecycle', kind: 'typo', split: 'dev' },

  // ── Devices (dev) ──────────────────────────────────────────────────────────
  { query: 'claim code expired when pairing device', expectedIssueId: 'device_provision', kind: 'en', split: 'dev' },
  { query: 'device is showing offline status', expectedIssueId: 'device_provision', kind: 'en', split: 'dev' },
  { query: 'invalid device secret 401 telemetry error', expectedIssueId: 'device_provision', kind: 'en', split: 'dev' },
  { query: 'डिवाइस ऑफ़लाइन दिख रहा है कनेक्ट कैसे करें', expectedIssueId: 'device_provision', kind: 'hi', split: 'dev' },
  { query: 'mqtt device claim nahi ho raha', expectedIssueId: 'device_provision', kind: 'negation', split: 'dev' },
  { query: 'how to revoke lost device credentials', expectedIssueId: 'device_provision', kind: 'en', split: 'dev' },

  // ── Profiles (dev) ─────────────────────────────────────────────────────────
  { query: 'breed target curve does not match bird day age', expectedIssueId: 'profile_curve', kind: 'en', split: 'dev' },
  { query: 'difference between draft and verified profile curve', expectedIssueId: 'profile_curve', kind: 'en', split: 'dev' },
  { query: 'ब्रीड कर्व और उम्र का लक्ष्य गलत दिख रहा है', expectedIssueId: 'profile_curve', kind: 'hi', split: 'dev' },
  { query: 'profile target weight mismatch', expectedIssueId: 'profile_curve', kind: 'en', split: 'dev' },
  { query: 'breed curve galat hai', expectedIssueId: 'profile_curve', kind: 'hinglish', split: 'dev' },

  // ── Reports & Audit (dev) ──────────────────────────────────────────────────
  { query: 'csv export file is empty or blank', expectedIssueId: 'report_csv', kind: 'en', split: 'dev' },
  { query: 'hindi characters look garbled when opening csv in excel', expectedIssueId: 'report_csv', kind: 'en', split: 'dev' },
  { query: 'audit hash chain verification failed warning', expectedIssueId: 'report_csv', kind: 'en', split: 'dev' },
  { query: 'report csv download nahi ho raha', expectedIssueId: 'report_csv', kind: 'negation', split: 'dev' },
  { query: 'रिपोर्ट Excel में हिंदी अक्षर खराब दिख रहे हैं', expectedIssueId: 'report_csv', kind: 'hi', split: 'dev' },
  { query: 'csv export', expectedIssueId: 'report_csv', kind: 'short', split: 'dev' },

  // ── Settings & Language (dev) ──────────────────────────────────────────────
  { query: 'language keeps resetting back to english after refresh', expectedIssueId: 'settings_lang', kind: 'en', split: 'dev' },
  { query: 'how to turn on sunlight mode in settings', expectedIssueId: 'settings_lang', kind: 'en', split: 'dev' },
  { query: 'hindi bhasha save nahi ho rahi', expectedIssueId: 'settings_lang', kind: 'negation', split: 'dev' },
  { query: 'सेटिंग्स में प्रोफ़ाइल नाम सेव नहीं हो रहा', expectedIssueId: 'settings_lang', kind: 'hi', split: 'dev' },
  { query: 'switch to hindi', expectedIssueId: 'settings_lang', kind: 'short', split: 'dev' },

  // ── Team & Permissions (dev) ───────────────────────────────────────────────
  { query: 'getting 403 forbidden error when opening page', expectedIssueId: 'team_forbidden', kind: 'en', split: 'dev' },
  { query: 'cannot see my assigned farm in switcher', expectedIssueId: 'team_forbidden', kind: 'en', split: 'dev' },
  { query: 'how to invite a new worker or manager to team', expectedIssueId: 'team_forbidden', kind: 'en', split: 'dev' },
  { query: 'अनुमति नहीं है 403 त्रुटि आ रही है', expectedIssueId: 'team_forbidden', kind: 'hi', split: 'dev' },
  { query: 'permission denied role error', expectedIssueId: 'team_forbidden', kind: 'en', split: 'dev' },

  // ── Performance & Browser (dev) ────────────────────────────────────────────
  { query: 'website loading very slow and freezing on mobile', expectedIssueId: 'perf_browser', kind: 'en', split: 'dev' },
  { query: 'white blank page after clicking link', expectedIssueId: 'perf_browser', kind: 'en', split: 'dev' },
  { query: 'server returned 500 internal error', expectedIssueId: 'perf_browser', kind: 'en', split: 'dev' },
  { query: 'mobile me page cut raha hai aur nahi khul raha', expectedIssueId: 'perf_browser', kind: 'hinglish', split: 'dev' },
  { query: 'वेबसाइट बहुत धीमी चल रही है और हैंग हो रही है', expectedIssueId: 'perf_browser', kind: 'hi', split: 'dev' },

  // ── Security & Privacy (dev) ───────────────────────────────────────────────
  { query: 'i think someone hacked my account unknown login', expectedIssueId: 'security_incident', kind: 'en', split: 'dev' },
  { query: 'device secret key accidentally leaked publicly', expectedIssueId: 'security_incident', kind: 'en', split: 'dev' },
  { query: 'how to permanently delete all my farm data', expectedIssueId: 'security_incident', kind: 'en', split: 'dev' },
  { query: 'मेरा अकाउंट हैक हो गया लग रहा है', expectedIssueId: 'security_incident', kind: 'hi', split: 'dev' },
  { query: 'unauthorized access suspected privacy request', expectedIssueId: 'security_incident', kind: 'en', split: 'dev' },

  // ── Other / Feature Request (dev) ──────────────────────────────────────────
  { query: 'i want to suggest a new feature for flockline', expectedIssueId: 'other_request', kind: 'en', split: 'dev' },
  { query: 'ek naya sujhav dena hai app ke liye', expectedIssueId: 'other_request', kind: 'hinglish', split: 'dev' },
  { query: 'मुझे एक नया फीचर चाहिए', expectedIssueId: 'other_request', kind: 'hi', split: 'dev' },

  // ── Mixed (dev) ────────────────────────────────────────────────────────────
  { query: 'dashboard empty and fcr also not showing', expectedIssueId: 'dash_empty', acceptableIds: ['batch_fcr'], kind: 'mixed', split: 'dev' },
  { query: 'log save nahi ho raha aur alert bhi band hai', expectedIssueId: 'log_save', acceptableIds: ['alert_lifecycle'], kind: 'mixed', split: 'dev' },
  { query: 'login error then session expired', expectedIssueId: 'acc_wrong_password', acceptableIds: ['acc_session_expired'], kind: 'mixed', split: 'dev' },

  // ── Out-of-scope (dev) ─────────────────────────────────────────────────────
  { query: 'what is the weather forecast in pune tomorrow', expectedIssueId: null, kind: 'oos', split: 'dev' },
  { query: 'order pizza near me online', expectedIssueId: null, kind: 'oos', split: 'dev' },
  { query: 'aaj cricket match ka score kya hai', expectedIssueId: null, kind: 'oos', split: 'dev' },
  { query: 'which antibiotic medicine dose should i give chicks', expectedIssueId: null, kind: 'oos', split: 'dev' },
  { query: 'calculate income tax slab for 2027', expectedIssueId: null, kind: 'oos', split: 'dev' },
  { query: 'book train ticket delhi to mumbai', expectedIssueId: null, kind: 'oos', split: 'dev' },
  { query: 'आज सोने का भाव क्या है', expectedIssueId: null, kind: 'oos', split: 'dev' },
  { query: 'recommend best laptop under 50000', expectedIssueId: null, kind: 'oos', split: 'dev' },
  { query: 'tell me a funny joke about chickens', expectedIssueId: null, kind: 'oos', split: 'dev' },
  { query: 'how to cook butter chicken recipe', expectedIssueId: null, kind: 'oos', split: 'dev' },

  // ══════════════════════════════════════════════════════════════════════════
  // HELD-OUT 30% (54 queries) — NEVER COPY THESE INTO EXAMPLE PHRASES
  // ══════════════════════════════════════════════════════════════════════════
  // Urgent (held-out)
  { query: 'heat wave hitting shed right now birds gasping', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'heldout' },
  { query: 'bahot thand lag rhi hai chuzo ko heater band', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'heldout' },
  { query: 'chicks dying rapidly since morning', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'heldout' },
  { query: 'light cut ho gayi inverter bhi khatam', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'heldout' },
  { query: 'water pump stopped no pani in drinkers', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'heldout' },
  { query: 'murgiyon ka dana bilkul khatam ho gaya emergency', expectedIssueId: 'urgent_mortality_power', kind: 'urgent', split: 'heldout' },
  { query: 'तेज़ अमोनिया की बदबू आ रही है', expectedIssueId: 'urgent_climate_extreme', kind: 'urgent', split: 'heldout' },

  // Account (held-out)
  { query: 'credentials rejected even though i typed correctly', expectedIssueId: 'acc_wrong_password', kind: 'en', split: 'heldout' },
  { query: 'mera passward kaam nhi kr rha', expectedIssueId: 'acc_wrong_password', kind: 'typo', split: 'heldout' },
  { query: 'kicked back to sign in screen automatically', expectedIssueId: 'acc_session_expired', kind: 'en', split: 'heldout' },
  { query: 'कुकीज़ के कारण बार बार लॉगआउट', expectedIssueId: 'acc_session_expired', kind: 'hi', split: 'heldout' },
  { query: 'sms code never arrived on my number', expectedIssueId: 'acc_otp_register', kind: 'en', split: 'heldout' },
  { query: 'how can a new farmer join without signup form', expectedIssueId: 'acc_otp_register', kind: 'en', split: 'heldout' },

  // Setup / Dashboard / Sheds (held-out)
  { query: 'first time farm creation failing with validation message', expectedIssueId: 'setup_wizard', kind: 'en', split: 'heldout' },
  { query: 'wizrd me shed capacity save nhi hoti', expectedIssueId: 'setup_wizard', kind: 'typo', split: 'heldout' },
  { query: 'nothing appears on my home overview screen', expectedIssueId: 'dash_empty', kind: 'en', split: 'heldout' },
  { query: 'dusre farm ka data dikh raha hai switch karna hai', expectedIssueId: 'dash_empty', kind: 'hinglish', split: 'heldout' },
  { query: 'temperature curve chart empty for last 24 hrs', expectedIssueId: 'shed_no_chart', kind: 'en', split: 'heldout' },
  { query: 'min max limit save karne me dikkat aa rahi', expectedIssueId: 'shed_no_chart', kind: 'hinglish', split: 'heldout' },

  // Batches / Logs / Alerts (held-out)
  { query: 'feed conversion ratio showing blank after entering feed', expectedIssueId: 'batch_fcr', kind: 'en', split: 'heldout' },
  { query: 'selling more birds error on thinning lot', expectedIssueId: 'batch_fcr', kind: 'en', split: 'heldout' },
  { query: 'बैच का वज़न और FCR मेल नहीं खा रहा', expectedIssueId: 'batch_fcr', kind: 'hi', split: 'heldout' },
  { query: 'mortality entry fails to submit on mobile', expectedIssueId: 'log_save', kind: 'en', split: 'heldout' },
  { query: 'feed record do bar add ho gaya duplicate', expectedIssueId: 'log_save', kind: 'hinglish', split: 'heldout' },
  { query: 'unable to close acknowledged notification alert', expectedIssueId: 'alert_lifecycle', kind: 'en', split: 'heldout' },
  { query: 'galat alert bar bar aa rahe hain', expectedIssueId: 'alert_lifecycle', kind: 'hinglish', split: 'heldout' },

  // Devices / Profiles / Reports (held-out)
  { query: 'generated pairing code stopped working', expectedIssueId: 'device_provision', kind: 'en', split: 'heldout' },
  { query: 'hardware sensor telemetry returning forbidden 403', expectedIssueId: 'device_provision', kind: 'en', split: 'heldout' },
  { query: 'डिवाइस का सीक्रेट की बदलना है', expectedIssueId: 'device_provision', kind: 'hi', split: 'heldout' },
  { query: 'expected weight standard does not fit flock age', expectedIssueId: 'profile_curve', kind: 'en', split: 'heldout' },
  { query: 'cobb breed target curve looks unverified draft', expectedIssueId: 'profile_curve', kind: 'en', split: 'heldout' },
  { query: 'downloaded spreadsheet shows weird symbols for hindi', expectedIssueId: 'report_csv', kind: 'en', split: 'heldout' },
  { query: 'ऑडिट हैश चेन फेल दिखा रहा है', expectedIssueId: 'report_csv', kind: 'hi', split: 'heldout' },
  { query: 'audit integrity broken warning', expectedIssueId: 'report_csv', kind: 'short', split: 'heldout' },

  // Settings / Team / Perf / Security / Other (held-out)
  { query: 'display contrast sunlight mode wont persist', expectedIssueId: 'settings_lang', kind: 'en', split: 'heldout' },
  { query: 'अंग्रेज़ी से हिंदी में भाषा बदलनी है', expectedIssueId: 'settings_lang', kind: 'hi', split: 'heldout' },
  { query: 'staff member cannot access farm reports 403', expectedIssueId: 'team_forbidden', kind: 'en', split: 'heldout' },
  { query: 'add new supervisor to my farm account', expectedIssueId: 'team_forbidden', kind: 'en', split: 'heldout' },
  { query: 'app screen goes completely blank on chrome android', expectedIssueId: 'perf_browser', kind: 'en', split: 'heldout' },
  { query: 'bohot slow khulta hai page hang ho jata', expectedIssueId: 'perf_browser', kind: 'hinglish', split: 'heldout' },
  { query: 'suspicious login detected on my profile', expectedIssueId: 'security_incident', kind: 'en', split: 'heldout' },
  { query: 'request to export and erase personal data', expectedIssueId: 'security_incident', kind: 'en', split: 'heldout' },
  { query: 'can you add a dark theme feature request', expectedIssueId: 'other_request', kind: 'en', split: 'heldout' },

  // Negation & Mixed (held-out)
  { query: 'csv export bilkul kaam nhi kar rha', expectedIssueId: 'report_csv', kind: 'negation', split: 'heldout' },
  { query: 'alert trigger nahi hua jab temperature badha', expectedIssueId: 'alert_lifecycle', acceptableIds: ['urgent_climate_extreme'], kind: 'mixed', split: 'heldout' },
  { query: 'mera farm list me nahi dikh raha access denied', expectedIssueId: 'team_forbidden', acceptableIds: ['dash_empty'], kind: 'mixed', split: 'heldout' },

  // Out-of-scope (held-out)
  { query: 'today broiler chicken market rate mandi bhav', expectedIssueId: null, kind: 'oos', split: 'heldout' },
  { query: 'play bollywood music playlist', expectedIssueId: null, kind: 'oos', split: 'heldout' },
  { query: 'what medicine should i inject for coughing hens', expectedIssueId: null, kind: 'oos', split: 'heldout' },
  { query: 'flight tickets cheap bangalore', expectedIssueId: null, kind: 'oos', split: 'heldout' },
  { query: 'iphone 17 price in india', expectedIssueId: null, kind: 'oos', split: 'heldout' },
  { query: 'write a python script for web scraping', expectedIssueId: null, kind: 'oos', split: 'heldout' },
  { query: 'share market nifty prediction today', expectedIssueId: null, kind: 'oos', split: 'heldout' },
  { query: 'मेरा जन्मदिन कब है बताओ', expectedIssueId: null, kind: 'oos', split: 'heldout' },
];
