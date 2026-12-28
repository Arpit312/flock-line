'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'hi';

const dict = {
  brand: { en: 'FlockLine', hi: 'फ्लॉकलाइन' },
  tagline: { en: 'Smart poultry climate & FCR', hi: 'स्मार्ट पोल्ट्री क्लाइमेट और FCR' },
  navHome: { en: 'Home', hi: 'होम' },
  navSheds: { en: 'Sheds', hi: 'शेड्स' },
  navBatches: { en: 'Batches', hi: 'बैच' },
  navLogs: { en: 'Daily Log', hi: 'दैनिक लॉग' },
  navAlerts: { en: 'Alerts', hi: 'अलर्ट' },
  navDevices: { en: 'Devices', hi: 'डिवाइस' },
  navProfiles: { en: 'Profiles', hi: 'प्रोफ़ाइल' },
  navReports: { en: 'Reports', hi: 'रिपोर्ट्स' },
  navSettings: { en: 'Settings', hi: 'सेटिंग्स' },
  signIn: { en: 'Sign in', hi: 'लॉगिन करें' },
  signOut: { en: 'Sign out', hi: 'लॉगआउट' },
  openWorkspace: { en: 'Open workspace', hi: 'वर्कस्पेस खोलें' },
  setupFarm: { en: 'Setup farm', hi: 'फार्म सेटअप करें' },
  upcoming: { en: 'UPCOMING', hi: 'आगामी' },
  noData: { en: 'No data', hi: 'डेटा नहीं' },
  offline: { en: 'Device offline', hi: 'डिवाइस ऑफ़लाइन' },
  online: { en: 'Online', hi: 'ऑनलाइन' },
  pendingClaim: { en: 'Pending claim', hi: 'क्लेम लंबित' },
  revoked: { en: 'Revoked', hi: 'रद्द' },
  save: { en: 'Save', hi: 'सेव करें' },
  cancel: { en: 'Cancel', hi: 'रद्द करें' },
  loading: { en: 'Loading…', hi: 'लोड हो रहा है…' },
  retry: { en: 'Retry', hi: 'पुनः प्रयास करें' },
  measured: { en: 'Measured', hi: 'मापा गया' },
  estimated: { en: 'Estimate', hi: 'अनुमानित' },
  notEntered: { en: 'Not entered', hi: 'दर्ज नहीं' },
  refresh: { en: 'Refresh', hi: 'रीफ्रेश' },
  language: { en: 'Language', hi: 'भाषा' },
  createFarm: { en: 'Create farm', hi: 'फार्म बनाएँ' },
  createShed: { en: 'Add shed', hi: 'शेड जोड़ें' },
  createBatch: { en: 'Place batch', hi: 'बैच शुरू करें' },
  connectDevice: { en: 'Connect IoT Device', hi: 'IoT डिवाइस जोड़ें' },
  heroEyebrow: { en: 'CLIMATE · FEED · FCR INTELLIGENCE', hi: 'क्लाइमेट · दाना · FCR इंटेलिजेंस' },
  heroTitleLine1: { en: 'Every shed,', hi: 'हर शेड,' },
  heroTitleLine2: { en: 'on one calm line.', hi: 'एक स्पष्ट रेखा पर।' },
  heroSubtitle: {
    en: 'Monitor broiler and layer micro-climates, connect field IoT gateways, log daily mortality offline-safely, and track true FCR with full formula transparency.',
    hi: 'ब्रॉयलर और लेयर शेड का तापमान व अमोनिया मॉनिटर करें, IoT गेटवे जोड़ें, दैनिक मृत्यु दर सुरक्षित दर्ज करें, और सटीक फॉर्मूले के साथ FCR ट्रैक करें।',
  },
  advisoryTitle: { en: 'ADVISORY INSIGHT', hi: 'सलाह और विश्लेषण' },
  allSheds: { en: 'All sheds', hi: 'सभी शेड्स' },
  legendEvent: { en: 'Recorded event', hi: 'दर्ज घटना' },
  legendNoData: { en: 'No data / offline', hi: 'डेटा नहीं / ऑफ़लाइन' },
  legendInRange: { en: 'Within target band', hi: 'लक्ष्य सीमा के भीतर' },
  legendAlert: { en: 'Alert window', hi: 'अलर्ट विंडो' },
} as const;

export type DictKey = keyof typeof dict;

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: DictKey) => string;
}

const I18nContext = createContext<I18nCtx>({
  lang: 'en',
  setLang: () => {},
  t: (k) => dict[k].en,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    const saved = window.localStorage.getItem('flockline_lang');
    if (saved === 'hi' || saved === 'en') {
      setLangState(saved);
      document.documentElement.lang = saved;
    }
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    window.localStorage.setItem('flockline_lang', l);
    document.documentElement.lang = l;
  };

  const t = (k: DictKey) => dict[k][lang];

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
