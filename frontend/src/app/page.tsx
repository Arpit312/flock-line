'use client';

import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Cpu,
  Layers,
  ShieldCheck,
  Thermometer,
  WifiOff,
} from 'lucide-react';
import { EyebrowChip } from '@/components/primitives';
import { FloatElement, FlockLineMark, RevealLine, FadeRise } from '@/components/motion';
import { CalmLine } from '@/components/CalmLine';
import { useI18n } from '@/lib/i18n';

export default function LandingPage() {
  const { lang, setLang, t } = useI18n();
  const previewRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: previewRef,
    offset: ['start end', 'center center'],
  });
  const scrollScale = useTransform(scrollYProgress, [0, 1], [0.9, 1]);
  const scrollY = useTransform(scrollYProgress, [0, 1], [36, 0]);
  const previewScale = prefersReducedMotion ? 1 : scrollScale;
  const previewY = prefersReducedMotion ? 0 : scrollY;

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-page text-body">
      {/* ── Top Nav (Full width, crisp solid bar — fits 360px cleanly) ── */}
      <header className="sticky top-0 z-30 bg-nav border-b border-line/80">
        <div className="w-full px-4 sm:px-10 lg:px-14 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <FlockLineMark size={24} />
            <span className="font-display font-semibold text-lg sm:text-xl tracking-tight text-ink">
              {t('brand')}
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted">
            <Link to="/dashboard" className="hover:text-ink transition-colors">
              {t('navHome')}
            </Link>
            <Link to="/sheds" className="hover:text-ink transition-colors">
              {t('navSheds')}
            </Link>
            <Link to="/batches" className="hover:text-ink transition-colors">
              {t('navBatches')}
            </Link>
            <Link to="/devices" className="hover:text-ink transition-colors">
              {t('navDevices')}
            </Link>
            <Link to="/reports" className="hover:text-ink transition-colors">
              {t('navReports')}
            </Link>
            <Link to="/support" className="hover:text-ink transition-colors">
              Support
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="px-2 sm:px-2.5 py-1.5 rounded-[7px] border border-line bg-surface text-[11px] sm:text-xs font-mono font-medium text-ink hover:bg-page transition-colors cursor-pointer"
            >
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
            <Link
              to="/login"
              className="hidden sm:inline-flex text-sm font-medium text-ink hover:opacity-75 transition-opacity px-2"
            >
              {t('signIn')}
            </Link>
            <Link
              to="/dashboard"
              className="group inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap px-3 sm:px-4 py-2 sm:py-2.5 rounded-[10px] bg-primary text-on-shell text-xs sm:text-sm font-medium transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <span>{t('openWorkspace')}</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </header>

      {/* ── Asymmetric Editorial Hero (Full-Screen width) ──────────────── */}
      <section className="w-full px-4 sm:px-10 lg:px-14 pt-8 pb-6 sm:pt-12 sm:pb-8 lg:pt-16 lg:pb-10">
        <FadeRise delay={0.05}>
          <EyebrowChip>{t('heroEyebrow')}</EyebrowChip>
        </FadeRise>

        <div className="mt-5 grid lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <div className="lg:col-span-7 min-w-0">
            <h1 className="font-display font-semibold text-ink tracking-[-0.035em] leading-[1.02] text-[clamp(2.5rem,5.4vw,4.5rem)]">
              <RevealLine delay={0.08}>{t('heroTitleLine1')}</RevealLine>
              <RevealLine delay={0.18}>{t('heroTitleLine2')}</RevealLine>
            </h1>
            <CalmLine />
          </div>

          <FadeRise delay={0.28} className="lg:col-span-5 lg:pb-2 min-w-0">
            <p className="text-base sm:text-[17px] leading-relaxed text-muted max-w-md">
              {t('heroSubtitle')}
            </p>
            <div className="mt-5 flex items-center gap-3 flex-wrap">
              <Link
                to="/onboarding"
                className="group inline-flex items-center gap-2 px-5 py-3 rounded-[10px] bg-primary text-on-shell text-sm font-medium transition-opacity hover:opacity-95"
              >
                <span>{t('setupFarm')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                to="/devices"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-[10px] bg-surface border border-line text-ink text-sm font-medium hover:bg-lilac/40 transition-colors"
              >
                <Cpu className="w-4 h-4 text-shell" />
                <span>{t('connectDevice')}</span>
              </Link>
            </div>
          </FadeRise>
        </div>
      </section>

      {/* ── Signature Deep-Aubergine Product Frame Preview (Scroll Scale) ─ */}
      <section className="w-full px-3 sm:px-10 lg:px-14 pb-12 sm:pb-16">
        <div ref={previewRef}>
        <motion.div
          style={{ scale: previewScale, y: previewY }}
          className="rounded-[20px] sm:rounded-[24px] lg:rounded-[28px] bg-shell p-2 sm:p-3 product-frame-shadow overflow-hidden will-change-transform origin-top"
        >
          <div className="flex flex-col lg:grid lg:grid-cols-12 min-h-[420px] lg:min-h-[480px] gap-2 min-w-0">
            {/* Mobile Compact Aubergine Nav Bar (preserves exact desktop signature frame) */}
            <div className="lg:hidden flex flex-col gap-2 px-2 pt-1.5 pb-1 text-on-shell min-w-0 w-full">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FlockLineMark light size={18} />
                  <span className="font-display font-semibold text-sm">{t('brand')}</span>
                </div>
                <span className="text-[9px] font-mono text-on-shell-muted/80 uppercase tracking-wider">
                  LIVE API
                </span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-[11px]">
                <Link to="/dashboard" className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] bg-shell-selected text-on-shell font-medium">
                  <Thermometer className="w-3 h-3" />
                  <span>{t('navHome')}</span>
                </Link>
                <Link to="/sheds" className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-on-shell-muted">
                  <Layers className="w-3 h-3" />
                  <span>{t('navSheds')}</span>
                </Link>
                <Link to="/batches" className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-on-shell-muted">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{t('navBatches')}</span>
                </Link>
                <Link to="/devices" className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-on-shell-muted">
                  <Cpu className="w-3 h-3" />
                  <span>{t('navDevices')}</span>
                </Link>
                <Link to="/alerts" className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-on-shell-muted">
                  <Bell className="w-3 h-3" />
                  <span>{t('navAlerts')}</span>
                </Link>
              </div>
            </div>

            {/* Sidebar Preview (Desktop) */}
            <div className="hidden lg:flex lg:col-span-2 flex-col justify-between p-4 text-on-shell">
              <div>
                <div className="flex items-center gap-2 mb-6">
                  <FlockLineMark light size={22} />
                  <span className="font-display font-semibold text-base">{t('brand')}</span>
                </div>
                <div className="space-y-1 text-[13px]">
                  <Link to="/dashboard" className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] bg-shell-selected text-on-shell font-medium">
                    <Thermometer className="w-4 h-4" />
                    <span>{t('navHome')}</span>
                  </Link>
                  <Link to="/sheds" className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-on-shell-muted hover:text-on-shell">
                    <Layers className="w-4 h-4" />
                    <span>{t('navSheds')}</span>
                  </Link>
                  <Link to="/batches" className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-on-shell-muted hover:text-on-shell">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t('navBatches')}</span>
                  </Link>
                  <Link to="/devices" className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-on-shell-muted hover:text-on-shell">
                    <Cpu className="w-4 h-4" />
                    <span>{t('navDevices')}</span>
                  </Link>
                  <Link to="/alerts" className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-on-shell-muted hover:text-on-shell">
                    <Bell className="w-4 h-4" />
                    <span>{t('navAlerts')}</span>
                  </Link>
                </div>
              </div>
              <div className="text-[11px] font-mono text-on-shell-muted/80 px-3">
                NO DUMMY DATA · LIVE API
              </div>
            </div>

            {/* White Inset Main Panel */}
            <div className="lg:col-span-10 min-w-0 w-full bg-surface rounded-[16px] lg:rounded-[22px] p-3.5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-6 overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-4">
                <div>
                  <div className="text-xs text-muted">
                    {lang === 'hi' ? 'फार्म नियंत्रण केंद्र / लाइव आर्किटेक्चर' : 'Farm Command Center / Live Architecture'}
                  </div>
                  <div className="font-display text-xl sm:text-2xl font-semibold text-ink mt-0.5">
                    {lang === 'hi' ? 'क्लाइमेट टाइमलाइन और डिवाइस' : 'Climate timeline & Devices'}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[8px] border border-line bg-page text-[11px] sm:text-xs font-mono text-ink whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-ok shrink-0" />
                    <span>IST · Asia/Kolkata</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[8px] bg-peach/70 text-[#5B3212] text-[11px] sm:text-xs font-mono whitespace-nowrap">
                    MQTT + HTTP
                  </span>
                </div>
              </div>

              {/* Real bespoke poultry house editorial showcase */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-stretch min-w-0">
                <div className="md:col-span-8 min-w-0 relative rounded-[14px] sm:rounded-[16px] overflow-hidden border border-line min-h-[240px] sm:min-h-[280px] group">
                  <img
                    src="/images/hero-poultry-shed.jpg"
                    alt="Modern climate-controlled broiler poultry shed interior at golden hour"
                    className="w-full h-full object-cover will-change-transform transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07] group-hover:-translate-x-2 group-focus-within:scale-[1.07] motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:translate-x-0"
                  />
                  {/* Premium sliding glossy sheen sweep on hover */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -translate-x-full skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[180%] motion-reduce:hidden"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#241026]/80 via-[#241026]/15 to-transparent" />
                  <FloatElement
                    amplitude={6}
                    duration={5}
                    className="hidden sm:block absolute top-4 right-4 z-10"
                  >
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface/95 border border-line shadow-sm text-[11px] font-mono text-ink">
                      <span className="w-2 h-2 rounded-full bg-muted" />
                      <span>MQTT + HTTP · Live Ready</span>
                    </div>
                  </FloatElement>
                  <div className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
                    <div className="text-on-shell">
                      <span className="inline-block px-2 py-0.5 rounded bg-peach text-[#5B3212] font-mono text-[10px] tracking-widest uppercase mb-2">
                        {lang === 'hi' ? 'रियल डेटा · कोई डमी पंक्तियाँ नहीं' : 'REAL DATA · ZERO MOCK ROWS'}
                      </span>
                      <div className="font-display text-lg sm:text-xl font-semibold">
                        {lang === 'hi'
                          ? 'ब्रॉयलर और लेयर शेड के लिए निर्मित'
                          : 'Built for broiler & layer poultry operations'}
                      </div>
                    </div>
                    <Link
                      to="/onboarding"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-peach text-ink text-xs font-semibold hover:bg-white transition-colors shrink-0"
                    >
                      <span>{t('setupFarm')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Right Advisory / Architecture Card (like ref Earliest Match panel) */}
                <div className="md:col-span-4 min-w-0 rounded-[14px] sm:rounded-[16px] border border-line p-4 flex flex-col justify-between bg-surface">
                  <div>
                    <EyebrowChip>{t('advisoryTitle')}</EyebrowChip>
                    <p className="mt-3 text-sm text-ink font-medium leading-snug">
                      {lang === 'hi'
                        ? 'डेटा आने तक कोई नकली संख्या नहीं दिखाई जाएगी।'
                        : 'Zero fake numbers shown until real data arrives.'}
                    </p>
                    <p className="mt-1.5 text-xs text-muted leading-relaxed">
                      {lang === 'hi'
                        ? 'अपने शेड जोड़ें, बैच प्लेस करें, या HTTP / MQTT से असली डिवाइस कनेक्ट करें।'
                        : 'Add your sheds, place a batch, or connect a real Device via MQTT or HTTP.'}
                    </p>
                    <div className="mt-4 space-y-2.5">
                      <div className="h-3 rounded bg-hatched w-full" />
                      <div className="h-3 rounded bg-lilac/80 w-4/5" />
                      <div className="h-3 rounded bg-peach/60 w-3/5" />
                    </div>
                  </div>
                  <div className="mt-5 pt-4 border-t border-line flex items-center justify-between text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <WifiOff className="w-3.5 h-3.5" />
                      <span>{t('legendNoData')}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-ok font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Audit Chain</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
        </div>
      </section>

      {/* ── Editorial Feature Cards (videos with hover zoom & sheen) ────── */}
      <section className="w-full px-4 sm:px-10 lg:px-14 pb-16 sm:pb-20">
        <div className="grid md:grid-cols-2 gap-4 sm:gap-6">
          <Link
            to="/devices"
            className="group rounded-[20px] bg-surface border border-line overflow-hidden flex flex-col focus-visible:outline-2 focus-visible:outline-shell"
          >
            <div className="aspect-[16/9] overflow-hidden relative">
              <video
                src="/media/flockline-device.mp4"
                poster="/media/flockline-device-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
                className="w-full aspect-[16/9] object-cover block will-change-transform transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07] group-hover:translate-x-2 group-focus-within:scale-[1.07] motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:translate-x-0"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[180%] motion-reduce:hidden"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <EyebrowChip>DEVICE READY · MQTT + HTTP</EyebrowChip>
                <h2 className="mt-3 font-display text-2xl font-semibold text-ink tracking-tight">
                  {lang === 'hi'
                    ? 'अपने डिवाइस और सेंसर तुरंत जोड़ें'
                    : 'Connect field Devices in minutes'}
                </h2>
                <p className="mt-2 text-sm text-muted leading-relaxed">
                  {lang === 'hi'
                    ? 'वन-टाइम क्लेम कोड जनरेट करें, एन्क्रिप्टेड डिवाइस सीक्रेट प्राप्त करें, और एंटी-रीप्ले सुरक्षा के साथ लाइव तापमान, आर्द्रता और अमोनिया भेजें।'
                    : 'Generate one-time claim codes, provision hashed device credentials, and stream temperature, humidity, and ammonia with anti-replay protection.'}
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-shell">
                <span>{t('connectDevice')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>

          <Link
            to="/onboarding"
            className="group rounded-[20px] bg-surface border border-line overflow-hidden flex flex-col focus-visible:outline-2 focus-visible:outline-shell"
          >
            <div className="aspect-[16/9] overflow-hidden relative">
              <video
                src="/media/flockline-farm.mp4"
                poster="/media/flockline-farm-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
                className="w-full aspect-[16/9] object-cover block will-change-transform transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07] group-hover:-translate-x-2 group-focus-within:scale-[1.07] motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:translate-x-0"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[180%] motion-reduce:hidden"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <EyebrowChip>MULTI-SHED · EN + हिंदी</EyebrowChip>
                <h2 className="mt-3 font-display text-2xl font-semibold text-ink tracking-tight">
                  {lang === 'hi'
                    ? 'हर फार्म, शेड और बैच का पूरा हिसाब'
                    : 'Precision tracking from chick placement to sale'}
                </h2>
                <p className="mt-2 text-sm text-muted leading-relaxed">
                  {lang === 'hi'
                    ? 'रोल-बेस्ड टेनेंट सुरक्षा, ऑफ़लाइन-सेफ़ मृत्यु दर व दाना लॉग, पारदर्शी FCR व EPEF फॉर्मूले, और SHA-256 ऑडिट चेन।'
                    : 'Membership RBAC isolation, offline-safe mortality & feed ledgers, formula-transparent FCR & EPEF analytics, and SHA-256 audit chains.'}
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-shell">
                <span>{t('setupFarm')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
