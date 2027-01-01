'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  OctagonAlert,
  WifiOff,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';

/** Peach mono eyebrow chip (UI-GUIDE.md §2.4 & §4 #4) */
export function EyebrowChip({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-[5px] bg-peach text-[#5B3212] font-mono text-[11px] font-medium uppercase tracking-[0.12em] leading-none ${className}`}
    >
      {children}
    </span>
  );
}

/** Primary dark aubergine pill button with trailing arrow nudge (UI-GUIDE.md §5.2 #5) */
export function PrimaryButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  withArrow = false,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  withArrow?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`group inline-flex items-center justify-center gap-2 whitespace-nowrap px-4 py-2.5 rounded-[10px] bg-primary text-on-shell text-sm font-medium transition-[transform,box-shadow,opacity] duration-150 hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none cursor-pointer will-change-transform ${className}`}
    >
      <span className="inline-flex items-center gap-2">{children}</span>
      {withArrow && (
        <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1" />
      )}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap px-3.5 py-2 rounded-[9px] bg-surface border border-line text-ink text-sm font-medium transition-colors duration-150 hover:bg-page active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

/** Semantic Status Chip — ALWAYS icon + text, never colour alone (UI-GUIDE.md §2.2) */
export function StatusChip({
  status,
  label,
}: {
  status: 'ok' | 'warning' | 'critical' | 'stale' | 'info' | 'pending';
  label: string;
}) {
  const styles = {
    ok: 'bg-ok-bg text-ok border-ok/15',
    warning: 'bg-warn-bg text-warn border-warn/20',
    critical: 'bg-crit-bg text-crit border-crit/20',
    stale: 'bg-hatched text-muted border-line',
    info: 'bg-lilac text-[#5B3A6B] border-[#5B3A6B]/15',
    pending: 'bg-peach/60 text-[#5B3212] border-orange/30',
  }[status];

  const Icon = {
    ok: CheckCircle2,
    warning: AlertTriangle,
    critical: OctagonAlert,
    stale: WifiOff,
    info: Info,
    pending: Clock,
  }[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border text-xs font-medium leading-snug max-w-full break-words ${styles}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
      <span>{label}</span>
    </span>
  );
}

/** KPI Tile with target range, measured/estimated badge, and formula popover (No naked numbers!) */
export function KpiTile({
  label,
  value,
  unit,
  target,
  badge,
  formula,
  accent = false,
}: {
  label: string;
  value: string | number | null;
  unit?: string;
  target?: string;
  badge?: 'measured' | 'estimated' | 'missing';
  formula?: string;
  accent?: boolean;
}) {
  const [showFormula, setShowFormula] = useState(false);

  return (
    <div
      className={`relative rounded-[14px] border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm will-change-transform ${
        accent ? 'bg-peach/35 border-orange/40' : 'bg-surface border-line hover:border-shell/25'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{label}</span>
        {formula && (
          <button
            type="button"
            onClick={() => setShowFormula((v) => !v)}
            aria-label="Show formula"
            className="text-muted hover:text-ink transition-colors cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
        {value === null || value === '' ? (
          <span className="text-lg font-medium text-muted">Not entered</span>
        ) : (
          <>
            <span className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              {value}
            </span>
            {unit && <span className="text-xs font-medium text-muted">{unit}</span>}
          </>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 flex-wrap">
        {target ? (
          <span className="text-[11px] text-muted">{target}</span>
        ) : (
          <span />
        )}
        {badge && (
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider ${
              badge === 'measured'
                ? 'bg-ok-bg text-ok'
                : badge === 'estimated'
                  ? 'bg-peach text-[#5B3212]'
                  : 'bg-hatch text-muted'
            }`}
          >
            {badge === 'measured' ? 'Measured' : badge === 'estimated' ? 'Estimate' : 'No data'}
          </span>
        )}
      </div>

      {showFormula && formula && (
        <div className="mt-3 p-2.5 rounded-[8px] bg-page border border-line text-[11px] font-mono text-ink">
          {formula}
        </div>
      )}
    </div>
  );
}

/** Empty State Kit (line icons only, zero fake data!) */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-[16px] border border-dashed border-line bg-page/50">
      <div className="w-11 h-11 rounded-full bg-lilac flex items-center justify-center text-shell mb-3">
        <Icon className="w-5 h-5" strokeWidth={1.6} />
      </div>
      <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1 text-sm text-muted max-w-md">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Skeleton card */
export function SkeletonBlock({ className = 'h-24 w-full' }: { className?: string }) {
  return <div className={`rounded-[12px] skeleton-shimmer ${className}`} />;
}
