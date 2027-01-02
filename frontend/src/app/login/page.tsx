'use client';

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { EyebrowChip, PrimaryButton, StatusChip } from '@/components/primitives';
import { FlockLineMark, RevealLine } from '@/components/motion';
import { apiFetch, setAccessToken, setActiveFarmId } from '@/lib/api';
import { useAuth } from '@/components/Providers';
import { useI18n } from '@/lib/i18n';

const DEMO_EMAIL = 'demo@flockline.app';
const DEMO_PASSWORD = 'FlockLine@123';

export default function LoginPage() {
  const navigate = useNavigate();
  const { refreshMe } = useAuth();
  const { lang, setLang, t } = useI18n();

  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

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
      setAccessToken(res.accessToken);
      if (res.farms.length > 0) {
        setActiveFarmId(res.farms[0]!.id);
      }
      await refreshMe();
      navigate(res.farms.length > 0 ? '/dashboard' : '/onboarding');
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
    setIdentifier(DEMO_EMAIL);
    setLoginPassword(DEMO_PASSWORD);
    setMsg(null);
  };

  return (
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
          <EyebrowChip className="mb-3">JWT PASSWORD LOGIN</EyebrowChip>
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

      {/* Right Full-Height White Auth Form Panel — LOGIN ONLY */}
      <div className="flex-1 lg:col-span-6 min-w-0 bg-surface mx-2 mb-2 rounded-[18px] lg:m-2 lg:rounded-[20px] p-5 sm:p-10 lg:p-14 flex flex-col justify-center">
        <div className="w-full max-w-md mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-line bg-page/70 text-xs font-medium text-ink hover:bg-peach/50 hover:border-orange/40 active:scale-95 transition-all mb-6 w-fit"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'वापस मुख्य पृष्ठ' : 'Back to home'}</span>
          </Link>

          <h2 className="font-display text-2xl font-semibold text-ink tracking-tight">
            {lang === 'hi' ? 'अपने अकाउंट में लॉगिन करें' : 'Welcome back'}
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            {lang === 'hi'
              ? 'ईमेल या मोबाइल नंबर और पासवर्ड से लॉगिन करें।'
              : 'Sign in using your email or mobile number and password.'}
          </p>

          {msg && (
            <div className="mt-5">
              <StatusChip status={msg.type === 'ok' ? 'ok' : 'critical'} label={msg.text} />
            </div>
          )}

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

          <div className="mt-7 pt-4 border-t border-line flex items-center justify-between text-xs text-muted gap-2">
            <Link to="/support" className="inline-flex items-center gap-1.5 text-shell font-medium hover:underline">
              <KeyRound className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'लॉगिन मदद / सपोर्ट' : 'Need help signing in?'}</span>
            </Link>
            <span className="inline-flex items-center gap-1 text-ok shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>AES-256</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
