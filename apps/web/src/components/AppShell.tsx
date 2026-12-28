'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  ChevronDown,
  ClipboardEdit,
  Cpu,
  FileBarChart2,
  Home,
  Layers,
  LogOut,
  Menu,
  Settings,
  SlidersHorizontal,
  Thermometer,
  X,
} from 'lucide-react';
import { useAuth } from './Providers';
import { useI18n } from '@/lib/i18n';
import { FL_EASE, FlockLineMark } from './motion';

const NAV_ITEMS = [
  { href: '/dashboard', key: 'navHome' as const, icon: Home },
  { href: '/sheds', key: 'navSheds' as const, icon: Thermometer },
  { href: '/batches', key: 'navBatches' as const, icon: Layers },
  { href: '/logs', key: 'navLogs' as const, icon: ClipboardEdit },
  { href: '/alerts', key: 'navAlerts' as const, icon: Bell },
  { href: '/devices', key: 'navDevices' as const, icon: Cpu },
  { href: '/profiles', key: 'navProfiles' as const, icon: SlidersHorizontal },
  { href: '/reports', key: 'navReports' as const, icon: FileBarChart2 },
  { href: '/settings', key: 'navSettings' as const, icon: Settings },
];

/** Full-Screen Deep-Aubergine Shell with Inset White Main Panel + Back Button */
export function AppShell({
  breadcrumb,
  title,
  controls,
  children,
}: {
  breadcrumb: string;
  title: string;
  controls?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, farms, activeFarm, setActiveFarm, loading, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const [farmMenuOpen, setFarmMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const initials = (user?.name || user?.phoneMasked || 'FL')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(pathname === '/dashboard' ? '/' : '/dashboard');
    }
  };

  return (
    <div className="min-h-screen w-full bg-shell flex flex-col lg:flex-row">
      {/* ── Desktop Full-Height Dark Aubergine Sidebar (232px) ────────── */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[232px] lg:min-h-screen lg:sticky lg:top-0 shrink-0 px-3.5 py-5 text-on-shell justify-between select-none">
        <div>
          {/* Brand */}
          <Link href="/" className="group flex items-center gap-2.5 px-2.5 mb-5">
            <span className="transition-transform duration-200 group-hover:rotate-6">
              <FlockLineMark light size={26} />
            </span>
            <span className="font-display font-semibold text-lg tracking-tight text-on-shell">
              {t('brand')}
            </span>
          </Link>

          {/* Farm Switcher */}
          <div className="relative mb-5">
            <button
              type="button"
              onClick={() => setFarmMenuOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-[10px] bg-shell-selected/70 hover:bg-shell-selected transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 h-6 rounded-[6px] bg-peach text-ink text-xs font-semibold flex items-center justify-center shrink-0">
                  {activeFarm ? activeFarm.name[0]?.toUpperCase() : '+'}
                </span>
                <span className="text-sm font-medium truncate text-on-shell">
                  {activeFarm?.name ?? t('setupFarm')}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-on-shell-muted shrink-0 transition-transform duration-200 ${
                  farmMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {farmMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.16, ease: FL_EASE }}
                className="absolute left-0 right-0 mt-1.5 rounded-[12px] bg-[#2D1735] border border-white/10 shadow-xl py-1.5 z-40"
              >
                {farms.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setActiveFarm(f.id);
                      setFarmMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-white/10 flex items-center justify-between cursor-pointer ${
                      activeFarm?.id === f.id ? 'text-peach font-medium' : 'text-on-shell'
                    }`}
                  >
                    <span className="truncate">{f.name}</span>
                    <span className="text-[10px] uppercase opacity-70">{f.role}</span>
                  </button>
                ))}
                <Link
                  href="/onboarding"
                  prefetch={true}
                  onClick={() => setFarmMenuOpen(false)}
                  className="block px-3 py-2 text-xs text-peach hover:bg-white/10 border-t border-white/10 mt-1"
                >
                  + {t('createFarm')}
                </Link>
              </motion.div>
            )}
          </div>

          {/* Navigation with shared-layout sliding pill */}
          <nav className="space-y-0.5" aria-label="Main navigation">
            {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={true}
                  className={`relative flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13.5px] font-medium transition-all duration-150 active:scale-[0.98] ${
                    active ? 'text-on-shell' : 'text-on-shell-muted hover:text-on-shell hover:bg-white/5'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-[10px] bg-shell-selected"
                    />
                  )}
                  <Icon className="relative z-10 w-4 h-4 shrink-0" strokeWidth={1.7} />
                  <span className="relative z-10 truncate">{t(key)}</span>
                </Link>
              );
            })}
          </nav>

          {/* Upcoming / Quick Links */}
          <div className="mt-8 px-3">
            <div className="font-mono text-[10px] tracking-[0.14em] text-on-shell-muted/80 uppercase mb-2.5">
              {t('upcoming')}
            </div>
            <div className="space-y-2.5 text-xs text-on-shell-muted">
              <Link href="/devices" prefetch={true} className="block hover:text-peach transition-colors">
                <div className="text-on-shell font-medium">{t('navDevices')}</div>
                <div className="text-[11px] opacity-75">MQTT / HTTP ready</div>
              </Link>
              <Link href="/logs" prefetch={true} className="block hover:text-peach transition-colors">
                <div className="text-on-shell font-medium">{t('navLogs')}</div>
                <div className="text-[11px] opacity-75">Offline-safe ledger</div>
              </Link>
            </div>
          </div>
        </div>

        {/* User Chip */}
        <div className="pt-4 border-t border-white/10 px-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-shell-selected text-on-shell text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-on-shell truncate">
                {user?.name || (loading ? t('loading') : t('signIn'))}
              </div>
              <div className="text-[11px] text-on-shell-muted truncate">
                {user?.phoneMasked || 'Asia/Kolkata · IST'}
              </div>
            </div>
          </div>
          {user && (
            <button
              type="button"
              onClick={logout}
              title={t('signOut')}
              className="p-1.5 rounded-lg text-on-shell-muted hover:text-peach hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* ── Mobile Header ─────────────────────────────────────────────── */}
      <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-shell text-on-shell sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className="p-1.5 rounded-lg bg-shell-selected/80 text-on-shell active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Link href="/" className="flex items-center gap-2">
            <FlockLineMark light size={22} />
            <span className="font-display font-semibold text-base">{t('brand')}</span>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="px-2.5 py-1 rounded-[7px] bg-shell-selected text-xs font-mono text-on-shell"
          >
            {lang === 'en' ? 'हिं' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            className="p-1.5 rounded-lg bg-shell-selected"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-shell text-on-shell px-4 pb-4 space-y-1 border-t border-white/10">
          {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                prefetch={true}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium ${
                  active ? 'bg-shell-selected text-on-shell' : 'text-on-shell-muted'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t(key)}</span>
              </Link>
            );
          })}
        </div>
      )}

      {/* ── Full-Screen Inset White Main Panel ────────────────────────── */}
      <main className="flex-1 bg-surface lg:m-2 lg:rounded-[20px] flex flex-col min-w-0 min-h-[calc(100vh-1rem)]">
        {/* Page Header with Back Button */}
        <header className="px-5 sm:px-8 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sticky top-0 bg-surface z-20 lg:rounded-t-[20px]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              aria-label={lang === 'hi' ? 'वापस जाएँ' : 'Go back'}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-[9px] border border-line bg-page/70 text-xs font-medium text-ink hover:bg-peach/50 hover:border-orange/40 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'वापस' : 'Back'}</span>
            </button>
            <div className="min-w-0">
              <div className="text-[11px] text-muted font-medium truncate">{breadcrumb}</div>
              <h1 className="font-display text-xl sm:text-[26px] font-semibold tracking-tight text-ink leading-tight truncate">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {controls}
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="hidden lg:inline-flex items-center gap-1.5 h-9 px-3 rounded-[9px] border border-line bg-surface text-xs font-mono font-medium text-ink hover:bg-page active:scale-95 transition-all cursor-pointer"
              title="Switch Language / भाषा बदलें"
            >
              <span>{lang === 'en' ? 'EN · हिंदी' : 'हिंदी · EN'}</span>
            </button>
            {!loading && !user && (
              <Link
                href="/login"
                prefetch={true}
                className="inline-flex items-center h-9 px-4 rounded-[9px] bg-primary text-on-shell text-xs font-medium hover:opacity-95 active:scale-95 transition-all"
              >
                {t('signIn')}
              </Link>
            )}
          </div>
        </header>

        {/* Full-Width Page Content with smooth GPU transition */}
        <div className="flex-1 w-full px-5 sm:px-8 py-6 overflow-x-hidden pb-24 lg:pb-8">
          <motion.div
            key={pathname}
            className="will-change-transform"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: FL_EASE }}
          >
            {children}
          </motion.div>
        </div>
      </main>

      {/* ── Mobile Bottom Tab Bar (< 768px) ───────────────────────────── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-line flex items-center justify-around py-2 px-1 z-30">
        {[
          { href: '/dashboard', key: 'navHome' as const, icon: Home },
          { href: '/sheds', key: 'navSheds' as const, icon: Thermometer },
          { href: '/logs', key: 'navLogs' as const, icon: ClipboardEdit },
          { href: '/alerts', key: 'navAlerts' as const, icon: Bell },
          { href: '/devices', key: 'navDevices' as const, icon: Cpu },
        ].map(({ href, key, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              prefetch={true}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg min-w-[56px] active:scale-95 transition-transform ${
                active ? 'text-shell font-semibold' : 'text-muted'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2 : 1.6} />
              <span className="text-[10px] truncate max-w-[60px]">{t(key)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
