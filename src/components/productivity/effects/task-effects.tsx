"use client";

/**
 * @file task-effects.tsx
 * @description Reusable reactive UI effects: shred-on-delete, burning overdue,
 * ripple, and shimmer. Pure presentation — keyframes live in globals.css.
 */

import React from "react";

/* ---------------------------------------------------------------- Shred */

const STRIP_COUNT = 14;

/**
 * Paper-shredder overlay. Render inside a `position: relative` card while
 * deleting; calls `onDone` after the strips fall so the parent can remove
 * the item from state.
 */
export function ShredOverlay({
  active,
  onDone,
}: {
  active: boolean;
  onDone: () => void;
}) {
  React.useEffect(() => {
    if (!active) return;
    const t = setTimeout(onDone, 700);
    return () => clearTimeout(t);
  }, [active, onDone]);

  if (!active) return null;

  return (
    <div className="shred-overlay" aria-hidden>
      {Array.from({ length: STRIP_COUNT }).map((_, i) => {
        // Deterministic-ish jitter per strip (no Math.random in render path concerns).
        const rot = ((i % 2 === 0 ? 1 : -1) * (6 + (i % 5) * 3)).toFixed(0);
        const delay = (i * 0.018).toFixed(3);
        return (
          <div
            key={i}
            className="shred-strip"
            style={{
              // @ts-expect-error — CSS custom property
              "--shred-rot": `${rot}deg`,
              animationDelay: `${delay}s`,
            }}
          />
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------------------- Fire */

/**
 * Overdue "burning" overlay — animated flames along the bottom edge plus
 * rising embers. Pair with the `fire-card` class on the card for the glow.
 */
export function FireOverlay({ flames = 7 }: { flames?: number }) {
  return (
    <div className="fire-overlay" aria-hidden>
      {Array.from({ length: flames }).map((_, i) => {
        const leftPct = (i / (flames - 1)) * 100;
        return (
          <span
            key={`f-${i}`}
            className="flame"
            style={{
              left: `calc(${leftPct}% - 13px)`,
              animationDelay: `${(i * 0.11).toFixed(2)}s`,
              height: `${30 + (i % 3) * 8}px`,
            }}
          />
        );
      })}
      {Array.from({ length: flames + 3 }).map((_, i) => {
        const leftPct = ((i * 37) % 100);
        return (
          <span
            key={`e-${i}`}
            className="ember"
            style={{
              left: `${leftPct}%`,
              animationDelay: `${(i * 0.23).toFixed(2)}s`,
            }}
          />
        );
      })}
    </div>
  );
}

/* --------------------------------------------------------------- Ripple */

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

/**
 * Hook that adds a material-style ripple to any element. Spread the returned
 * props on the target and add the `ripple-host` class (or pass className).
 */
export function useRipple() {
  const [ripples, setRipples] = React.useState<Ripple[]>([]);
  const nextId = React.useRef(0);

  const onPointerDown = React.useCallback((e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const id = nextId.current++;
    setRipples((r) => [
      ...r,
      { id, x: e.clientX - rect.left - size / 2, y: e.clientY - rect.top - size / 2, size },
    ]);
    setTimeout(() => setRipples((r) => r.filter((rp) => rp.id !== id)), 600);
  }, []);

  const rippleNodes = (
    <>
      {ripples.map((r) => (
        <span
          key={r.id}
          className="ripple-dot"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
    </>
  );

  return { onPointerDown, rippleNodes };
}

/* -------------------------------------------------------------- Helpers */

/**
 * True when a YYYY-MM-DD deadline is strictly before today.
 */
export function isOverdue(deadline?: string, completed?: boolean): boolean {
  if (!deadline || completed) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dl = new Date(deadline + "T00:00:00");
  return dl.getTime() < today.getTime();
}
