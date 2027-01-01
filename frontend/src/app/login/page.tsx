'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from 'firebase/auth';
import { ArrowLeft, Eye, EyeOff, KeyRound, Mail, ShieldCheck, Smartphone, UserPlus } from 'lucide-react';
import { EyebrowChip, PrimaryButton, StatusChip } from '@/components/primitives';
import { FlockLineMark, RevealLine } from '@/components/motion';
import { apiFetch, setAccessToken, setActiveFarmId } from '@/lib/api';
import { getFirebaseAuth, isFirebasePhoneConfigured } from '@/lib/firebase';
import { useAuth } from '@/components/Providers';
import { useI18n } from '@/lib/i18n';

const DEMO_EMAIL = 'demo@flockline.app';
const DEMO_PASSWORD = 'FlockLine@123';

export default function LoginPage() {
  const navigate = useNavigate();
  const { refreshMe } = useAuth();
  const { lang, setLang, t } = useI18n();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [regMode, setRegMode] = useState<'email' | 'phone'>('email');
  const [regStep, setRegStep] = useState<'details' | 'otp'>('details');

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhoneDigits, setRegPhoneDigits] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [otp, setOtp] = useState('');
  const [useDevFallback, setUseDevFallback] = useState(false);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const confirmRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
    };
  }, []);

  const fullPhone = `+91${regPhoneDigits.replace(/\D/g, '').slice(0, 10)}`;

  const switchTab = (next: 'login' | 'register') => {
    setAuthTab(next);
    setRegStep('details');
    setOtp('');
    setMsg(null);
    setUseDevFallback(false);
  };

  const switchRegMode = (next: 'email' | 'phone') => {
    setRegMode(next);
    setRegStep('details');
    setOtp('');
    setMsg(null);
    setUseDevFallback(false);
  };

  const completeAuth = async (res: {
    accessToken: string;
    user?: { isPlatformAdmin?: boolean };
    farms: Array<{ id: string }>;
  }) => {
    setAccessToken(res.accessToken);
    if (res.farms.length > 0) {
      setActiveFarmId(res.farms[0]!.id);
    }
    await refreshMe();
    if (res.user?.isPlatformAdmin) {
      navigate('/admin');
      return;
    }
    navigate(res.farms.length > 0 ? '/dashboard' : '/onboarding');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiFetch<{ accessToken: string; farms: Array<{ id: string }> }>(
        '/api/v1/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({
            identifier: identifier.trim(),
            password: loginPassword,
          }),
        },
      );
      await completeAuth(res);
    } catch (err: any) {
      setMsg({
        type: 'error',
        text: lang === 'hi' ? err?.messageHi ?? err?.message : err?.message ?? 'Login failed',
      });
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = () => {
    setAuthTab('login');
    setIdentifier(DEMO_EMAIL);
    setLoginPassword(DEMO_PASSWORD);
    setMsg(null);
  };

  const requestRegisterOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);

    try {
      if (regPassword.length < 6) {
        setMsg({
          type: 'error',
          text:
            lang === 'hi'
              ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।'
              : 'Password must be at least 6 characters.',
        });
        return;
      }

      if (regMode === 'email') {
        const cleanEmail = regEmail.trim().toLowerCase();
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
        setRegStep('otp');
        setMsg({ type: 'ok', text: lang === 'hi' ? res.messageHi : res.messageEn });
        return;
      }

      if (regPhoneDigits.replace(/\D/g, '').length !== 10) {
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
        setRegStep('otp');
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
        setRegStep('otp');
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
          setRegStep('otp');
          setMsg({
            type: 'ok',
            text:
              lang === 'hi'
                ? 'Firebase ने इस क्षेत्र के SMS रोके हैं — Dev OTP (API टर्मिनल) का उपयोग करें।'
                : 'Firebase blocked SMS for this region — switched to Dev OTP (check API terminal).',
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

  const verifyRegisterOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      let res: { accessToken: string; farms: Array<{ id: string }> };
      if (regMode === 'phone' && isFirebasePhoneConfigured && !useDevFallback && confirmRef.current) {
        const cred = await confirmRef.current.confirm(otp.trim());
        const idToken = await cred.user.getIdToken();
        res = await apiFetch('/api/v1/auth/firebase', {
          method: 'POST',
          body: JSON.stringify({ idToken, name: regName.trim() || undefined, language: lang }),
        });
      } else {
        res = await apiFetch('/api/v1/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            mode: regMode,
            email: regMode === 'email' ? regEmail.trim().toLowerCase() : undefined,
            phone: regMode === 'phone' ? fullPhone : undefined,
            name: regName.trim() || undefined,
            password: regPassword,
            otp: otp.trim(),
            language: lang,
          }),
        });
      }
      await completeAuth(res);
    } catch (err: any) {
      setMsg({
        type: 'error',
        text: lang === 'hi' ? err?.messageHi ?? err?.message : err?.message ?? 'Registration failed',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div id="recaptcha-container" className="fixed bottom-0 left-0 pointer-events-none" />

      <div className="min-h-screen w-full bg-shell flex flex-col lg:grid lg:grid-cols-12">
        {/* Left Full-Height Editorial Image Panel */}
        <div className="relative lg:col-span-6 min-w-0 min-h-[240px] lg:min-h-screen overflow-hidden flex flex-col justify-between p-6 sm:p-10 text-on-shell">
          <img
            src="/images/farm-exterior.jpg"
            alt="Modern smart poultry farm exterior at sunrise"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#241026]/90 via-[#3C2046]/45 to-[#3C2046]/35" />

          <div className="relative flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2">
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

          <div className="relative mt-10">
            <EyebrowChip className="mb-3">
              {authTab === 'login' ? 'JWT PASSWORD LOGIN' : 'OTP VERIFIED SIGNUP'}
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
                ? 'एन्क्रिप्टेड पहचान, सुरक्षित JWT सेशन और टेनेंट-आइसोलेटेड फार्म सुरक्षा।'
                : 'Field-encrypted identity, rotating JWT refresh tokens, and strict tenant-isolated farm access.'}
            </p>
          </div>
        </div>

        {/* Right Full-Height White Auth Form Panel */}
        <div className="flex-1 lg:col-span-6 min-w-0 bg-surface mx-2 mb-2 rounded-[18px] lg:m-2 lg:rounded-[20px] p-5 sm:p-10 lg:p-14 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-line bg-page/70 text-xs font-medium text-ink hover:bg-peach/50 hover:border-orange/40 active:scale-95 transition-all mb-6 w-fit"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'वापस मुख्य पृष्ठ' : 'Back to home'}</span>
            </Link>

            {/* Primary Login / Register Tabs */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-page border border-line mb-6">
              <button
                type="button"
                onClick={() => switchTab('login')}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                  authTab === 'login' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'लॉगिन' : 'Login'}</span>
              </button>
              <button
                type="button"
                onClick={() => switchTab('register')}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
                  authTab === 'register' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'रजिस्टर करें' : 'Register'}</span>
              </button>
            </div>

            <h2 className="font-display text-2xl font-semibold text-ink tracking-tight">
              {authTab === 'login'
                ? lang === 'hi' ? 'अपने अकाउंट में लॉगिन करें' : 'Welcome back'
                : regStep === 'details'
                  ? lang === 'hi' ? 'नया फार्म अकाउंट बनाएं' : 'Create your account'
                  : lang === 'hi' ? '6-अंकों का OTP सत्यापित करें' : 'Verify 6-digit OTP'}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {authTab === 'login'
                ? lang === 'hi'
                  ? 'ईमेल या मोबाइल नंबर और पासवर्ड से तुरंत प्रवेश करें।'
                  : 'Sign in using your email or mobile number and password.'
                : regStep === 'details'
                  ? lang === 'hi'
                    ? 'नए रजिस्ट्रेशन पर केवल एक बार OTP सत्यापन होगा।'
                    : 'OTP verification is only required once when creating a new account.'
                  : `${lang === 'hi' ? 'भेजा गया:' : 'Sent to'} ${regMode === 'email' ? regEmail.trim() : fullPhone}`}
            </p>

            {msg && (
              <div className="mt-5">
                <StatusChip status={msg.type === 'ok' ? 'ok' : 'critical'} label={msg.text} />
              </div>
            )}

            {authTab === 'login' ? (
              <>
                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1.5">
                      {lang === 'hi' ? 'ईमेल या मोबाइल नंबर' : 'Email or Mobile Number'}
                    </label>
                    <input
                      type="text"
                      placeholder="demo@flockline.app or 9876543210"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      autoComplete="username"
                      className="w-full px-3.5 py-3 rounded-[10px] border border-line bg-page/40 text-base text-ink outline-none focus:border-shell"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1.5">
                      {lang === 'hi' ? 'पासवर्ड' : 'Password'}
                    </label>
                    <div className="relative">
                      <input
                        type={showLoginPw ? 'text' : 'password'}
                        placeholder="••••••••"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        autoComplete="current-password"
                        className="w-full px-3.5 pr-11 py-3 rounded-[10px] border border-line bg-page/40 text-base text-ink outline-none focus:border-shell"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPw((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                      >
                        {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <PrimaryButton type="submit" disabled={busy} withArrow className="w-full py-3">
                    {busy ? t('loading') : lang === 'hi' ? 'लॉगिन करें' : 'Sign in'}
                  </PrimaryButton>
                </form>

                {/* Demo Account Quick Access Box */}
                <div className="mt-5 rounded-[12px] border border-orange/35 bg-peach/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-ink space-y-0.5 min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-[#5B3212] font-semibold">
                      {lang === 'hi' ? 'डेमो अकाउंट' : 'Demo Account'}
                    </div>
                    <div className="font-mono truncate">{DEMO_EMAIL}</div>
                    <div className="font-mono text-muted">{DEMO_PASSWORD}</div>
                  </div>
                  <button
                    type="button"
                    onClick={fillDemo}
                    className="px-3 py-2 rounded-[8px] bg-surface border border-line text-xs font-medium text-ink hover:bg-page transition-colors cursor-pointer shrink-0"
                  >
                    {lang === 'hi' ? 'भरें' : 'Use Demo'}
                  </button>
                </div>

                <div className="mt-5 text-center text-sm text-muted">
                  {lang === 'hi' ? 'नए उपयोगकर्ता हैं?' : 'New to FlockLine?'}{' '}
                  <button
                    type="button"
                    onClick={() => switchTab('register')}
                    className="font-semibold text-shell hover:underline cursor-pointer"
                  >
                    {lang === 'hi' ? 'अभी रजिस्टर करें' : 'Register now'}
                  </button>
                </div>
              </>
            ) : regStep === 'details' ? (
              <>
                {/* Email / Mobile switcher inside Register */}
                <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-[10px] bg-page/70 border border-line">
                  <button
                    type="button"
                    onClick={() => switchRegMode('email')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-[7px] text-xs font-medium transition-colors cursor-pointer ${
                      regMode === 'email' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'ईमेल से' : 'With Email'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchRegMode('phone')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-[7px] text-xs font-medium transition-colors cursor-pointer ${
                      regMode === 'phone' ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'मोबाइल से' : 'With Mobile'}</span>
                  </button>
                </div>

                <form onSubmit={requestRegisterOtp} className="mt-4 space-y-3.5">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1">
                      {lang === 'hi' ? 'पूरा नाम' : 'Full Name'}
                    </label>
                    <input
                      type="text"
                      placeholder={lang === 'hi' ? 'उदा. रमेश पटेल' : 'e.g. Ramesh Patel'}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-[10px] border border-line bg-page/40 text-sm text-ink outline-none focus:border-shell"
                    />
                  </div>

                  {regMode === 'email' ? (
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1">
                        {lang === 'hi' ? 'ईमेल पता' : 'Email Address'}
                      </label>
                      <input
                        type="email"
                        placeholder="you@gmail.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[10px] border border-line bg-page/40 text-base text-ink outline-none focus:border-shell"
                        required
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1">
                        {lang === 'hi' ? 'मोबाइल नंबर (भारत)' : 'Mobile Number (India)'}
                      </label>
                      <div className="flex items-center rounded-[10px] border border-line bg-page/40 overflow-hidden focus-within:border-shell">
                        <span className="px-3.5 py-2.5 text-sm font-mono text-muted border-r border-line bg-page">
                          +91
                        </span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          placeholder="9876543210"
                          value={regPhoneDigits}
                          onChange={(e) => setRegPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          className="flex-1 px-3.5 py-2.5 text-base bg-transparent text-ink outline-none tabular-nums"
                          required
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1">
                      {lang === 'hi' ? 'पासवर्ड बनाएं (कम से कम 6 अक्षर)' : 'Create Password (min 6 chars)'}
                    </label>
                    <div className="relative">
                      <input
                        type={showRegPw ? 'text' : 'password'}
                        placeholder="••••••••"
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        autoComplete="new-password"
                        className="w-full px-3.5 pr-11 py-2.5 rounded-[10px] border border-line bg-page/40 text-base text-ink outline-none focus:border-shell"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPw((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                      >
                        {showRegPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <PrimaryButton type="submit" disabled={busy} withArrow className="w-full py-3">
                    {busy ? t('loading') : lang === 'hi' ? 'OTP भेजें और आगे बढ़ें' : 'Send OTP to register'}
                  </PrimaryButton>
                </form>

                <div className="mt-5 text-center text-sm text-muted">
                  {lang === 'hi' ? 'पहले से अकाउंट है?' : 'Already have an account?'}{' '}
                  <button
                    type="button"
                    onClick={() => switchTab('login')}
                    className="font-semibold text-shell hover:underline cursor-pointer"
                  >
                    {lang === 'hi' ? 'लॉगिन करें' : 'Login'}
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={verifyRegisterOtp} className="mt-6 space-y-4">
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

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRegStep('details');
                      setOtp('');
                    }}
                    className="px-4 py-3 rounded-[10px] border border-line text-sm text-ink hover:bg-page cursor-pointer"
                  >
                    {lang === 'hi' ? 'बदलें' : 'Back'}
                  </button>
                  <PrimaryButton type="submit" disabled={busy || otp.length !== 6} withArrow className="flex-1 py-3">
                    {busy ? t('loading') : lang === 'hi' ? 'सत्यापित करें और अकाउंट बनाएं' : 'Verify & create account'}
                  </PrimaryButton>
                </div>
              </form>
            )}

            <div className="mt-7 pt-4 border-t border-line flex items-center justify-between text-xs text-muted gap-2">
              <span className="inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'JWT सुरक्षित सेशन' : 'JWT + scrypt secured'}</span>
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
