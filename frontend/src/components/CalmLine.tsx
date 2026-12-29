'use client';

import { motion, useReducedMotion } from 'motion/react';

export function CalmLine() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <svg
      viewBox="0 0 640 40"
      aria-hidden="true"
      className="w-full max-w-[640px] h-auto mt-4"
      fill="none"
    >
      {/* Subtle static peach guide track */}
      <path
        d="M0 20 H180 C210 20 215 6 240 6 S270 34 300 34 S335 20 370 20 H640"
        stroke="var(--accent-peach)"
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
        opacity={0.75}
      />
      {/* Animated primary purple draw line */}
      <motion.path
        d="M0 20 H180 C210 20 215 6 240 6 S270 34 300 34 S335 20 370 20 H640"
        stroke="var(--primary)"
        strokeWidth={3.5}
        strokeLinecap="round"
        fill="none"
        initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
        animate={
          prefersReducedMotion
            ? { pathLength: 1 }
            : { pathLength: [0, 1, 1] }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                duration: 2.2,
                times: [0, 0.75, 1],
                ease: 'easeInOut',
                repeat: Infinity,
                repeatDelay: 2.6,
              }
        }
      />
    </svg>
  );
}
