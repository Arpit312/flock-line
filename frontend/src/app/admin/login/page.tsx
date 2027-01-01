import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { EyebrowChip, PrimaryButton, StatusChip } from '@/components/primitives';
import { FlockLineMark } from '@/components/motion';
import { apiFetch, setAccessToken } from '@/lib/api';
import { useAuth } from '@/components/Providers';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { refreshMe } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{
        accessToken: string;
        user: { isPlatformAdmin?: boolean };
      }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: email.trim().toLowerCase(),
          password,
        }),
      });

      if (!res.user?.isPlatformAdmin) {
        setAccessToken(null);
        await apiFetch('/api/v1/auth/logout', { method: 'POST' }).catch(() => {});
        setError('Access denied. This portal is restricted to platform administrators only.');
        return;
      }

      setAccessToken(res.accessToken);
      await refreshMe();
      navigate('/admin');
    } catch (err: any) {
      setError(err?.message ?? 'Invalid admin credentials');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#2B1633] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-[22px] bg-surface border border-white/10 shadow-2xl p-6 sm:p-9">
        <div className="flex items-center justify-between gap-2 mb-7">
          <div className="flex items-center gap-2.5">
            <FlockLineMark size={26} />
            <div>
              <div className="font-display font-semibold text-base text-ink leading-none">FlockLine</div>
              <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-peach text-[#5B3212] font-mono text-[9px] font-semibold uppercase tracking-widest leading-none">
                <ShieldCheck className="w-2.5 h-2.5" />
                <span>Admin Console</span>
              </span>
            </div>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-line bg-page/70 text-xs font-medium text-ink hover:bg-page transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
        </div>

        <EyebrowChip>RESTRICTED ACCESS</EyebrowChip>
        <h1 className="mt-3 font-display text-2xl font-semibold text-ink tracking-tight">
          Administrator sign in
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Authorized personnel only. Public registration is disabled for this portal.
        </p>

        {error && (
          <div className="mt-5">
            <StatusChip status="critical" label={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1.5">
              Admin Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@flockline.app"
              autoComplete="username"
              required
              className="w-full px-3.5 py-3 rounded-[10px] border border-line bg-page/40 text-base text-ink outline-none focus:border-shell"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-muted mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
                className="w-full px-3.5 pr-11 py-3 rounded-[10px] border border-line bg-page/40 text-base text-ink outline-none focus:border-shell"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label="Toggle password visibility"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <PrimaryButton type="submit" disabled={busy} withArrow className="w-full py-3">
            {busy ? 'Verifying…' : 'Sign in to Admin'}
          </PrimaryButton>
        </form>

        <div className="mt-6 pt-4 border-t border-line flex items-center justify-between text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>RBAC Protected · No Signup</span>
          </span>
          <Link to="/login" className="text-shell font-medium hover:underline">
            Farmer login →
          </Link>
        </div>
      </div>
    </div>
  );
}
