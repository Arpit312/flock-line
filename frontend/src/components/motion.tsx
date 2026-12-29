'use client';

import React from 'react';
import { motion } from 'motion/react';

export const FL_EASE = [0.22, 1, 0.36, 1] as const;

/** Signature sliding-line text reveal (UI-GUIDE.md §5.2 #1). Never splits Devanagari characters. */
export function RevealLine({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <span className="block overflow-hidden pb-1 -mb-1">
      <motion.span
        className={`block will-change-transform ${className}`}
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{ duration: 0.62, delay, ease: FL_EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}

/** Smooth fade-rise entrance (UI-GUIDE.md §5.2 #2) */
export function FadeRise({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={`will-change-transform ${className}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, delay, ease: FL_EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Scroll-triggered reveal for below-the-fold sections (runs once, zero re-trigger lag) */
export function ScrollReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={`will-change-transform ${className}`}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay, ease: FL_EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Subtle staggered list/grid container */
export function StaggerGroup({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.055 } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={`will-change-transform ${className}`}
      variants={{
        hidden: { opacity: 0, y: 12, scale: 0.985 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.32, ease: FL_EASE },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Premium calm floating motion (GPU transform-only, respects reduced motion) */
export function FloatElement({
  children,
  amplitude = 7,
  duration = 5.5,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  amplitude?: number;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={`will-change-transform ${className}`}
      animate={{ y: [0, -amplitude, 0] }}
      transition={{
        duration,
        delay,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    >
      {children}
    </motion.div>
  );
}

/** Brand mark inspired by subtle overlapping calm geometry — original FlockLine mark */
export function FlockLineMark({ light = false, size = 24 }: { light?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="13" cy="16" r="8.5" fill={light ? '#FFF2FC' : '#3C2046'} />
      <circle cx="19.5" cy="16" r="7.5" fill="#FFDBBA" fillOpacity={light ? 0.95 : 0.9} />
      <circle cx="19.5" cy="16" r="3" fill={light ? '#3C2046' : '#FBAC73'} />
    </svg>
  );
}
