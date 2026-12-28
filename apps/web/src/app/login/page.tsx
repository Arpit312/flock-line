'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from 'firebase/auth';
import { ArrowLeft, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import { EyebrowChip, PrimaryButton, StatusChip } from '@/components/primitives';
import { FlockLineMark, RevealLine } from '@/components/motion';
import { apiFetch, setAccessToken, setActiveFarmId } from '@/lib/api';
import { getFirebaseAuth, isFirebasePhoneConfigured } from '@/lib/firebase';
import { useAuth } from '@/components/Providers';
import { useI18n } from '@/lib/i18n';

export default function LoginPage() {
  const router = useRouter();
  const { refreshMe } = useAuth();
  const { lang, setLang, t } = useI18n();

  const [mode, setMode] = useState<'email' | 'phone'>('email');
  const [step, setStep] = useState<'input' | 'otp'>('input');
  const [email, setEmail] = useState('');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [useDevFallback, setUseDevFallback] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const confirmRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
    };
  }, []);

  const fullPhone = `+91${phoneDigits.replace(/\D/g, '').slice(0, 10)}`;

  const switchMode = (next: 'email' | 'phone') => {
    setMode(next);
    setStep('input');
    setOtp('');
    setMsg(null);
    setUseDevFallback(false);
  };

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);

    try {
      if (mode === 'email') {
        const cleanEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          setMsg({
            type: 'error',
            text: lang === 'hi' ? 'कृपया वैध ईमेल पता दर्ज करें।' : 'Please enter a valid email address.',
          });
          return;
        }
        const res = await apiFetch<{ messageEn: string; messageHi: string }>(
          '/api/v1/auth/email/otp/request',
          {
            method: 'POST',
            body: JSON.stringify({ email: cleanEmail, language: lang }),
          },
        );
        setStep('otp');
        setMsg({ type: 'ok', text: lang === 'hi' ? res.messageHi : res.messageEn });
        return;
      }

      // Phone OTP mode (Firebase first, automatic backend Dev OTP fallback if Spark blocks region)
      if (phoneDigits.replace(/\D/g, '').length !== 10) {
        setMsg({
          type: 'error',
          text:
            lang === 'hi'
              ? 'कृपया 10 अंकों का वैध मोबाइल नंबर दर्ज करें।'
              : 'Enter a valid 10-digit Indian mobile number.',
        });
        return;
      }

      if (isFirebasePhoneConfigured && !useDevFallback) {
        const auth = getFirebaseAuth();
        if (!recaptchaRef.current) {
          recaptchaRef.current = new RecaptchaVerifier(auth, 'recaptcha-container', {
            size: 'invisible',
          });
        }
        const confirmation = await signInWithPhoneNumber(auth, fullPhone, recaptchaRef.current);
        confirmRef.current = confirmation;
        setStep('otp');
        setMsg({
          type: 'ok',
          text:
            lang === 'hi'
              ? 'आपके मोबाइल नंबर पर 6-अंकों का SMS OTP भेजा गया है।'
              : 'A 6-digit SMS OTP has been sent to your phone via Firebase.',
        });
      } else {
        const res = await apiFetch<{ messageEn: string; messageHi: string }>(
          '/api/v1/auth/otp/request',
          {
            method: 'POST',
            body: JSON.stringify({ phone: fullPhone, language: lang }),
          },
        );
        setUseDevFallback(true);
        setStep('otp');
        setMsg({ type: 'ok', text: lang === 'hi' ? res.messageHi : res.messageEn });
      }
    } catch (err: any) {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
      if (err?.code === 'auth/operation-not-allowed') {
        try {
          await apiFetch('/api/v1/auth/otp/request', {
            method: 'POST',
            body: JSON.stringify({ phone: fullPhone, language: lang }),
          });
          setUseDevFallback(true);
          setStep('otp');
          setMsg({
            type: 'ok',
            text:
              lang === 'hi'
                ? 'Firebase ने इस क्षेत्र के SMS रोके हैं — Email OTP या Dev OTP (API टर्मिनल) का उपयोग करें।'
                : 'Firebase blocked SMS for this region — switched to Dev OTP (check API terminal) or use Email OTP.',
          });
          return;
        } catch (fallbackErr: any) {
          setMsg({ type: 'error', text: fallbackErr?.message ?? 'Fallback OTP failed' });
          return;
        }
      }
      setMsg({
        type: 'error',
        text: lang === 'hi' ? err?.messageHi ?? err?.message : err?.message ?? 'Failed to send OTP',
      });
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      let res: { accessToken: string; farms: Array<{ id: string }> };

      if (mode === 'email') {
        res = await apiFetch('/api/v1/auth/email/otp/verify', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            otp: otp.trim(),
            name: name.trim() || undefined,
            language: lang,
          }),
        });
      } else if (isFirebasePhoneConfigured && !useDevFallback && confirmRef.current) {
        const cred = await confirmRef.current.confirm(otp.trim());
        const idToken = await cred.user.getIdToken();
        res = await apiFetch('/api/v1/auth/firebase', {
          method: 'POST',
          body: JSON.stringify({ idToken, name: name.trim() || undefined, language: lang }),
        });
      } else {
        res = await apiFetch('/api/v1/auth/otp/verify', {
          method: 'POST',
          body: JSON.stringify({
            phone: fullPhone,
            otp: otp.trim(),
            name: name.trim() || undefined,
            language: lang,
          }),
        });
      }

      setAccessToken(res.accessToken);
      if (res.farms.length > 0) {
        setActiveFarmId(res.farms[0]!.id);
      }
      await refreshMe();
      router.push(res.farms.length > 0 ? '/dashboard' : '/onboarding');
    } catch (err: any) {
      setMsg({
        type: 'error',
        text: lang === 'hi' ? err?.messageHi ?? err?.message : err?.message ?? 'OTP verification failed',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* Invisible reCAPTCHA mount point OUTSIDE the grid so it never takes a column */}
      <div id="recaptcha-container" className="fixed bottom-0 left-0 pointer-events-none" />

      <div className="min-h-screen w-full bg-shell flex flex-col lg:grid lg:grid-cols-12">
        {/* Left Full-Height Editorial Image Panel */}
        <div className="relative lg:col-span-6 min-h-[260px] lg:min-h-screen overflow-hidden flex flex-col justify-between p-7 sm:p-10 text-on-shell">
          <img
            src="/images/farm-exterior.jpg"
            alt="Modern smart poultry farm exterior at sunrise"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#241026]/90 via-[#3C2046]/45 to-[#3C2046]/35" />

          <div className="relative flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <FlockLineMark light size={24} />
              <span className="font-display font-semibold text-lg">{t('brand')}</span>
            </Link>
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="px-2.5 py-1 rounded-[7px] bg-white/15 text-xs font-mono text-on-shell cursor-pointer hover:bg-white/25"
            >
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
          </div>

          <div className="relative mt-12">
            <EyebrowChip className="mb-3">
              {mode === 'email' ? 'SECURE EMAIL OTP' : isFirebasePhoneConfigured ? 'FIREBASE SMS OTP' : 'MOBILE OTP'}
            </EyebrowChip>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-[1.08] tracking-tight">
              <RevealLine delay={0.05}>
                {lang === 'hi' ? 'आपके फार्म का डेटा,' : 'Calm clarity for'}
              </RevealLine>
              <RevealLine delay={0.14}>
                {lang === 'hi' ? 'हमेशा आपके नियंत्रण में।' : 'every flock and shed.'}
              </RevealLine>
            </h1>
            <p className="mt-3 text-sm text-on-shell-muted max-w-sm leading-relaxed">
              {lang === 'hi'
                ? 'एन्क्रिप्टेड पहचान, रोटेटिंग सेशन और टेनेंट-आइसोलेटेड फार्म सुरक्षा।'
                : 'Field-encrypted identity, rotating refresh tokens, and strict tenant-isolated farm access.'}
            </p>
          </div>
        </div>

        {/* Right Full-Height White Auth Form Panel */}
        <div className="flex-1 lg:col-span-6 bg-surface lg:m-2 lg:rounded-[20px] p-7 sm:p-12 lg:p-16 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-line bg-page/70 text-xs font-medium text-ink hover:bg-peach/50 hover:border-orange/40 active:scale-95 transition-all mb-7 w-fit"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'वापस मुख्य पृष्ठ' : 'Back to home'}</span>
            </Link>

            {/* Email OTP / Mobile OTP Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-page border border-line mb-6">
              <button
                type="button"
                onClick={() => switchMode('email')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'email' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'ईमेल OTP' : 'Email OTP'}</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('phone')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'phone' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'मोबाइल OTP' : 'Mobile OTP'}</span>
              </button>
            </div>

            <h2 className="font-display text-2xl font-semibold text-ink tracking-tight">
              {step === 'input'
                ? mode === 'email'
                  ? lang === 'hi' ? 'ईमेल OTP से साइन इन करें' : 'Sign in with Email OTP'
                  : lang === 'hi' ? 'मोबाइल OTP से साइन इन करें' : 'Sign in with Mobile OTP'
                : lang === 'hi' ? '6-अंकों का OTP दर्ज करें' : 'Enter 6-digit OTP'}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {step === 'input'
                ? lang === 'hi'
                  ? 'नया या मौजूदा अकाउंट — एक ही सुरक्षित फ्लो।'
                  : 'Works for both new and existing farm accounts.'
                : `${lang === 'hi' ? 'भेजा गया:' : 'Sent to'} ${mode === 'email' ? email.trim() : fullPhone}`}
            </p>

            {msg && (
              <div className="mt-5">
                <StatusChip status={msg.type === 'ok' ? 'ok' : 'critical'} label={msg.text} />
              </div>
            )}

            {step === 'input' ? (
              <form onSubmit={requestOtp} className="mt-6 space-y-4">
                {mode === 'email' ? (
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1.5">
                      {lang === 'hi' ? 'ईमेल पता' : 'Email Address'}
                    </label>
                    <input
                      type="email"
                      placeholder="you@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-3 rounded-[10px] border border-line bg-page/40 text-base text-ink outline-none focus:border-shell"
                      required
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1.5">
                      {lang === 'hi' ? 'मोबाइल नंबर (भारत)' : 'Mobile Number (India)'}
                    </label>
                    <div className="flex items-center rounded-[10px] border border-line bg-page/40 overflow-hidden focus-within:border-shell">
                      <span className="px-3.5 py-3 text-sm font-mono text-muted border-r border-line bg-page">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        placeholder="9876543210"
                        value={phoneDigits}
                        onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        className="flex-1 px-3.5 py-3 text-base bg-transparent text-ink outline-none tabular-nums"
                        required
                      />
                    </div>
                  </div>
                )}

                <PrimaryButton type="submit" disabled={busy} withArrow className="w-full py-3">
                  {busy ? t('loading') : lang === 'hi' ? 'OTP भेजें' : 'Send 6-digit OTP'}
                </PrimaryButton>
              </form>
            ) : (
              <form onSubmit={verifyOtp} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1.5">
                    OTP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="• • • • • •"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-4 py-3 rounded-[10px] border border-line bg-page/40 text-center text-xl tracking-[0.4em] font-mono text-ink outline-none focus:border-shell tabular-nums"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1.5">
                    {lang === 'hi' ? 'आपका नाम (वैकल्पिक)' : 'Your name (optional)'}
                  </label>
                  <input
                    type="text"
                    placeholder={lang === 'hi' ? 'उदा. रमेश पटेल' : 'e.g. Ramesh Patel'}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-line bg-page/40 text-sm text-ink outline-none focus:border-shell"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('input');
                      setOtp('');
                    }}
                    className="px-4 py-3 rounded-[10px] border border-line text-sm text-ink hover:bg-page cursor-pointer"
                  >
                    {lang === 'hi' ? 'बदलें' : 'Back'}
                  </button>
                  <PrimaryButton type="submit" disabled={busy || otp.length !== 6} withArrow className="flex-1 py-3">
                    {busy ? t('loading') : lang === 'hi' ? 'सत्यापित करें और आगे बढ़ें' : 'Verify & enter'}
                  </PrimaryButton>
                </div>
              </form>
            )}

            <div className="mt-8 pt-5 border-t border-line flex items-center justify-between text-xs text-muted gap-2">
              <span className="inline-flex items-center gap-1.5">
                {mode === 'email' ? <Mail className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
                <span>
                  {mode === 'email'
                    ? lang === 'hi' ? 'ईमेल इनबॉक्स में तुरंत OTP' : 'Real 6-digit OTP to your inbox'
                    : isFirebasePhoneConfigured
                      ? 'Firebase Phone Auth'
                      : 'Dev OTP mode'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-ok shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>AES-256</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
