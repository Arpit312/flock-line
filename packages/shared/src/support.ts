import { z } from 'zod';

export const SUPPORT_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_STATUSES = [
  'open',
  'in_progress',
  'waiting_for_customer',
  'resolved',
  'closed',
] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export const SUPPORT_CATEGORY_IDS = [
  'urgent_farm',
  'account_login',
  'farm_setup',
  'dashboard',
  'sheds_climate',
  'batches_fcr',
  'daily_log',
  'alerts',
  'devices',
  'profiles',
  'reports',
  'settings_language',
  'team_permissions',
  'performance_browser',
  'security_privacy',
  'other',
] as const;
export type SupportCategoryId = (typeof SUPPORT_CATEGORY_IDS)[number];

export interface LocalizedText {
  en: string;
  hi: string;
}

export interface SupportOption {
  id: string;
  label: LocalizedText;
  steps: LocalizedText[];
  checks?: LocalizedText[];
  altSteps?: LocalizedText[];
}

export interface SupportIssue {
  id: string;
  category: SupportCategoryId;
  title: LocalizedText;
  keywords: string[];
  symptoms: LocalizedText;
  options: SupportOption[];
  steps: LocalizedText[];
  checks: LocalizedText[];
  ifNotSolved: LocalizedText;
  priority: SupportPriority;
  role: string;
  urgentSafety?: boolean;
  comingSoon?: boolean;
}

export interface SupportCategory {
  id: SupportCategoryId;
  title: LocalizedText;
  description: LocalizedText;
  urgent?: boolean;
}

export const SUPPORT_CATEGORIES: SupportCategory[] = [
  {
    id: 'urgent_farm',
    title: { en: 'Urgent Farm Safety', hi: 'आपातकालीन फार्म सुरक्षा' },
    description: {
      en: 'High/low temperature, high ammonia, sudden mortality, power, water or feed loss',
      hi: 'अधिक/कम तापमान, अमोनिया, अचानक मृत्यु दर, बिजली, पानी या दाना बंद',
    },
    urgent: true,
  },
  {
    id: 'account_login',
    title: { en: 'Account & Login', hi: 'अकाउंट और लॉगिन' },
    description: { en: 'Password, session, OTP, logout and access issues', hi: 'पासवर्ड, सेशन, OTP और लॉगआउट समस्याएँ' },
  },
  {
    id: 'farm_setup',
    title: { en: 'Farm Setup', hi: 'फार्म सेटअप' },
    description: { en: 'Onboarding wizard, creating farms and sheds', hi: 'सेटअप विज़ार्ड, नया फार्म और शेड जोड़ना' },
  },
  {
    id: 'dashboard',
    title: { en: 'Dashboard', hi: 'डैशबोर्ड' },
    description: { en: 'Empty dashboard, stale data, wrong farm selected', hi: 'खाली डैशबोर्ड, पुराना डेटा या गलत फार्म' },
  },
  {
    id: 'sheds_climate',
    title: { en: 'Sheds & Climate', hi: 'शेड और क्लाइमेट' },
    description: { en: 'Add/edit shed, charts, thresholds and permissions', hi: 'शेड जोड़ना, चार्ट, थ्रेशहोल्ड और अनुमति' },
  },
  {
    id: 'batches_fcr',
    title: { en: 'Batches, FCR & EPEF', hi: 'बैच, FCR और EPEF' },
    description: { en: 'Placement, FCR/EPEF calculation, sale lots, closing', hi: 'बैच प्लेसमेंट, FCR/EPEF, सेल लॉट और क्लोज़ करना' },
  },
  {
    id: 'daily_log',
    title: { en: 'Daily Log', hi: 'दैनिक लॉग' },
    description: { en: 'Mortality, feed, eggs, expenses, weight samples and sync', hi: 'मृत्यु दर, दाना, अंडे, खर्च, वज़न सैंपल और सिंक' },
  },
  {
    id: 'alerts',
    title: { en: 'Alerts', hi: 'अलर्ट' },
    description: { en: 'Missing, repeated or false alerts and lifecycle', hi: 'अलर्ट न आना, दोहराए गए या गलत अलर्ट' },
  },
  {
    id: 'devices',
    title: { en: 'Devices', hi: 'डिवाइस' },
    description: { en: 'Claim codes, credentials, offline status (hardware coming soon)', hi: 'क्लेम कोड, क्रेडेंशियल, ऑफ़लाइन स्थिति (हार्डवेयर जल्द)' },
  },
  {
    id: 'profiles',
    title: { en: 'Profiles & Curves', hi: 'प्रोफ़ाइल और कर्व' },
    description: { en: 'Breed target curves, draft vs verified, age mismatch', hi: 'ब्रीड टारगेट कर्व और उम्र का अंतर' },
  },
  {
    id: 'reports',
    title: { en: 'Reports & Audit', hi: 'रिपोर्ट और ऑडिट' },
    description: { en: 'CSV export, Excel encoding and audit hash chain', hi: 'CSV एक्सपोर्ट, Excel फॉर्मेट और ऑडिट चेन' },
  },
  {
    id: 'settings_language',
    title: { en: 'Settings & Language', hi: 'सेटिंग्स और भाषा' },
    description: { en: 'Hindi/English switch, sunlight mode, profile save', hi: 'हिंदी/अंग्रेज़ी भाषा, सनलाइट मोड और प्रोफ़ाइल' },
  },
  {
    id: 'team_permissions',
    title: { en: 'Team & Permissions', hi: 'टीम और अनुमतियाँ' },
    description: { en: 'Roles, missing farms and access denied errors', hi: 'रोल, फार्म न दिखना और अनुमति त्रुटि' },
  },
  {
    id: 'performance_browser',
    title: { en: 'Performance & Browser', hi: 'स्पीड और ब्राउज़र' },
    description: { en: 'Slow loading, blank page, mobile layout and 500 errors', hi: 'धीमा चलना, खाली पेज, मोबाइल व्यू और 500 त्रुटि' },
  },
  {
    id: 'security_privacy',
    title: { en: 'Security & Privacy', hi: 'सुरक्षा और गोपनीयता' },
    description: { en: 'Unauthorized access, credential leak, data export/delete', hi: 'अनधिकृत पहुँच, क्रेडेंशियल लीक, डेटा एक्सपोर्ट' },
  },
  {
    id: 'other',
    title: { en: 'Feature Request / Other', hi: 'नया फीचर / अन्य' },
    description: { en: 'Suggestions or anything not listed above', hi: 'सुझाव या कोई अन्य समस्या' },
  },
];

