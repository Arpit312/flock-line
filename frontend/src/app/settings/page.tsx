'use client';

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Globe, LogOut, Settings, Sun } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EmptyState, PrimaryButton, SecondaryButton, StatusChip } from '@/components/primitives';
import { useAuth } from '@/components/Providers';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export default function SettingsPage() {
  const { user, refreshMe, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const [name, setName] = useState(user?.name ?? '');
  const [sunlight, setSunlight] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  useEffect(() => {
    setSunlight(document.body.classList.contains('sunlight-mode'));
  }, []);

  const toggleSunlight = () => {
    const next = !sunlight;
    setSunlight(next);
    document.body.classList.toggle('sunlight-mode', next);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await apiFetch('/api/v1/me', {
        method: 'PATCH',
        body: JSON.stringify({ name, language: lang }),
      });
      await refreshMe();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      setErr(lang === 'hi' ? e?.messageHi ?? e?.message : e?.message ?? 'Failed to save settings');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <AppShell breadcrumb="FlockLine / Settings" title={t('navSettings')}>
        <EmptyState
          icon={Settings}
          title="Sign in required"
          description="Sign in to customize your profile, language, and display preferences."
          action={<Link to="/login"><PrimaryButton withArrow>{t('signIn')}</PrimaryButton></Link>}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      breadcrumb={`FlockLine / ${t('navSettings')}`}
      title={lang === 'hi' ? 'सेटिंग्स और प्राथमिकताएँ' : 'Settings & preferences'}
    >
      <div className="max-w-xl space-y-5">
        <form onSubmit={handleSave} className="rounded-[18px] border border-line bg-surface p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-ink">Profile</h2>
          <div>
            <label className="block text-xs font-mono uppercase text-muted mb-1">Display name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[10px] border border-line text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase text-muted mb-1">Registered mobile (masked)</label>
            <input
              disabled
              value={user.phoneMasked}
              className="w-full px-3.5 py-2.5 rounded-[10px] border border-line bg-page text-sm font-mono text-muted"
            />
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? t('loading') : t('save')}
            </PrimaryButton>
            {saved && <StatusChip status="ok" label="Saved" />}
            {err && <StatusChip status="critical" label={err} />}
          </div>
        </form>

        <div className="rounded-[18px] border border-line bg-surface p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Globe className="w-5 h-5 text-shell" />
              <div>
                <div className="text-sm font-semibold text-ink">{t('language')}</div>
                <div className="text-xs text-muted">Devanagari Hindi & English</div>
              </div>
            </div>
            <div className="flex gap-2">
              <SecondaryButton onClick={() => setLang('en')} className={lang === 'en' ? 'border-shell bg-peach/40' : ''}>
                English
              </SecondaryButton>
              <SecondaryButton onClick={() => setLang('hi')} className={lang === 'hi' ? 'border-shell bg-peach/40' : ''}>
                हिंदी
              </SecondaryButton>
            </div>
          </div>

          <div className="pt-4 border-t border-line flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Sun className="w-5 h-5 text-shell" />
              <div>
                <div className="text-sm font-semibold text-ink">High-contrast sunlight mode</div>
                <div className="text-xs text-muted">Bright outdoor readability inside farms</div>
              </div>
            </div>
            <SecondaryButton onClick={toggleSunlight}>
              {sunlight ? 'Turn off' : 'Enable'}
            </SecondaryButton>
          </div>
        </div>

        <div className="rounded-[18px] border border-line bg-surface p-6 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-ink">Session</div>
            <div className="text-xs text-muted">Revokes active session token immediately</div>
          </div>
          <SecondaryButton onClick={logout}>
            <LogOut className="w-4 h-4" />
            <span>{t('signOut')}</span>
          </SecondaryButton>
        </div>
      </div>
    </AppShell>
  );
}
