import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Building2,
  Cpu,
  History,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from './Providers';
import { FL_EASE, FlockLineMark } from './motion';
import { PrimaryButton } from './primitives';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/organisations', label: 'Organisations', icon: Building2 },
  { href: '/admin/users', label: 'Users & Roles', icon: Users },
  { href: '/admin/devices', label: 'Devices', icon: Cpu },
  { href: '/admin/profiles', label: 'Breed Curves', icon: SlidersHorizontal },
  { href: '/admin/audit', label: 'Audit Log', icon: History },
  { href: '/admin/support', label: 'Support', icon: LifeBuoy },
];

export function AdminShell({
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
  const { pathname } = useLocation();
  const { user, loading, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const initials = (user?.name || 'AD')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const isAdmin = Boolean(user?.isPlatformAdmin);

  return (
    <div className="min-h-screen w-full bg-[#2B1633] flex flex-col lg:flex-row">
      {/* ── Separate Desktop Admin Sidebar ─────────────────────────────── */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[244px] lg:min-h-screen lg:sticky lg:top-0 shrink-0 px-3.5 py-5 text-on-shell justify-between select-none">
        <div>
          <div className="flex items-center justify-between gap-2 px-2 mb-5">
            <Link to="/admin" className="flex items-center gap-2.5 min-w-0">
              <FlockLineMark light size={26} />
              <div className="min-w-0">
                <div className="font-display font-semibold text-base tracking-tight text-on-shell leading-none">
                  FlockLine
                </div>
                <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-peach text-[#5B3212] font-mono text-[9px] font-semibold uppercase tracking-widest leading-none">
                  <ShieldCheck className="w-2.5 h-2.5" />
                  <span>Admin</span>
                </span>
              </div>
            </Link>
          </div>

          <nav className="space-y-0.5" aria-label="Admin navigation">
            {ADMIN_NAV.map(({ href, label, icon: Icon, exact }) => {
              const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  to={href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13.5px] font-medium transition-colors duration-150 ${
                    active
                      ? 'bg-[#4E2F59] text-on-shell shadow-xs'
                      : 'text-on-shell-muted hover:text-on-shell hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-8 pt-4 border-t border-white/10 px-2">
            <Link
              to="/dashboard"
              className="flex items-center gap-2 px-2.5 py-2 rounded-[9px] text-xs font-medium text-on-shell-muted hover:text-peach hover:bg-white/5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Farm App</span>
            </Link>
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 px-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-peach text-ink text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-on-shell truncate">
                {user?.name || (loading ? 'Loading…' : 'Not signed in')}
              </div>
              <div className="text-[10px] font-mono text-peach/90 truncate">
                {isAdmin ? 'PLATFORM ADMIN' : 'RESTRICTED'}
              </div>
            </div>
          </div>
          {user && (
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="p-1.5 rounded-lg text-on-shell-muted hover:text-peach hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* ── Mobile Admin Header ────────────────────────────────────────── */}
      <div className="lg:hidden h-[52px] flex items-center justify-between px-4 bg-[#2B1633] text-on-shell sticky top-0 z-30">
        <Link to="/admin" className="flex items-center gap-2 min-w-0">
          <FlockLineMark light size={22} />
          <span className="font-display font-semibold text-base">FlockLine</span>
          <span className="px-1.5 py-0.5 rounded bg-peach text-[#5B3212] font-mono text-[9px] font-semibold uppercase tracking-wider">
            Admin
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Toggle admin menu"
          className="p-1.5 rounded-lg bg-[#4E2F59]"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#2B1633] text-on-shell px-4 pb-4 space-y-1 border-t border-white/10">
          {ADMIN_NAV.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                to={href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium ${
                  active ? 'bg-[#4E2F59] text-on-shell' : 'text-on-shell-muted'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </Link>
            );
          })}
          <Link
            to="/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-peach border-t border-white/10 mt-2 pt-3"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Farm App</span>
          </Link>
        </div>
      )}

      {/* ── Main Inset White Panel ─────────────────────────────────────── */}
      <main className="flex-1 bg-surface mx-1.5 mb-1.5 rounded-[16px] lg:m-2 lg:rounded-[20px] flex flex-col min-w-0 min-h-[calc(100vh-4.5rem)] lg:min-h-[calc(100vh-1rem)]">
        <header className="px-4 sm:px-8 py-3 sm:py-4 border-b border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 sticky top-[52px] lg:top-0 bg-surface z-20 rounded-t-[16px] lg:rounded-t-[20px]">
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-muted truncate">
              {breadcrumb}
            </div>
            <h1 className="font-display text-xl sm:text-[26px] font-semibold tracking-tight text-ink leading-tight truncate">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap">{controls}</div>
        </header>

        <div className="flex-1 w-full px-4 sm:px-8 py-4 sm:py-6 overflow-x-hidden pb-10">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-sm text-muted gap-2.5">
              <span className="w-4 h-4 rounded-full border-2 border-shell/25 border-t-shell animate-spin" />
              <span>Verifying admin permissions…</span>
            </div>
          ) : !user ? (
            <div className="max-w-md mx-auto my-12 rounded-[18px] border border-line bg-page/40 p-7 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-lilac text-shell flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="font-display text-xl font-semibold text-ink">Admin Sign In Required</h2>
              <p className="text-sm text-muted">
                Sign in with your platform administrator account to access the FlockLine Admin Console.
              </p>
              <Link to="/admin/login" className="inline-block">
                <PrimaryButton withArrow>Admin Sign in</PrimaryButton>
              </Link>
            </div>
          ) : !isAdmin ? (
            <div className="max-w-md mx-auto my-12 rounded-[18px] border border-crit/20 bg-crit-bg/40 p-7 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-crit-bg text-crit flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="font-display text-xl font-semibold text-ink">Access Denied (403)</h2>
              <p className="text-sm text-muted">
                Your account does not have platform administrator permissions. Every admin API is protected server-side.
              </p>
              <Link to="/dashboard" className="inline-block">
                <PrimaryButton withArrow>Back to Farm App</PrimaryButton>
              </Link>
            </div>
          ) : (
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: FL_EASE }}
            >
              {children}
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