const SAFETY_DISCLAIMER: LocalizedText = {
  en: 'Important: A support ticket is NOT an emergency service. Check your birds and shed in person immediately, use manual/backup controls, and call your farm manager or a poultry vet. Never open an electrical panel yourself — call a licensed electrician.',
  hi: 'महत्वपूर्ण: सपोर्ट टिकट आपातकालीन सेवा नहीं है। तुरंत शेड में जाकर पक्षियों की जाँच करें, मैनुअल/बैकअप उपकरण चलाएँ, और फार्म मैनेजर या पोल्ट्री डॉक्टर को कॉल करें। बिजली पैनल खुद न खोलें — लाइसेंस प्राप्त इलेक्ट्रीशियन को बुलाएँ।',
};

export const SUPPORT_KB: SupportIssue[] = [
  // ── Urgent Farm Safety ─────────────────────────────────────────────────────
  {
    id: 'urgent_climate_extreme',
    category: 'urgent_farm',
    title: { en: 'Extreme shed temperature or high ammonia', hi: 'अत्यधिक तापमान या अधिक अमोनिया' },
    keywords: ['temp', 'temperature', 'high temp', 'low temp', 'ammonia', 'gas', 'hot', 'cold', 'garmi', 'thandi', 'temperature galat', 'badbu', 'smell', 'nh3', 'urgent'],
    symptoms: {
      en: 'Birds panting/huddling, strong ammonia smell, or readings far outside your assigned profile range.',
      hi: 'पक्षियों का हाँफना/इकट्ठा होना, तेज़ अमोनिया गंध, या तापमान सीमा से बाहर।',
    },
    urgentSafety: true,
    priority: 'urgent',
    role: 'all',
    options: [
      {
        id: 'high_temp',
        label: { en: 'Too hot (heat stress)', hi: 'बहुत गर्मी (हीट स्ट्रेस)' },
        steps: [
          { en: 'Check the birds in person right now — do not rely only on the screen.', hi: 'अभी शेड में जाकर पक्षियों को प्रत्यक्ष देखें — केवल स्क्रीन पर निर्भर न रहें।' },
          { en: 'Switch on manual/backup fans, curtains or cooling pads immediately.', hi: 'मैनुअल/बैकअप पंखे, पर्दे या कूलिंग पैड तुरंत चालू करें।' },
          { en: 'Ensure cool drinking water is available in all lines.', hi: 'सभी लाइनों में ठंडा पीने का पानी उपलब्ध है यह सुनिश्चित करें।' },
          { en: 'Call your farm manager or poultry vet immediately.', hi: 'तुरंत फार्म मैनेजर या पोल्ट्री डॉक्टर से संपर्क करें।' },
        ],
      },
      {
        id: 'high_ammonia',
        label: { en: 'Strong ammonia smell', hi: 'तेज़ अमोनिया गंध' },
        steps: [
          { en: 'Increase fresh-air ventilation manually and open curtains safely.', hi: 'ताज़ी हवा के लिए मैनुअल वेंटिलेशन बढ़ाएँ और पर्दे सुरक्षित रूप से खोलें।' },
          { en: 'Check for wet litter or leaking drinker lines in person.', hi: 'शेड में गीला बिछावन या पानी की लीकेज की जाँच करें।' },
          { en: 'Call your farm manager or poultry vet if birds show distress.', hi: 'पक्षी परेशान दिखें तो तुरंत फार्म मैनेजर या डॉक्टर को बुलाएँ।' },
        ],
      },
    ],
    steps: [SAFETY_DISCLAIMER],
    checks: [
      { en: 'Compare readings against your assigned shed profile limits — never rely on hard-coded numbers.', hi: 'अपनी असाइन की गई शेड प्रोफ़ाइल सीमा से रीडिंग मिलाएँ।' },
    ],
    ifNotSolved: { en: 'Raise an Urgent ticket right away while managing the shed in person.', hi: 'शेड को संभालते हुए तुरंत Urgent टिकट दर्ज करें।' },
  },
  {
    id: 'urgent_mortality_power',
    category: 'urgent_farm',
    title: { en: 'Sudden mortality spike, power, water or feed failure', hi: 'अचानक मृत्यु दर, बिजली, पानी या दाना बंद' },
    keywords: ['mortality', 'dead', 'birds dying', 'mar rahe', 'mrityu', 'power', 'electricity', 'bijli', 'light cut', 'no water', 'pani band', 'no feed', 'dana khatam', 'emergency'],
    symptoms: { en: 'Unexpected bird deaths or loss of power, drinking water, or feed.', hi: 'अचानक पक्षियों की मृत्यु या बिजली, पानी या दाने की समस्या।' },
    urgentSafety: true,
    priority: 'urgent',
    role: 'all',
    options: [
      {
        id: 'mortality',
        label: { en: 'Sudden mortality increase', hi: 'अचानक मृत्यु दर बढ़ना' },
        steps: [
          { en: 'Go to the shed immediately and isolate affected birds if needed.', hi: 'तुरंत शेड में जाएँ और ज़रूरत हो तो प्रभावित पक्षियों को अलग करें।' },
          { en: 'Contact a qualified poultry vet — FlockLine does not diagnose disease or suggest medicine doses.', hi: 'पोल्ट्री डॉक्टर से संपर्क करें — FlockLine बीमारी या दवा की खुराक नहीं बताता।' },
          { en: 'Record accurate counts later under Daily Log → Mortality.', hi: 'स्थिति स्थिर होने पर Daily Log → Mortality में सही संख्या दर्ज करें।' },
        ],
      },
      {
        id: 'power_water',
        label: { en: 'Power, water or feed outage', hi: 'बिजली, पानी या दाना बंद' },
        steps: [
          { en: 'Switch to backup generator/manual curtains and verify water/feed flow in person.', hi: 'बैकअप जनरेटर/मैनुअल पर्दे चलाएँ और पानी/दाना स्वयं जाँचें।' },
          { en: 'Never open an electrical panel yourself — call a licensed electrician.', hi: 'बिजली पैनल खुद कभी न खोलें — लाइसेंस प्राप्त इलेक्ट्रीशियन को बुलाएँ।' },
        ],
      },
    ],
    steps: [SAFETY_DISCLAIMER],
    checks: [],
    ifNotSolved: { en: 'Raise an Urgent ticket if software alerts or records also failed.', hi: 'यदि सॉफ्टवेयर अलर्ट भी काम न किया हो तो Urgent टिकट खोलें।' },
  },

  // ── Account & Login ────────────────────────────────────────────────────────
  {
    id: 'acc_wrong_password',
    category: 'account_login',
    title: { en: 'Invalid email/mobile or password', hi: 'गलत ईमेल/मोबाइल या पासवर्ड' },
    keywords: ['login', 'password', 'wrong password', 'invalid', 'sign in', 'login nahi ho raha', 'galat password', 'account', 'credentials', 'cannot login'],
    symptoms: { en: 'Seeing "Invalid email/mobile number or password" on /login.', hi: '/login पर गलत ईमेल/मोबाइल या पासवर्ड त्रुटि।' },
    priority: 'normal',
    role: 'all',
    options: [
      {
        id: 'check_format',
        label: { en: 'Verify email / 10-digit mobile', hi: 'ईमेल / 10 अंकों का नंबर जाँचें' },
        steps: [
          { en: 'Open /login and check that Caps Lock is off.', hi: '/login खोलें और जाँचें कि Caps Lock बंद है।' },
          { en: 'Enter either a valid email address or a 10-digit Indian mobile number without spaces.', hi: 'बिना स्पेस के सही ईमेल या 10 अंकों का मोबाइल नंबर दर्ज करें।' },
          { en: 'Tap the eye icon on the Password field to verify what you typed.', hi: 'पासवर्ड बॉक्स में आँख वाले आइकन से अपना पासवर्ड जाँचें।' },
        ],
      },
      {
        id: 'forgot_pw',
        label: { en: 'Forgot password', hi: 'पासवर्ड भूल गया' },
        steps: [
          { en: 'Self-service password reset is coming soon. Please raise a support ticket and our team will help verify and restore access.', hi: 'पासवर्ड रीसेट सुविधा जल्द आ रही है। कृपया सपोर्ट टिकट खोलें।' },
        ],
      },
    ],
    steps: [
      { en: 'Double-check your Email/Mobile and Password on /login.', hi: '/login पर ईमेल/मोबाइल और पासवर्ड दोबारा जाँचें।' },
    ],
    checks: [{ en: 'Never share your password or OTP with anyone or in a support ticket.', hi: 'सपोर्ट टिकट में भी कभी अपना पासवर्ड या OTP न लिखें।' }],
    ifNotSolved: { en: 'Raise a ticket with your registered email or mobile number (never your password).', hi: 'अपना रजिस्टर्ड ईमेल/नंबर लिखकर टिकट दर्ज करें (पासवर्ड नहीं)।' },
  },
  {
    id: 'acc_session_expired',
    category: 'account_login',
    title: { en: 'Session keeps expiring or redirected to login', hi: 'सेशन बार-बार समाप्त हो रहा है' },
    keywords: ['session', 'expired', 'logout', 'token', 'unauthorized', '401', 'cookie', 'bar bar logout', 'signed out'],
    symptoms: { en: 'SESSION_REVOKED, UNAUTHORIZED, or repeatedly signed out.', hi: 'बार-बार लॉगआउट या सत्र समाप्त होने का संदेश।' },
    priority: 'normal',
    role: 'all',
    options: [],
    steps: [
      { en: 'Allow cookies for flock-line.vercel.app (do not block third-party cookies in private mode).', hi: 'ब्राउज़र में कुकीज़ चालू रखें (प्राइवेट/इनकॉग्निटो मोड से बाहर निकलें)।' },
      { en: 'Hard refresh the page (Ctrl+Shift+R) and sign in again on /login.', hi: 'पेज रिफ्रेश करें और /login से दोबारा साइन इन करें।' },
    ],
    checks: [{ en: 'Check if your account was suspended by an administrator.', hi: 'जाँचें कि आपका अकाउंट निलंबित तो नहीं हुआ।' }],
    ifNotSolved: { en: 'Raise a ticket mentioning your browser name and time of logout.', hi: 'ब्राउज़र का नाम और समय लिखकर टिकट दर्ज करें।' },
  },
  {
    id: 'acc_otp_register',
    category: 'account_login',
    title: { en: 'Account creation, OTP or suspended account', hi: 'नया अकाउंट, OTP या निलंबित अकाउंट' },
    keywords: ['otp', 'register', 'signup', 'account locked', 'suspended', 'forgot password', 'password bhul gaya', 'otp nahi aaya', 'new account'],
    symptoms: { en: 'Public registration is disabled on the web login page, or account is suspended.', hi: 'पब्लिक रजिस्ट्रेशन बंद है या अकाउंट निलंबित है।' },
    priority: 'normal',
    role: 'all',
    options: [],
    steps: [
      { en: 'FlockLine accounts are provisioned by your organisation administrator (public signup is disabled on /login).', hi: 'FlockLine अकाउंट एडमिन द्वारा बनाए जाते हैं (/login पर पब्लिक साइनअप बंद है)।' },
      { en: 'If you see ACCOUNT_SUSPENDED, contact your organisation owner or raise a support ticket.', hi: 'अकाउंट निलंबित दिखने पर अपने एडमिन या सपोर्ट से संपर्क करें।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise an Account & Login ticket with your name and email/mobile.', hi: 'अपना नाम और ईमेल/नंबर लिखकर टिकट दर्ज करें।' },
  },

  // ── Farm Setup ─────────────────────────────────────────────────────────────
  {
    id: 'setup_wizard',
    category: 'farm_setup',
    title: { en: 'Cannot create farm, shed or batch in setup wizard', hi: 'सेटअप विज़ार्ड में फार्म/शेड/बैच नहीं बन रहा' },
    keywords: ['onboarding', 'setup', 'wizard', 'create farm', 'new farm', 'farm nahi ban raha', 'validation error', 'stuck'],
    symptoms: { en: 'Form validation error or cannot advance from /onboarding.', hi: '/onboarding पर फॉर्म सेव नहीं हो रहा।' },
    priority: 'normal',
    role: 'owner',
    options: [],
    steps: [
      { en: 'Ensure you are signed in before opening /onboarding.', hi: '/onboarding खोलने से पहले सुनिश्चित करें कि आप लॉगिन हैं।' },
      { en: 'Fill all required fields (*) — Farm name (min 2 chars), Shed bird capacity (100–500,000), Batch placement date (YYYY-MM-DD).', hi: 'सभी आवश्यक फ़ील्ड (*) सही सीमा में भरें।' },
      { en: 'Retry on a stable internet connection.', hi: 'स्थिर इंटरनेट पर दोबारा प्रयास करें।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a Farm Setup ticket with the exact error message shown.', hi: 'दिख रही त्रुटि लिखकर टिकट दर्ज करें।' },
  },

  // ── Dashboard ──────────────────────────────────────────────────────────────
  {
    id: 'dash_empty',
    category: 'dashboard',
    title: { en: 'Dashboard is empty or shows wrong farm', hi: 'डैशबोर्ड खाली है या गलत फार्म दिख रहा है' },
    keywords: ['dashboard', 'empty', 'no data', 'khali', 'wrong farm', 'stale', 'not updating', 'zero', '0 sheds'],
    symptoms: { en: 'No sheds shown, "Not entered" values, or wrong farm selected.', hi: 'कोई शेड नहीं दिख रहा या गलत फार्म चयनित है।' },
    priority: 'normal',
    role: 'all',
    options: [],
    steps: [
      { en: 'Use the Farm Switcher at the top of the left sidebar to select the right farm.', hi: 'साइडबार के ऊपर फ़ार्म स्विचर से सही फार्म चुनें।' },
      { en: 'FlockLine never shows dummy numbers. Create a shed and batch via /onboarding to populate live KPIs.', hi: 'FlockLine नकली डेटा नहीं दिखाता। असली संख्या के लिए /onboarding से शेड और बैच जोड़ें।' },
      { en: 'Click the Refresh button in the /dashboard header.', hi: '/dashboard पर Refresh बटन दबाएँ।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a Dashboard ticket with your farm name.', hi: 'फार्म नाम के साथ टिकट दर्ज करें।' },
  },

  // ── Sheds & Climate ────────────────────────────────────────────────────────
  {
    id: 'shed_no_chart',
    category: 'sheds_climate',
    title: { en: 'No climate chart, wrong reading or threshold error', hi: 'क्लाइमेट चार्ट नहीं, गलत रीडिंग या थ्रेशहोल्ड त्रुटि' },
    keywords: ['shed', 'climate', 'chart', 'threshold', 'graph', 'reading', 'min max', 'permission', 'chart nahi'],
    symptoms: { en: 'Blank 24h chart on /sheds or threshold will not save.', hi: '/sheds पर 24h चार्ट खाली है या थ्रेशहोल्ड सेव नहीं हो रहा।' },
    priority: 'normal',
    role: 'manager',
    options: [],
    steps: [
      { en: 'Ensure min temperature is lower than max temperature before saving thresholds.', hi: 'थ्रेशहोल्ड सेव करते समय न्यूनतम तापमान अधिकतम से कम रखें।' },
      { en: 'Verify your role (owner/manager required to edit sheds and thresholds).', hi: 'शेड बदलने के लिए owner या manager रोल आवश्यक है।' },
      { en: 'If no Device is connected yet, chart remains empty (FlockLine hardware is Coming soon).', hi: 'डिवाइस जुड़े बिना चार्ट खाली रहेगा (FlockLine हार्डवेयर जल्द आ रहा है)।' },
    ],
    checks: [{ en: 'Compare readings with a handheld meter when a Device is installed.', hi: 'डिवाइस लगे होने पर हैंडहेल्ड मीटर से तुलना करें।' }],
    ifNotSolved: { en: 'Raise a Sheds & Climate ticket.', hi: 'शेड और क्लाइमेट टिकट दर्ज करें।' },
  },

  // ── Batches, FCR & EPEF ────────────────────────────────────────────────────
  {
    id: 'batch_fcr',
    category: 'batches_fcr',
    title: { en: 'FCR / EPEF blank, odd, or batch/sale lot error', hi: 'FCR/EPEF खाली या गलत, या सेल लॉट त्रुटि' },
    keywords: ['batch', 'fcr', 'epef', 'thinning', 'sale', 'sale lot', 'weight', 'close batch', 'fcr blank', 'fcr galat'],
    symptoms: { en: 'FCR shows "Not entered" or unexpected value, or sale lot fails.', hi: 'FCR खाली या अजीब है, या सेल लॉट सेव नहीं हो रहा।' },
    priority: 'normal',
    role: 'manager',
    options: [],
    steps: [
      { en: 'FCR = Total Feed (kg) ÷ Total Live Weight (kg). Enter both feed logs and weight samples/sale lots.', hi: 'FCR = कुल दाना (kg) ÷ कुल लाइव वज़न (kg)। दाना और वज़न दोनों दर्ज करें।' },
      { en: 'Check units carefully (grams vs kg) in Daily Log and Weight Samples.', hi: 'ग्राम और किलोग्राम यूनिट की सही जाँच करें।' },
      { en: 'Sale lot bird count cannot exceed alive birds.', hi: 'सेल लॉट की संख्या जीवित पक्षियों से अधिक नहीं हो सकती।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a Batches ticket with your batch name and units entered.', hi: 'बैच नाम और यूनिट के साथ टिकट दर्ज करें।' },
  },

  // ── Daily Log ──────────────────────────────────────────────────────────────
  {
    id: 'log_save',
    category: 'daily_log',
    title: { en: 'Daily log not saving, duplicate or wrong entry', hi: 'दैनिक लॉग सेव नहीं हो रहा या गलत एंट्री' },
    keywords: ['log', 'daily log', 'mortality', 'feed', 'water', 'eggs', 'expense', 'duplicate', 'sync', 'save nahi ho raha', 'dana'],
    symptoms: { en: 'Cannot save mortality/feed/expense on /logs.', hi: '/logs पर एंट्री सेव नहीं हो रही।' },
    priority: 'normal',
    role: 'worker',
    options: [],
    steps: [
      { en: 'Select a valid farm, shed and active batch at the top of /logs.', hi: '/logs के ऊपर सही फार्म, शेड और सक्रिय बैच चुनें।' },
      { en: 'Check that your value is a positive number and your role allows writing logs (owner, manager or worker).', hi: 'जाँचें कि संख्या धनात्मक है और आपके पास लॉग लिखने का रोल है।' },
      { en: 'If offline, reconnect to the internet and retry once.', hi: 'ऑफ़लाइन होने पर इंटरनेट से जुड़कर दोबारा प्रयास करें।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a Daily Log ticket with date and entry type.', hi: 'तारीख और एंट्री प्रकार के साथ टिकट दर्ज करें।' },
  },

  // ── Alerts ─────────────────────────────────────────────────────────────────
  {
    id: 'alert_lifecycle',
    category: 'alerts',
    title: { en: 'Alerts missing, repeated or cannot acknowledge/resolve', hi: 'अलर्ट न आना, दोहराना या बंद न होना' },
    keywords: ['alert', 'alerts', 'notification', 'acknowledge', 'resolve', 'false alert', 'repeated', 'alert nahi aa raha'],
    symptoms: { en: 'Cannot change alert state or alerts are missing on /alerts.', hi: '/alerts पर अलर्ट नहीं दिख रहे या स्थिति नहीं बदल रही।' },
    priority: 'normal',
    role: 'all',
    options: [],
    steps: [
      { en: 'Alerts follow: triggered → acknowledged → resolved.', hi: 'अलर्ट चक्र: triggered → acknowledged → resolved।' },
      { en: 'Verify your role (owner/manager/worker) to acknowledge or resolve.', hi: 'अलर्ट स्वीकार/हल करने के लिए owner/manager/worker रोल चाहिए।' },
      { en: 'Check configured shed thresholds on /sheds.', hi: '/sheds पर सेट की गई थ्रेशहोल्ड सीमाएँ जाँचें।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise an Alerts ticket.', hi: 'अलर्ट टिकट दर्ज करें।' },
  },

  // ── Devices ────────────────────────────────────────────────────────────────
  {
    id: 'device_provision',
    category: 'devices',
    title: { en: 'Claim code, credentials, offline or HTTP 401/403', hi: 'क्लेम कोड, क्रेडेंशियल, ऑफ़लाइन या 401/403' },
    keywords: ['device', 'claim', 'claim code', 'offline', 'mqtt', 'telemetry', 'replay', 'revoked', 'secret', 'device offline', 'coming soon'],
    symptoms: { en: 'INVALID_CLAIM_CODE, INVALID_DEVICE_SECRET, UNKNOWN_DEVICE, or device offline.', hi: 'क्लेम कोड अमान्य/समाप्त या डिवाइस ऑफ़लाइन।' },
    comingSoon: true,
    priority: 'normal',
    role: 'installer',
    options: [],
    steps: [
      { en: 'Note: Official FlockLine hardware is Coming soon.', hi: 'नोट: FlockLine का आधिकारिक हार्डवेयर जल्द आ रहा है (Coming soon)।' },
      { en: 'If a claim code expired or was used, open /devices and generate a fresh one-time code.', hi: 'क्लेम कोड समाप्त हो तो /devices से नया कोड बनाएँ।' },
      { en: 'Check device clock accuracy, x-device-secret header, and network connectivity.', hi: 'डिवाइस समय, x-device-secret हेडर और नेटवर्क जाँचें।' },
      { en: 'If credentials were lost or exposed, revoke the device immediately and re-provision.', hi: 'क्रेडेंशियल खोने/लीक होने पर डिवाइस तुरंत revoke करें।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a Devices ticket with the Device ID (never the secret key).', hi: 'Device ID लिखकर टिकट दर्ज करें (सीक्रेट की कभी नहीं)।' },
  },

  // ── Profiles ───────────────────────────────────────────────────────────────
  {
    id: 'profile_curve',
    category: 'profiles',
    title: { en: 'Wrong breed curve or age target mismatch', hi: 'गलत ब्रीड कर्व या उम्र का अंतर' },
    keywords: ['profile', 'breed', 'curve', 'target', 'draft', 'verified', 'age mismatch'],
    symptoms: { en: 'Target temperature/weight does not match flock day age.', hi: 'लक्ष्य तापमान/वज़न बैच की उम्र से मेल नहीं खा रहा।' },
    priority: 'normal',
    role: 'manager',
    options: [],
    steps: [
      { en: 'Verify the batch placement date (YYYY-MM-DD) and breed on /batches.', hi: '/batches पर प्लेसमेंट तारीख और ब्रीड की जाँच करें।' },
      { en: 'Check whether the curve on /profiles is marked Draft or Verified.', hi: '/profiles पर देखें कि कर्व Draft है या Verified।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a Profiles ticket with the breed name.', hi: 'ब्रीड नाम के साथ टिकट दर्ज करें।' },
  },

  // ── Reports & Audit ────────────────────────────────────────────────────────
  {
    id: 'report_csv',
    category: 'reports',
    title: { en: 'CSV empty, Excel characters or audit chain failure', hi: 'CSV खाली, Excel अक्षर या ऑडिट चेन त्रुटि' },
    keywords: ['report', 'csv', 'export', 'excel', 'utf8', 'audit', 'hash', 'chain', 'download', 'csv nahi'],
    symptoms: { en: 'CSV does not download, garbled Hindi text in Excel, or SHA-256 audit warning.', hi: 'CSV डाउनलोड नहीं हो रही या ऑडिट चेन फेल।' },
    priority: 'high',
    role: 'owner',
    options: [
      {
        id: 'csv_issue',
        label: { en: 'CSV empty or garbled in Excel', hi: 'CSV खाली या Excel में गलत अक्षर' },
        steps: [
          { en: 'Ensure logs exist for the selected farm on /logs.', hi: '/logs पर डेटा मौजूद है यह सुनिश्चित करें।' },
          { en: 'Import the downloaded CSV using Data → From Text/CSV → Encoding: UTF-8 in Excel.', hi: 'Excel में CSV को UTF-8 एन्कोडिंग के साथ इम्पोर्ट करें।' },
        ],
      },
      {
        id: 'audit_fail',
        label: { en: 'Audit hash chain verification failed', hi: 'ऑडिट हैश चेन फेल हुई' },
        steps: [
          { en: 'Audit integrity failures are ALWAYS treated as High priority.', hi: 'ऑडिट त्रुटि हमेशा High priority मानी जाती है।' },
          { en: 'Do not delete any records — raise a High priority ticket immediately.', hi: 'कोई रिकॉर्ड न हटाएँ — तुरंत High priority टिकट दर्ज करें।' },
        ],
      },
    ],
    steps: [
      { en: 'Check browser download permissions and re-run export on /reports.', hi: 'ब्राउज़र डाउनलोड अनुमति जाँचें और /reports से दोबारा एक्सपोर्ट करें।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a High priority Reports & Audit ticket immediately.', hi: 'तुरंत High priority रिपोर्ट/ऑडिट टिकट दर्ज करें।' },
  },

  // ── Settings & Language ────────────────────────────────────────────────────
  {
    id: 'settings_lang',
    category: 'settings_language',
    title: { en: 'Hindi language, sunlight mode or profile not saving', hi: 'हिंदी भाषा, सनलाइट मोड या प्रोफ़ाइल सेव नहीं' },
    keywords: ['language', 'hindi', 'english', 'sunlight', 'settings', 'profile save', 'bhasha'],
    symptoms: { en: 'Selected language or profile name resets after refresh.', hi: 'रिफ्रेश के बाद भाषा या नाम रीसेट हो रहा है।' },
    priority: 'low',
    role: 'all',
    options: [],
    steps: [
      { en: 'Toggle EN / हिंदी in the top header or /settings and click Save.', hi: 'ऊपर हेडर या /settings में EN/हिंदी बदलें और सेव करें।' },
      { en: 'Hard refresh (Ctrl+Shift+R) to clear cached assets.', hi: 'कैश साफ करने के लिए Ctrl+Shift+R दबाएँ।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a Settings ticket.', hi: 'सेटिंग्स टिकट दर्ज करें।' },
  },

  // ── Team & Permissions ─────────────────────────────────────────────────────
  {
    id: 'team_forbidden',
    category: 'team_permissions',
    title: { en: 'Permission denied (403) or farm not visible', hi: 'अनुमति नहीं (403) या फार्म नहीं दिख रहा' },
    keywords: ['permission', '403', 'forbidden', 'role', 'team', 'invite', 'cannot see farm', 'access denied'],
    symptoms: { en: 'FORBIDDEN error or missing farm in switcher.', hi: 'FORBIDDEN त्रुटि या फार्म न दिखना।' },
    priority: 'normal',
    role: 'all',
    options: [],
    steps: [
      { en: 'Check your assigned role with your farm owner or platform administrator.', hi: 'अपने फार्म ओनर या एडमिन से अपना रोल जाँचवाएँ।' },
      { en: 'Self-service team invites are coming soon; ask your administrator to update memberships.', hi: 'टीम इनवाइट सुविधा जल्द आ रही है; एडमिन से संपर्क करें।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a Team & Permissions ticket.', hi: 'टीम अनुमति टिकट दर्ज करें।' },
  },

  // ── Performance & Browser ──────────────────────────────────────────────────
  {
    id: 'perf_browser',
    category: 'performance_browser',
    title: { en: 'Slow loading, blank page, mobile issue or 500 error', hi: 'धीमा लोड, खाली पेज, मोबाइल समस्या या 500 त्रुटि' },
    keywords: ['slow', 'blank', 'mobile', '500', 'error', 'network', 'crash', 'freeze', 'nahi khul raha'],
    symptoms: { en: 'Page fails to load, layout clips on mobile, or server returns 500.', hi: 'पेज धीमा है, मोबाइल में कट रहा है या 500 त्रुटि।' },
    priority: 'normal',
    role: 'all',
    options: [],
    steps: [
      { en: 'Hard refresh (Ctrl+Shift+R) or clear browser cache.', hi: 'हार्ड रिफ्रेश (Ctrl+Shift+R) करें।' },
      { en: 'Try an updated Chrome/Edge/Safari browser or another network.', hi: 'अपडेटेड ब्राउज़र या दूसरा इंटरनेट नेटवर्क आज़माएँ।' },
      { en: 'Note the exact page URL and time if a 500 error persists.', hi: '500 त्रुटि बनी रहे तो पेज URL और समय नोट करें।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a Performance ticket with page URL and device model.', hi: 'पेज URL और डिवाइस मॉडल लिखकर टिकट दर्ज करें।' },
  },

  // ── Security & Privacy ─────────────────────────────────────────────────────
  {
    id: 'security_incident',
    category: 'security_privacy',
    title: { en: 'Suspected unauthorized access or leaked credential', hi: 'अनधिकृत पहुँच या क्रेडेंशियल लीक का शक' },
    keywords: ['security', 'hack', 'hacked', 'unauthorized', 'leak', 'exposed', 'privacy', 'delete data', 'data export', 'chori'],
    symptoms: { en: 'Unknown logins, exposed device secret, or privacy/data request.', hi: 'अज्ञात लॉगिन, डिवाइस सीक्रेट लीक या डेटा हटाने का अनुरोध।' },
    priority: 'urgent',
    role: 'all',
    options: [],
    steps: [
      { en: 'Immediately revoke any exposed device credential on /devices.', hi: 'लीक हुए डिवाइस क्रेडेंशियल को /devices पर तुरंत revoke करें।' },
      { en: 'Sign out from all sessions and raise an Urgent Security ticket right away.', hi: 'लॉगआउट करें और तुरंत Urgent सिक्योरिटी टिकट दर्ज करें।' },
    ],
    checks: [{ en: 'Never paste secrets, passwords or OTPs inside the ticket.', hi: 'टिकट में कभी पासवर्ड, OTP या सीक्रेट की न डालें।' }],
    ifNotSolved: { en: 'Raise an Urgent Security ticket immediately.', hi: 'तुरंत Urgent सिक्योरिटी टिकट खोलें।' },
  },

  // ── Feature Request / Other ────────────────────────────────────────────────
  {
    id: 'other_request',
    category: 'other',
    title: { en: 'Feature request or other question', hi: 'नया फीचर अनुरोध या अन्य प्रश्न' },
    keywords: ['feature', 'request', 'suggestion', 'other', 'help', 'sujhav', 'madad', 'baat karni hai'],
    symptoms: { en: 'Anything not covered by the categories above.', hi: 'ऊपर दी गई श्रेणियों से अलग कोई भी बात।' },
    priority: 'low',
    role: 'all',
    options: [],
    steps: [
      { en: 'Describe what you would like to accomplish and which page it relates to.', hi: 'आप क्या करना चाहते हैं और यह किस पेज से जुड़ा है, संक्षेप में लिखें।' },
    ],
    checks: [],
    ifNotSolved: { en: 'Raise a support ticket directly.', hi: 'सीधे सपोर्ट टिकट दर्ज करें।' },
  },
];

export function getIssuesByCategory(categoryId: SupportCategoryId): SupportIssue[] {
  return SUPPORT_KB.filter((i) => i.category === categoryId);
}

export function getIssueById(issueId: string): SupportIssue | undefined {
  return SUPPORT_KB.find((i) => i.id === issueId);
}

export function getContextCategoryForPath(pathname: string): SupportCategoryId | null {
  const p = pathname.toLowerCase();
  if (p.startsWith('/login')) return 'account_login';
  if (p.startsWith('/onboarding')) return 'farm_setup';
  if (p.startsWith('/dashboard')) return 'dashboard';
  if (p.startsWith('/sheds')) return 'sheds_climate';
  if (p.startsWith('/batches')) return 'batches_fcr';
  if (p.startsWith('/logs')) return 'daily_log';
  if (p.startsWith('/alerts')) return 'alerts';
  if (p.startsWith('/devices')) return 'devices';
  if (p.startsWith('/profiles')) return 'profiles';
  if (p.startsWith('/reports')) return 'reports';
  if (p.startsWith('/settings')) return 'settings_language';
  return null;
}

/** Deterministic keyword & synonym search (English, Hindi & Hinglish). Returns up to 3 matches. */
export function searchSupportKb(rawQuery: string, limit = 3): SupportIssue[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];
  const tokens = query.split(/[\s,?.!।/\\-]+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const scored = SUPPORT_KB.map((issue) => {
    let score = 0;
    const hayTitle = `${issue.title.en} ${issue.title.hi}`.toLowerCase();
    const haySym = `${issue.symptoms.en} ${issue.symptoms.hi}`.toLowerCase();
    const kwList = issue.keywords.map((k) => k.toLowerCase());

    if (kwList.some((k) => query.includes(k))) score += 10;
    if (hayTitle.includes(query)) score += 8;

    for (const token of tokens) {
      if (kwList.some((k) => k === token)) score += 5;
      else if (kwList.some((k) => k.includes(token) || token.includes(k))) score += 3;
      if (hayTitle.includes(token)) score += 3;
      if (haySym.includes(token)) score += 1;
    }
    return { issue, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((x) => x.issue);
}

/** Graph integrity checker used by automated unit tests */
export function validateSupportKb(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const catIds = new Set<string>(SUPPORT_CATEGORIES.map((c) => c.id));

  for (const cat of SUPPORT_CATEGORIES) {
    if (!cat.title.en || !cat.title.hi) errors.push(`Category ${cat.id} missing EN/HI title`);
    if (getIssuesByCategory(cat.id).length === 0) errors.push(`Category ${cat.id} has no issues`);
  }

  for (const issue of SUPPORT_KB) {
    if (seenIds.has(issue.id)) errors.push(`Duplicate issue id: ${issue.id}`);
    seenIds.add(issue.id);
    if (!catIds.has(issue.category)) errors.push(`Issue ${issue.id} references unknown category ${issue.category}`);
    if (!issue.title.en || !issue.title.hi) errors.push(`Issue ${issue.id} missing EN/HI title`);
    if (!issue.symptoms.en || !issue.symptoms.hi) errors.push(`Issue ${issue.id} missing EN/HI symptoms`);
    if (!issue.ifNotSolved.en || !issue.ifNotSolved.hi) errors.push(`Issue ${issue.id} missing EN/HI ifNotSolved`);
    if (issue.steps.length === 0) errors.push(`Issue ${issue.id} has no steps`);
    for (const s of issue.steps) {
      if (!s.en || !s.hi) errors.push(`Issue ${issue.id} has step missing EN/HI`);
    }
  }

  return { valid: errors.length === 0, errors };
}

// ── Shared Support Ticket Zod Schemas ────────────────────────────────────────
export const SupportContextSchema = z
  .object({
    pageUrl: z.string().max(300).optional(),
    browser: z.string().max(200).optional(),
    farmId: z.string().max(64).optional(),
    shedId: z.string().max(64).optional(),
    batchId: z.string().max(64).optional(),
    deviceId: z.string().max(80).optional(),
    language: z.enum(['en', 'hi']).optional(),
  })
  .strict();

export const CreateCustomerTicketSchema = z
  .object({
    idempotencyKey: z.string().trim().min(6).max(80).optional(),
    farmId: z.string().max(64).optional().nullable(),
    category: z.enum(SUPPORT_CATEGORY_IDS).default('other'),
    issueId: z.string().max(80).optional(),
    subject: z.string().trim().min(3).max(140),
    description: z.string().trim().min(5).max(3000),
    priority: z.enum(SUPPORT_PRIORITIES).default('normal'),
    botTranscript: z.array(z.string().max(500)).max(40).optional(),
    context: SupportContextSchema.optional(),
  })
  .strict();

export const CreateGuestTicketSchema = z
  .object({
    idempotencyKey: z.string().trim().min(6).max(80).optional(),
    guestName: z.string().trim().min(2).max(80),
    guestContact: z.string().trim().min(5).max(160),
    category: z.enum(SUPPORT_CATEGORY_IDS).default('account_login'),
    issueId: z.string().max(80).optional(),
    subject: z.string().trim().min(3).max(140),
    description: z.string().trim().min(5).max(3000),
    context: SupportContextSchema.optional(),
  })
  .strict();

export const CustomerReplySchema = z
  .object({
    body: z.string().trim().min(1).max(3000),
  })
  .strict();

export const AdminTicketReplySchema = z
  .object({
    body: z.string().trim().min(1).max(3000),
    visibility: z.enum(['public', 'internal']).default('public'),
  })
  .strict();

export const AdminTicketPatchSchema = z
  .object({
    status: z.enum(SUPPORT_STATUSES).optional(),
    priority: z.enum(SUPPORT_PRIORITIES).optional(),
    assigneeId: z.string().max(64).nullable().optional(),
  })
  .strict();

export const SUPPORT_UPLOAD_LIMITS = {
  maxPhotos: 10,
  maxPhotoBytes: 1 * 1024 * 1024, // 1 MB
  maxClips: 5,
  maxClipBytes: 2 * 1024 * 1024, // 2 MB
  allowedPhotoMimes: ['image/jpeg', 'image/png', 'image/webp'] as const,
  allowedClipMimes: ['video/mp4', 'video/webm'] as const,
};
